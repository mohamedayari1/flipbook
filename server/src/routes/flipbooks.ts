import { Router } from 'express';
import { v4 as uuidv4 } from 'uuid';
import multer from 'multer';
import { query, queryOne } from '../config/db.js';
import {
  asyncHandler,
  ApiError,
  requireContentManager,
  requireMember,
  optionalAuthMiddleware,
} from '../middleware/index.js';
import { processPdf, deleteFlipbookFiles } from '../services/pdfProcessor.js';

const router = Router();

// Configure multer for PDF uploads (memory storage)
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 50 * 1024 * 1024, // 50MB max
  },
  fileFilter: (_req, file, cb) => {
    if (file.mimetype !== 'application/pdf') {
      cb(new Error('Only PDF files are allowed'));
      return;
    }
    cb(null, true);
  },
});

/**
 * Generate a URL-friendly slug from title
 */
function generateSlug(title: string): string {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .substring(0, 100);
}

/**
 * POST /api/publishers/:publisherId/flipbooks
 * Upload a new flipbook
 */
router.post(
  '/publishers/:publisherId/flipbooks',
  requireContentManager(),
  upload.single('file'),
  asyncHandler(async (req, res) => {
    if (!req.file) {
      throw ApiError.badRequest('PDF file is required');
    }

    const { publisherId } = req.params;
    const { title, description, visibility = 'public' } = req.body;

    if (!title) {
      throw ApiError.badRequest('Title is required');
    }

    if (!['public', 'viewers_only', 'private'].includes(visibility)) {
      throw ApiError.badRequest('Invalid visibility value');
    }

    // Check quota (flipbook count)
    const quota = await queryOne<{
      currentCount: number;
      maxFlipbooks: number;
      currentStorage: number;
      maxStorage: number;
    }>(
      `SELECT
         (SELECT COUNT(*) FROM Flipbooks WHERE publisher_id = @publisherId AND deleted_at IS NULL) as currentCount,
         pl.max_flipbooks as maxFlipbooks,
         p.storage_used_mb as currentStorage,
         pl.max_storage_mb as maxStorage
       FROM Publishers p
       JOIN Plans pl ON p.plan_id = pl.id
       WHERE p.id = @publisherId`,
      { publisherId }
    );

    if (quota && quota.maxFlipbooks !== -1 && quota.currentCount >= quota.maxFlipbooks) {
      throw ApiError.quotaExceeded(
        `You have reached the maximum of ${quota.maxFlipbooks} flipbooks for your plan`
      );
    }

    // Generate unique slug
    let slug = generateSlug(title);
    const existingSlug = await queryOne<{ id: string }>(
      'SELECT id FROM Flipbooks WHERE publisher_id = @publisherId AND slug = @slug',
      { publisherId, slug }
    );
    if (existingSlug) {
      slug = `${slug}-${Date.now().toString(36)}`;
    }

    // Create flipbook record (pending status)
    const flipbookId = uuidv4();
    const privateToken = visibility === 'private' ? uuidv4() : null;

    await query(
      `INSERT INTO Flipbooks (
        id, publisher_id, uploaded_by, title, slug, description,
        visibility, private_token, status
      ) VALUES (
        @id, @publisherId, @uploadedBy, @title, @slug, @description,
        @visibility, @privateToken, 'processing'
      )`,
      {
        id: flipbookId,
        publisherId,
        uploadedBy: req.user!.id,
        title,
        slug,
        description: description || null,
        visibility,
        privateToken,
      }
    );

    try {
      // Process PDF (synchronous for now)
      const result = await processPdf(req.file.buffer, flipbookId);

      // Calculate file size in MB
      const sizeMb = req.file.size / (1024 * 1024);

      // Update flipbook with processing results
      await query(
        `UPDATE Flipbooks SET
          status = 'ready',
          page_count = @pageCount,
          size_mb = @sizeMb,
          thumbnail_url = @thumbnailUrl,
          updated_at = GETUTCDATE()
        WHERE id = @id`,
        {
          id: flipbookId,
          pageCount: result.pageCount,
          sizeMb: Math.round(sizeMb * 100) / 100,
          thumbnailUrl: result.thumbnailUrl,
        }
      );

      // Insert page records
      for (const page of result.pages) {
        await query(
          `INSERT INTO FlipbookPages (id, flipbook_id, page_number, blob_path, cdn_url, width, height)
           VALUES (@id, @flipbookId, @pageNumber, @blobPath, @cdnUrl, @width, @height)`,
          {
            id: uuidv4(),
            flipbookId,
            pageNumber: page.pageNumber,
            blobPath: page.url, // Using URL as path for local storage
            cdnUrl: page.url,
            width: page.width,
            height: page.height,
          }
        );
      }

      // Update publisher storage usage
      await query(
        `UPDATE Publishers SET
          storage_used_mb = storage_used_mb + @sizeMb,
          updated_at = GETUTCDATE()
        WHERE id = @publisherId`,
        { publisherId, sizeMb }
      );

      // Fetch complete flipbook
      const flipbook = await queryOne<any>(
        `SELECT id, title, slug, description, visibility, private_token as privateToken,
                page_count as pageCount, size_mb as sizeMb, thumbnail_url as thumbnailUrl,
                status, created_at as createdAt
         FROM Flipbooks WHERE id = @id`,
        { id: flipbookId }
      );

      res.status(201).json(flipbook);

    } catch (error) {
      // Update flipbook with error status
      await query(
        `UPDATE Flipbooks SET
          status = 'error',
          error_message = @errorMessage,
          updated_at = GETUTCDATE()
        WHERE id = @id`,
        {
          id: flipbookId,
          errorMessage: error instanceof Error ? error.message : 'Unknown error',
        }
      );

      throw error;
    }
  })
);

