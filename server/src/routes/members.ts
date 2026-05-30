import { Router, Request, Response, NextFunction } from 'express';
import { v4 as uuid } from 'uuid';
import { query, queryOne, sql } from '../config/db.js';
import { requirePublisherRole } from '../middleware/index.js';

const router = Router();

/**
 * List publisher members
 * GET /api/publishers/:publisherId/members
 */
router.get(
  '/publishers/:publisherId/members',
  requirePublisherRole(['owner', 'admin']),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { publisherId } = req.params;

      const result = await query(`
        SELECT
          pm.id,
          pm.publisher_id as publisherId,
          pm.user_id as userId,
          pm.role,
          pm.joined_at as joinedAt,
          u.email,
          u.display_name as displayName,
          u.avatar_url as avatarUrl
        FROM PublisherMembers pm
        JOIN Users u ON pm.user_id = u.id
        WHERE pm.publisher_id = @publisherId
        ORDER BY
          CASE pm.role
            WHEN 'owner' THEN 1
            WHEN 'admin' THEN 2
            WHEN 'editor' THEN 3
            WHEN 'analyst' THEN 4
          END,
          pm.joined_at
      `, { publisherId });

      res.json(result.recordset);
    } catch (error) {
      next(error);
    }
  }
);

/**
 * Update member role
 * PATCH /api/publishers/:publisherId/members/:memberId
 */
router.patch(
  '/publishers/:publisherId/members/:memberId',
  requirePublisherRole(['owner', 'admin']),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { publisherId, memberId } = req.params;
      const { role } = req.body;
      const userId = req.user!.id;

      // Validate role
      const validRoles = ['admin', 'editor', 'analyst'];
      if (!validRoles.includes(role)) {
        return res.status(400).json({ error: 'Invalid role' });
      }

      // Get the member being updated
      const member = await queryOne<any>(`
        SELECT pm.*, p.owner_user_id as ownerUserId
        FROM PublisherMembers pm
        JOIN Publishers p ON pm.publisher_id = p.id
        WHERE pm.id = @memberId AND pm.publisher_id = @publisherId
      `, { memberId, publisherId });

      if (!member) {
        return res.status(404).json({ error: 'Member not found' });
      }

      // Cannot change owner's role
      if (member.role === 'owner') {
        return res.status(403).json({ error: 'Cannot change owner role' });
      }

      // Only owner can change admin roles
      if (member.role === 'admin' && member.ownerUserId !== userId) {
        return res.status(403).json({ error: 'Only owner can modify admin roles' });
      }

      // Update role
      await query(`
        UPDATE PublisherMembers
        SET role = @role
        WHERE id = @memberId
      `, { memberId, role });

      res.json({ success: true });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * Remove member from publisher
 * DELETE /api/publishers/:publisherId/members/:memberId
 */
router.delete(
  '/publishers/:publisherId/members/:memberId',
  requirePublisherRole(['owner', 'admin']),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { publisherId, memberId } = req.params;
      const userId = req.user!.id;

      // Get the member being removed
      const member = await queryOne<any>(`
        SELECT pm.*, p.owner_user_id as ownerUserId
        FROM PublisherMembers pm
        JOIN Publishers p ON pm.publisher_id = p.id
        WHERE pm.id = @memberId AND pm.publisher_id = @publisherId
      `, { memberId, publisherId });

      if (!member) {
        return res.status(404).json({ error: 'Member not found' });
      }

      // Cannot remove owner
      if (member.role === 'owner') {
        return res.status(403).json({ error: 'Cannot remove owner' });
      }

      // Only owner can remove admins
      if (member.role === 'admin' && member.ownerUserId !== userId) {
        return res.status(403).json({ error: 'Only owner can remove admins' });
      }

      // Delete member
      await query(`
        DELETE FROM PublisherMembers WHERE id = @memberId
      `, { memberId });

      res.status(204).send();
    } catch (error) {
      next(error);
    }
  }
);

/**
 * List pending invitations
 * GET /api/publishers/:publisherId/invitations
 */
router.get(
  '/publishers/:publisherId/invitations',
  requirePublisherRole(['owner', 'admin']),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { publisherId } = req.params;

      const result = await query(`
        SELECT
          i.id,
          i.email,
          i.role,
          i.expires_at as expiresAt,
          i.created_at as createdAt,
          u.display_name as invitedByName
        FROM Invitations i
        JOIN Users u ON i.invited_by = u.id
        WHERE i.publisher_id = @publisherId
          AND i.accepted_at IS NULL
          AND i.expires_at > GETUTCDATE()
        ORDER BY i.created_at DESC
      `, { publisherId });

      res.json(result.recordset);
    } catch (error) {
      next(error);
    }
  }
);

