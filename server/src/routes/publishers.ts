import { Router } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { query, queryOne } from '../config/db.js';
import { asyncHandler, ApiError, requireMember, requireOwner } from '../middleware/index.js';

const router = Router();

/**
 * GET /api/publishers
 * List all publishers the current user belongs to
 */
router.get('/', asyncHandler(async (req, res) => {
  if (!req.user) {
    throw ApiError.unauthorized();
  }

  const result = await query<any>(
    `SELECT p.id, p.name, p.slug, p.logo_url as logoUrl, p.bio,
            p.storage_used_mb as storageUsedMb, p.created_at as createdAt,
            pm.role, pl.name as planName, pl.display_name as planDisplayName,
            pl.max_flipbooks as maxFlipbooks, pl.max_storage_mb as maxStorageMb
     FROM Publishers p
     JOIN PublisherMembers pm ON p.id = pm.publisher_id
     JOIN Plans pl ON p.plan_id = pl.id
     WHERE pm.user_id = @userId
     ORDER BY pm.joined_at DESC`,
    { userId: req.user.id }
  );

  res.json(result.recordset);
}));

/**
 * POST /api/publishers
 * Create a new publisher
 */
router.post('/', asyncHandler(async (req, res) => {
  if (!req.user) {
    throw ApiError.unauthorized();
  }

  const { name, slug } = req.body;

  if (!name || !slug) {
    throw ApiError.badRequest('Name and slug are required');
  }

  // Validate slug format
  if (!/^[a-z0-9-]+$/.test(slug)) {
    throw ApiError.badRequest('Slug must contain only lowercase letters, numbers, and hyphens');
  }

  // Check if slug is taken
  const existing = await queryOne<{ id: string }>(
    'SELECT id FROM Publishers WHERE slug = @slug',
    { slug }
  );

  if (existing) {
    throw ApiError.conflict('This slug is already taken');
  }

  // Get free plan
  const freePlan = await queryOne<{ id: string }>(
    "SELECT id FROM Plans WHERE name = 'free'",
    {}
  );

  if (!freePlan) {
    throw ApiError.internal('Free plan not found. Please run db:seed.');
  }

  // Create publisher
  const publisherId = uuidv4();
  await query(
    `INSERT INTO Publishers (id, name, slug, owner_user_id, plan_id)
     VALUES (@id, @name, @slug, @ownerId, @planId)`,
    {
      id: publisherId,
      name,
      slug,
      ownerId: req.user.id,
      planId: freePlan.id,
    }
  );

  // Add user as owner
  await query(
    `INSERT INTO PublisherMembers (id, publisher_id, user_id, role)
     VALUES (@id, @publisherId, @userId, 'owner')`,
    {
      id: uuidv4(),
      publisherId,
      userId: req.user.id,
    }
  );

  // Create subscription record
  await query(
    `INSERT INTO Subscriptions (id, publisher_id, plan_id, status)
     VALUES (@id, @publisherId, @planId, 'active')`,
    {
      id: uuidv4(),
      publisherId,
      planId: freePlan.id,
    }
  );

  // Fetch created publisher
  const publisher = await queryOne<any>(
    `SELECT p.id, p.name, p.slug, p.logo_url as logoUrl, p.bio,
            p.storage_used_mb as storageUsedMb, p.created_at as createdAt,
            'owner' as role
     FROM Publishers p
     WHERE p.id = @id`,
    { id: publisherId }
  );

  res.status(201).json(publisher);
}));

/**
 * GET /api/publishers/:publisherId
 * Get publisher details
 */
router.get('/:publisherId', requireMember(), asyncHandler(async (req, res) => {
  const { publisherId } = req.params;

  const publisher = await queryOne<any>(
    `SELECT p.id, p.name, p.slug, p.logo_url as logoUrl, p.bio,
            p.storage_used_mb as storageUsedMb, p.created_at as createdAt,
            p.updated_at as updatedAt,
            pl.id as planId, pl.name as planName, pl.display_name as planDisplayName,
            pl.max_flipbooks as maxFlipbooks, pl.max_storage_mb as maxStorageMb,
            pl.max_page_count as maxPageCount, pl.max_team_members as maxTeamMembers
     FROM Publishers p
     JOIN Plans pl ON p.plan_id = pl.id
     WHERE p.id = @publisherId`,
    { publisherId }
  );

  if (!publisher) {
    throw ApiError.notFound('Publisher not found');
  }

  // Add current user's role
  publisher.role = req.publisherRole;

  // Get flipbook count
  const stats = await queryOne<{ flipbookCount: number; memberCount: number }>(
    `SELECT
       (SELECT COUNT(*) FROM Flipbooks WHERE publisher_id = @publisherId AND deleted_at IS NULL) as flipbookCount,
       (SELECT COUNT(*) FROM PublisherMembers WHERE publisher_id = @publisherId) as memberCount`,
    { publisherId }
  );

  res.json({
    ...publisher,
    flipbookCount: stats?.flipbookCount || 0,
    memberCount: stats?.memberCount || 0,
  });
}));

/**
 * PATCH /api/publishers/:publisherId
 * Update publisher details
 */
router.patch('/:publisherId', requireOwner(), asyncHandler(async (req, res) => {
  const { publisherId } = req.params;
  const { name, bio, logoUrl } = req.body;

  const updates: string[] = [];
  const params: Record<string, any> = { publisherId };

  if (name !== undefined) {
    updates.push('name = @name');
    params.name = name;
  }
  if (bio !== undefined) {
    updates.push('bio = @bio');
    params.bio = bio;
  }
  if (logoUrl !== undefined) {
    updates.push('logo_url = @logoUrl');
    params.logoUrl = logoUrl;
  }

  if (updates.length === 0) {
    throw ApiError.badRequest('No fields to update');
  }

  updates.push('updated_at = GETUTCDATE()');

  await query(
    `UPDATE Publishers SET ${updates.join(', ')} WHERE id = @publisherId`,
    params
  );

  // Fetch updated publisher
  const publisher = await queryOne<any>(
    `SELECT id, name, slug, logo_url as logoUrl, bio, updated_at as updatedAt
     FROM Publishers WHERE id = @publisherId`,
    { publisherId }
  );

  res.json(publisher);
}));

/**
 * GET /api/publishers/by-slug/:slug
 * Get public publisher profile by slug
 */
router.get('/by-slug/:slug', asyncHandler(async (req, res) => {
  const { slug } = req.params;

  const publisher = await queryOne<any>(
    `SELECT p.id, p.name, p.slug, p.logo_url as logoUrl, p.bio
     FROM Publishers p
     WHERE p.slug = @slug`,
    { slug }
  );

  if (!publisher) {
    throw ApiError.notFound('Publisher not found');
  }

  // Get public flipbooks
  const flipbooks = await query<any>(
    `SELECT id, title, slug, description, thumbnail_url as thumbnailUrl,
            page_count as pageCount, created_at as createdAt
     FROM Flipbooks
     WHERE publisher_id = @publisherId
       AND visibility = 'public'
       AND status = 'ready'
       AND deleted_at IS NULL
     ORDER BY created_at DESC`,
    { publisherId: publisher.id }
  );

  res.json({
    ...publisher,
    flipbooks: flipbooks.recordset,
  });
}));

export default router;