/**
 * GET /api/publishers/:publisherId/flipbooks
 * List flipbooks for a publisher
 */
router.get(
  '/publishers/:publisherId/flipbooks',
  requireMember(),
  asyncHandler(async (req, res) => {
    const { publisherId } = req.params;
    const { status, visibility, page = '1', limit = '20' } = req.query;

    const pageNum = parseInt(page as string, 10);
    const limitNum = Math.min(parseInt(limit as string, 10), 100);
    const offset = (pageNum - 1) * limitNum;

    let whereClause = 'publisher_id = @publisherId AND deleted_at IS NULL';
    const params: Record<string, any> = { publisherId, limit: limitNum, offset };

    if (status) {
      whereClause += ' AND status = @status';
      params.status = status;
    }

    if (visibility) {
      whereClause += ' AND visibility = @visibility';
      params.visibility = visibility;
    }

    // Get total count
    const countResult = await queryOne<{ total: number }>(
      `SELECT COUNT(*) as total FROM Flipbooks WHERE ${whereClause}`,
      params
    );

    // Get flipbooks
    const result = await query<any>(
      `SELECT id, title, slug, description, visibility, status,
              page_count as pageCount, size_mb as sizeMb,
              thumbnail_url as thumbnailUrl, created_at as createdAt
       FROM Flipbooks
       WHERE ${whereClause}
       ORDER BY created_at DESC
       OFFSET @offset ROWS FETCH NEXT @limit ROWS ONLY`,
      params
    );

    res.json({
      data: result.recordset,
      total: countResult?.total || 0,
      page: pageNum,
      limit: limitNum,
      hasMore: offset + result.recordset.length < (countResult?.total || 0),
    });
  })
);

/**
 * GET /api/flipbooks/:flipbookId
 * Get flipbook details (public endpoint with access control)
 */
router.get(
  '/flipbooks/:flipbookId',
  optionalAuthMiddleware,
  asyncHandler(async (req, res) => {
    const { flipbookId } = req.params;
    const { t: token } = req.query; // Private token from URL

    // Fetch flipbook
    const flipbook = await queryOne<any>(
      `SELECT f.id, f.publisher_id as publisherId, f.title, f.slug, f.description,
              f.visibility, f.private_token as privateToken, f.page_count as pageCount,
              f.status, f.thumbnail_url as thumbnailUrl, f.created_at as createdAt,
              p.name as publisherName, p.slug as publisherSlug
       FROM Flipbooks f
       JOIN Publishers p ON f.publisher_id = p.id
       WHERE f.id = @flipbookId AND f.deleted_at IS NULL`,
      { flipbookId }
    );

    if (!flipbook || flipbook.status !== 'ready') {
      throw ApiError.notFound('Flipbook not found');
    }

    // Access control based on visibility
    const { visibility, privateToken } = flipbook;

    if (visibility === 'public') {
      // Anyone can view
    } else if (visibility === 'private') {
      // Requires valid token in URL
      if (token !== privateToken) {
        throw ApiError.forbidden('Invalid or missing access token');
      }
    } else if (visibility === 'viewers_only') {
      // Requires authentication
      if (!req.user) {
        throw ApiError.unauthorized('Authentication required to view this flipbook');
      }

      // Check if user is in an authorized viewer group
      const hasAccess = await queryOne<{ hasAccess: number }>(
        `SELECT 1 as hasAccess
         FROM FlipbookAccess fa
         JOIN ViewerGroupMembers vgm ON fa.group_id = vgm.group_id
         WHERE fa.flipbook_id = @flipbookId AND vgm.user_id = @userId`,
        { flipbookId, userId: req.user.id }
      );

      // Also allow publisher team members
      const isMember = await queryOne<{ isMember: number }>(
        `SELECT 1 as isMember
         FROM PublisherMembers
         WHERE publisher_id = @publisherId AND user_id = @userId`,
        { publisherId: flipbook.publisherId, userId: req.user.id }
      );

      if (!hasAccess && !isMember) {
        throw ApiError.forbidden('You do not have access to this flipbook');
      }
    }

    // Fetch page URLs
    const pages = await query<{ pageNumber: number; url: string; width: number; height: number }>(
      `SELECT page_number as pageNumber, cdn_url as url, width, height
       FROM FlipbookPages
       WHERE flipbook_id = @flipbookId
       ORDER BY page_number`,
      { flipbookId }
    );

    // Remove sensitive data and add pages
    delete flipbook.privateToken;

    res.json({
      ...flipbook,
      pageUrls: pages.recordset.map((p) => p.url),
      pages: pages.recordset,
    });
  })
);

