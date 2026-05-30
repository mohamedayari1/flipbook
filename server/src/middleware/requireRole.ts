import { Request, Response, NextFunction } from 'express';
import { queryOne } from '../config/db.js';

/**
 * Publishing team roles
 */
export type PublisherRole = 'owner' | 'admin' | 'editor' | 'analyst';

/**
 * Extend Express Request type
 */
declare global {
  namespace Express {
    interface Request {
      publisherRole?: PublisherRole;
      publisherId?: string;
    }
  }
}

/**
 * Middleware factory to require specific roles for a publisher
 *
 * @param roles - Allowed roles for this endpoint
 * @returns Express middleware
 *
 * @example
 * router.post('/flipbooks', requireRole('owner', 'admin', 'editor'), uploadFlipbook);
 */
export function requireRole(...roles: PublisherRole[]) {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    if (!req.user) {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }

    // Get publisher ID from params or body
    const publisherId = req.params.publisherId || req.body.publisherId;

    if (!publisherId) {
      res.status(400).json({ error: 'Publisher ID required' });
      return;
    }

    // Check user's role in this publisher
    const member = await queryOne<{ role: PublisherRole }>(
      `SELECT role FROM PublisherMembers
       WHERE publisher_id = @publisherId AND user_id = @userId`,
      { publisherId, userId: req.user.id }
    );

    if (!member) {
      res.status(403).json({ error: 'You are not a member of this publisher' });
      return;
    }

    if (!roles.includes(member.role)) {
      res.status(403).json({
        error: 'Insufficient permissions',
        required: roles,
        current: member.role
      });
      return;
    }

    req.publisherRole = member.role;
    req.publisherId = publisherId;
    next();
  };
}

/**
 * Check if user has any role in the publisher (is a team member)
 */
export function requireMember() {
  return requireRole('owner', 'admin', 'editor', 'analyst');
}

/**
 * Check if user can manage content (upload/edit flipbooks)
 */
export function requireContentManager() {
  return requireRole('owner', 'admin', 'editor');
}

/**
 * Check if user can manage team and settings
 */
export function requireAdmin() {
  return requireRole('owner', 'admin');
}

/**
 * Check if user is the owner
 */
export function requireOwner() {
  return requireRole('owner');
}

/**
 * Alias for requireRole - requires user to have one of the specified roles
 */
export function requirePublisherRole(roles: PublisherRole[]) {
  return requireRole(...roles);
}