/**
 * Create invitation
 * POST /api/publishers/:publisherId/invitations
 */
router.post(
  '/publishers/:publisherId/invitations',
  requirePublisherRole(['owner', 'admin']),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { publisherId } = req.params;
      const { email, role } = req.body;
      const userId = req.user!.id;

      // Validate role
      const validRoles = ['admin', 'editor', 'analyst'];
      if (!validRoles.includes(role)) {
        return res.status(400).json({ error: 'Invalid role' });
      }

      // Only owner can invite admins
      const publisher = await queryOne<any>(`
        SELECT owner_user_id as ownerUserId FROM Publishers WHERE id = @publisherId
      `, { publisherId });

      if (role === 'admin' && publisher?.ownerUserId !== userId) {
        return res.status(403).json({ error: 'Only owner can invite admins' });
      }

      // Check if already a member
      const existingMember = await queryOne<any>(`
        SELECT pm.id FROM PublisherMembers pm
        JOIN Users u ON pm.user_id = u.id
        WHERE pm.publisher_id = @publisherId AND u.email = @email
      `, { publisherId, email });

      if (existingMember) {
        return res.status(400).json({ error: 'User is already a member' });
      }

      // Check for existing invitation
      const existingInvite = await queryOne<any>(`
        SELECT id FROM Invitations
        WHERE publisher_id = @publisherId
          AND email = @email
          AND accepted_at IS NULL
          AND expires_at > GETUTCDATE()
      `, { publisherId, email });

      if (existingInvite) {
        return res.status(400).json({ error: 'Invitation already sent to this email' });
      }

      // Create invitation
      const token = uuid().replace(/-/g, '') + uuid().replace(/-/g, '');
      const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 days

      const result = await query(`
        INSERT INTO Invitations (publisher_id, email, role, invited_by, token, expires_at)
        OUTPUT INSERTED.*
        VALUES (@publisherId, @email, @role, @userId, @token, @expiresAt)
      `, { publisherId, email, role, userId, token, expiresAt });

      res.status(201).json({
        id: result.recordset[0].id,
        email,
        role,
        expiresAt: result.recordset[0].expires_at,
        inviteUrl: `${process.env.CLIENT_URL || 'http://localhost:5173'}/invite/${token}`,
      });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * Cancel invitation
 * DELETE /api/publishers/:publisherId/invitations/:invitationId
 */
router.delete(
  '/publishers/:publisherId/invitations/:invitationId',
  requirePublisherRole(['owner', 'admin']),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { publisherId, invitationId } = req.params;

      const result = await query(`
        DELETE FROM Invitations
        WHERE id = @invitationId AND publisher_id = @publisherId
      `, { invitationId, publisherId });

      if (result.rowsAffected[0] === 0) {
        return res.status(404).json({ error: 'Invitation not found' });
      }

      res.status(204).send();
    } catch (error) {
      next(error);
    }
  }
);

/**
 * Accept invitation (for invited user)
 * POST /api/invitations/:token/accept
 */
router.post(
  '/invitations/:token/accept',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { token } = req.params;
      const userId = req.user?.id;

      if (!userId) {
        return res.status(401).json({ error: 'Authentication required' });
      }

      // Get invitation
      const invitation = await queryOne<any>(`
        SELECT * FROM Invitations
        WHERE token = @token
          AND accepted_at IS NULL
          AND expires_at > GETUTCDATE()
      `, { token });

      if (!invitation) {
        return res.status(404).json({ error: 'Invalid or expired invitation' });
      }

      // Check if user email matches
      const user = await queryOne<any>(`
        SELECT email FROM Users WHERE id = @userId
      `, { userId });

      if (user?.email?.toLowerCase() !== invitation.email.toLowerCase()) {
        return res.status(403).json({
          error: 'This invitation was sent to a different email address'
        });
      }

      // Add user as member
      await query(`
        INSERT INTO PublisherMembers (publisher_id, user_id, role, invited_by)
        VALUES (@publisherId, @userId, @role, @invitedBy)
      `, {
        publisherId: invitation.publisher_id,
        userId,
        role: invitation.role,
        invitedBy: invitation.invited_by,
      });

      // Mark invitation as accepted
      await query(`
        UPDATE Invitations SET accepted_at = GETUTCDATE() WHERE id = @id
      `, { id: invitation.id });

      // Get publisher info to return
      const publisher = await queryOne<any>(`
        SELECT id, name, slug FROM Publishers WHERE id = @publisherId
      `, { publisherId: invitation.publisher_id });

      res.json({
        success: true,
        publisher,
        role: invitation.role,
      });
    } catch (error) {
      next(error);
    }
  }
);

export default router;
