import { Router, Request, Response, NextFunction } from 'express';
import { query, queryOne, sql } from '../config/db.js';
import { requirePublisherRole } from '../middleware/index.js';

const router = Router();

/**
 * List viewer groups for a publisher
 * GET /api/publishers/:publisherId/viewer-groups
 */
router.get(
  '/publishers/:publisherId/viewer-groups',
  requirePublisherRole(['owner', 'admin', 'editor']),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { publisherId } = req.params;

      const result = await query(`
        SELECT
          vg.id,
          vg.publisher_id as publisherId,
          vg.name,
          vg.description,
          vg.created_at as createdAt,
          (SELECT COUNT(*) FROM ViewerGroupMembers WHERE group_id = vg.id) as memberCount
        FROM ViewerGroups vg
        WHERE vg.publisher_id = @publisherId
        ORDER BY vg.name
      `, { publisherId });

      res.json(result.recordset);
    } catch (error) {
      next(error);
    }
  }
);

/**
 * Create viewer group
 * POST /api/publishers/:publisherId/viewer-groups
 */
router.post(
  '/publishers/:publisherId/viewer-groups',
  requirePublisherRole(['owner', 'admin', 'editor']),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { publisherId } = req.params;
      const { name, description } = req.body;

      if (!name || name.trim().length < 2) {
        return res.status(400).json({ error: 'Name is required (min 2 characters)' });
      }

      const result = await query(`
        INSERT INTO ViewerGroups (publisher_id, name, description)
        OUTPUT INSERTED.id, INSERTED.name, INSERTED.description, INSERTED.created_at as createdAt
        VALUES (@publisherId, @name, @description)
      `, { publisherId, name: name.trim(), description: description?.trim() || null });

      res.status(201).json({
        ...result.recordset[0],
        publisherId,
        memberCount: 0,
      });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * Update viewer group
 * PATCH /api/viewer-groups/:groupId
 */
router.patch(
  '/viewer-groups/:groupId',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { groupId } = req.params;
      const { name, description } = req.body;
      const userId = req.user?.id;

      // Check access
      const group = await queryOne<any>(`
        SELECT vg.*, pm.role
        FROM ViewerGroups vg
        JOIN PublisherMembers pm ON vg.publisher_id = pm.publisher_id
        WHERE vg.id = @groupId AND pm.user_id = @userId
      `, { groupId, userId });

      if (!group) {
        return res.status(404).json({ error: 'Viewer group not found' });
      }

      if (!['owner', 'admin', 'editor'].includes(group.role)) {
        return res.status(403).json({ error: 'Insufficient permissions' });
      }

      // Build update
      const updates: string[] = [];
      const params: Record<string, any> = { groupId };

      if (name !== undefined) {
        if (name.trim().length < 2) {
          return res.status(400).json({ error: 'Name must be at least 2 characters' });
        }
        updates.push('name = @name');
        params.name = name.trim();
      }

      if (description !== undefined) {
        updates.push('description = @description');
        params.description = description?.trim() || null;
      }

      if (updates.length === 0) {
        return res.status(400).json({ error: 'No updates provided' });
      }

      updates.push('updated_at = GETUTCDATE()');

      await query(`
        UPDATE ViewerGroups SET ${updates.join(', ')} WHERE id = @groupId
      `, params);

      res.json({ success: true });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * Delete viewer group
 * DELETE /api/viewer-groups/:groupId
 */
router.delete(
  '/viewer-groups/:groupId',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { groupId } = req.params;
      const userId = req.user?.id;

      // Check access
      const group = await queryOne<any>(`
        SELECT vg.*, pm.role
        FROM ViewerGroups vg
        JOIN PublisherMembers pm ON vg.publisher_id = pm.publisher_id
        WHERE vg.id = @groupId AND pm.user_id = @userId
      `, { groupId, userId });

      if (!group) {
        return res.status(404).json({ error: 'Viewer group not found' });
      }

      if (!['owner', 'admin', 'editor'].includes(group.role)) {
        return res.status(403).json({ error: 'Insufficient permissions' });
      }

      // Delete group (cascade will handle members and flipbook access)
      await query(`DELETE FROM ViewerGroups WHERE id = @groupId`, { groupId });

      res.status(204).send();
    } catch (error) {
      next(error);
    }
  }
);

/**
 * Get viewer group members
 * GET /api/viewer-groups/:groupId/members
 */