/**
 * PATCH /api/flipbooks/:flipbookId
 * Update flipbook details
 */
router.patch(
  '/flipbooks/:flipbookId',
  asyncHandler(async (req, res) => {
    if (!req.user) {
      throw ApiError.unauthorized();
    }

    const { flipbookId } = req.params;
    const { title, description, visibility } = req.body;

    // Verify ownership/permission
    const flipbook = await queryOne<{ publisherId: string; uploadedBy: string }>(
      `SELECT publisher_id as publisherId, uploaded_by as uploadedBy
       FROM Flipbooks WHERE id = @flipbookId AND deleted_at IS NULL`,
      { flipbookId }
    );

    if (!flipbook) {
      throw ApiError.notFound('Flipbook not found');
    }

    // Check if user has edit permission
    const member = await queryOne<{ role: string }>(
      `SELECT role FROM PublisherMembers
       WHERE publisher_id = @publisherId AND user_id = @userId`,
      { publisherId: flipbook.publisherId, userId: req.user.id }
    );

    if (!member) {
      throw ApiError.forbidden('You are not a member of this publisher');
    }

    // Editors can only edit their own flipbooks
    if (member.role === 'editor' && flipbook.uploadedBy !== req.user.id) {
      throw ApiError.forbidden('You can only edit flipbooks you uploaded');
    }

    if (member.role === 'analyst') {
      throw ApiError.forbidden('Analysts cannot edit flipbooks');
    }

    // Build update query
    const updates: string[] = [];
    const params: Record<string, any> = { flipbookId };

    if (title !== undefined) {
      updates.push('title = @title');
      params.title = title;
    }
    if (description !== undefined) {
      updates.push('description = @description');
      params.description = description;
    }
    if (visibility !== undefined) {
      if (!['public', 'viewers_only', 'private'].includes(visibility)) {
        throw ApiError.badRequest('Invalid visibility value');
      }
      updates.push('visibility = @visibility');
      params.visibility = visibility;

      // Generate private token if switching to private
      if (visibility === 'private') {
        updates.push('private_token = @privateToken');
        params.privateToken = uuidv4();
      }
    }

    if (updates.length === 0) {
      throw ApiError.badRequest('No fields to update');
    }

    updates.push('updated_at = GETUTCDATE()');

    await query(
      `UPDATE Flipbooks SET ${updates.join(', ')} WHERE id = @flipbookId`,
      params
    );

    // Fetch updated flipbook
    const updated = await queryOne<any>(
      `SELECT id, title, slug, description, visibility, private_token as privateToken,
              page_count as pageCount, status, thumbnail_url as thumbnailUrl,
              updated_at as updatedAt
       FROM Flipbooks WHERE id = @flipbookId`,
      { flipbookId }
    );

    res.json(updated);
  })
);

/**
 * DELETE /api/flipbooks/:flipbookId
 * Soft delete a flipbook
 */
router.delete(
  '/flipbooks/:flipbookId',
  asyncHandler(async (req, res) => {
    if (!req.user) {
      throw ApiError.unauthorized();
    }

    const { flipbookId } = req.params;

    // Verify ownership/permission
    const flipbook = await queryOne<{
      publisherId: string;
      uploadedBy: string;
      sizeMb: number;
    }>(
      `SELECT publisher_id as publisherId, uploaded_by as uploadedBy, size_mb as sizeMb
       FROM Flipbooks WHERE id = @flipbookId AND deleted_at IS NULL`,
      { flipbookId }
    );

    if (!flipbook) {
      throw ApiError.notFound('Flipbook not found');
    }

    // Check if user has delete permission
    const member = await queryOne<{ role: string }>(
      `SELECT role FROM PublisherMembers
       WHERE publisher_id = @publisherId AND user_id = @userId`,
      { publisherId: flipbook.publisherId, userId: req.user.id }
    );

    if (!member) {
      throw ApiError.forbidden('You are not a member of this publisher');
    }

    // Editors can only delete their own flipbooks
    if (member.role === 'editor' && flipbook.uploadedBy !== req.user.id) {
      throw ApiError.forbidden('You can only delete flipbooks you uploaded');
    }

    if (member.role === 'analyst') {
      throw ApiError.forbidden('Analysts cannot delete flipbooks');
    }

    // Soft delete
    await query(
      `UPDATE Flipbooks SET deleted_at = GETUTCDATE() WHERE id = @flipbookId`,
      { flipbookId }
    );

    // Update storage usage
    if (flipbook.sizeMb) {
      await query(
        `UPDATE Publishers SET
          storage_used_mb = storage_used_mb - @sizeMb
        WHERE id = @publisherId`,
        { publisherId: flipbook.publisherId, sizeMb: flipbook.sizeMb }
      );
    }

    // TODO: Queue cleanup job to delete files after retention period
    // For now, files remain on storage

    res.status(204).send();
  })
);

export default router;