router.get(
  '/viewer-groups/:groupId/members',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { groupId } = req.params;
      const userId = req.user?.id;

      // Check access
      const group = await queryOne<any>(`
        SELECT vg.*, pm.role
        FROM ViewerGroups vg
        JOIN PublisherMembers pm ON vg.publisher_id = pm.publisher_id
        WHERE vg.id = @groupId AND pm.user_id = @userId
      `, { groupId, userId });

      if (!group) {
        return res.status(404).json({ error: 'Viewer group not found' });
      }

      const result = await query(`
        SELECT
          vgm.group_id as groupId,
          vgm.user_id as userId,
          vgm.added_at as addedAt,
          u.email,
          u.display_name as displayName,
          u.avatar_url as avatarUrl
        FROM ViewerGroupMembers vgm
        JOIN Users u ON vgm.user_id = u.id
        WHERE vgm.group_id = @groupId
        ORDER BY u.email
      `, { groupId });

      res.json(result.recordset);
    } catch (error) {
      next(error);
    }
  }
);

/**
 * Add member to viewer group
 * POST /api/viewer-groups/:groupId/members
 */
router.post(
  '/viewer-groups/:groupId/members',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { groupId } = req.params;
      const { email } = req.body;
      const currentUserId = req.user?.id;

      if (!email) {
        return res.status(400).json({ error: 'Email is required' });
      }

      // Check access
      const group = await queryOne<any>(`
        SELECT vg.*, pm.role
        FROM ViewerGroups vg
        JOIN PublisherMembers pm ON vg.publisher_id = pm.publisher_id
        WHERE vg.id = @groupId AND pm.user_id = @currentUserId
      `, { groupId, currentUserId });

      if (!group) {
        return res.status(404).json({ error: 'Viewer group not found' });
      }

      if (!['owner', 'admin', 'editor'].includes(group.role)) {
        return res.status(403).json({ error: 'Insufficient permissions' });
      }

      // Find user by email
      const user = await queryOne<any>(`
        SELECT id, email, display_name as displayName, avatar_url as avatarUrl
        FROM Users WHERE email = @email
      `, { email: email.toLowerCase() });

      if (!user) {
        return res.status(404).json({ error: 'User not found. They must sign up first.' });
      }

      // Check if already in group
      const existing = await queryOne<any>(`
        SELECT 1 FROM ViewerGroupMembers
        WHERE group_id = @groupId AND user_id = @userId
      `, { groupId, userId: user.id });

      if (existing) {
        return res.status(400).json({ error: 'User is already in this group' });
      }

      // Add to group
      await query(`
        INSERT INTO ViewerGroupMembers (group_id, user_id, added_by)
        VALUES (@groupId, @userId, @addedBy)
      `, { groupId, userId: user.id, addedBy: currentUserId });

      res.status(201).json({
        groupId,
        userId: user.id,
        email: user.email,
        displayName: user.displayName,
        avatarUrl: user.avatarUrl,
        addedAt: new Date().toISOString(),
      });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * Remove member from viewer group
 * DELETE /api/viewer-groups/:groupId/members/:userId
 */
router.delete(
  '/viewer-groups/:groupId/members/:userId',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { groupId, userId } = req.params;
      const currentUserId = req.user?.id;

      // Check access
      const group = await queryOne<any>(`
        SELECT vg.*, pm.role
        FROM ViewerGroups vg
        JOIN PublisherMembers pm ON vg.publisher_id = pm.publisher_id
        WHERE vg.id = @groupId AND pm.user_id = @currentUserId
      `, { groupId, currentUserId });

      if (!group) {
        return res.status(404).json({ error: 'Viewer group not found' });
      }

      if (!['owner', 'admin', 'editor'].includes(group.role)) {
        return res.status(403).json({ error: 'Insufficient permissions' });
      }

      // Remove from group
      const result = await query(`
        DELETE FROM ViewerGroupMembers
        WHERE group_id = @groupId AND user_id = @userId
      `, { groupId, userId });

      if (result.rowsAffected[0] === 0) {
        return res.status(404).json({ error: 'Member not found in group' });
      }

      res.status(204).send();
    } catch (error) {
      next(error);
    }
  }
);

/**
 * Get flipbooks assigned to a viewer group
 * GET /api/viewer-groups/:groupId/flipbooks
 */
router.get(
  '/viewer-groups/:groupId/flipbooks',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { groupId } = req.params;
      const userId = req.user?.id;

      // Check access
      const group = await queryOne<any>(`
        SELECT vg.*, pm.role
        FROM ViewerGroups vg
        JOIN PublisherMembers pm ON vg.publisher_id = pm.publisher_id
        WHERE vg.id = @groupId AND pm.user_id = @userId
      `, { groupId, userId });

      if (!group) {
        return res.status(404).json({ error: 'Viewer group not found' });
      }

      const result = await query(`
        SELECT f.id, f.title, f.thumbnail_url as thumbnailUrl
        FROM FlipbookAccess fa
        JOIN Flipbooks f ON fa.flipbook_id = f.id
        WHERE fa.group_id = @groupId AND f.deleted_at IS NULL
        ORDER BY f.title
      `, { groupId });

      res.json(result.recordset);
    } catch (error) {
      next(error);
    }
  }
);

export default router;
