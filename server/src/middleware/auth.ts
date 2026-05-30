import { Request, Response, NextFunction } from 'express';
import { verifyIdToken } from '../config/firebase.js';
import { queryOne } from '../config/db.js';
import { env } from '../config/env.js';

/**
 * User attached to request after authentication
 */
export interface AuthUser {
  id: string;
  firebaseUid: string;
  email: string;
  displayName: string | null;
  avatarUrl: string | null;
}

/**
 * Extend Express Request type
 */
declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

/**
 * Authentication middleware
 * Verifies Firebase JWT and attaches user to request
 *
 * In dev mode without Firebase, creates a mock user for testing
 */
export async function authMiddleware(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  // Skip auth for non-API routes
  if (!req.path.startsWith('/api')) {
    next();
    return;
  }

  // Skip auth for public endpoints
  const publicPaths = [
    '/api/health',
    '/api/auth/register',
  ];
  if (publicPaths.some(p => req.path.startsWith(p))) {
    next();
    return;
  }

  const authHeader = req.headers.authorization;
  const token = authHeader?.split('Bearer ')[1];

  if (!token) {
    res.status(401).json({ error: 'Authorization token required' });
    return;
  }

  // Verify token with Firebase
  const decoded = await verifyIdToken(token);

  // Dev mode fallback: allow mock token "dev-token-{uid}"
  if (!decoded && env.isDev && token.startsWith('dev-token-')) {
    const mockUid = token.replace('dev-token-', '');
    const mockUser = await queryOne<AuthUser>(
      `SELECT id, firebase_uid as firebaseUid, email, display_name as displayName, avatar_url as avatarUrl
       FROM Users WHERE firebase_uid = @uid`,
      { uid: mockUid }
    );

    if (mockUser) {
      req.user = mockUser;
      next();
      return;
    }
  }

  if (!decoded) {
    res.status(401).json({ error: 'Invalid or expired token' });
    return;
  }

  // Fetch user from database
  const user = await queryOne<AuthUser>(
    `SELECT id, firebase_uid as firebaseUid, email, display_name as displayName, avatar_url as avatarUrl
     FROM Users WHERE firebase_uid = @uid`,
    { uid: decoded.uid }
  );

  if (!user) {
    res.status(401).json({ error: 'User not found. Please register first.' });
    return;
  }

  req.user = user;
  next();
}

/**
 * Optional auth middleware - attaches user if token present, but doesn't require it
 */
export async function optionalAuthMiddleware(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  const authHeader = req.headers.authorization;
  const token = authHeader?.split('Bearer ')[1];

  if (!token) {
    next();
    return;
  }

  const decoded = await verifyIdToken(token);
  if (!decoded) {
    next();
    return;
  }

  const user = await queryOne<AuthUser>(
    `SELECT id, firebase_uid as firebaseUid, email, display_name as displayName, avatar_url as avatarUrl
     FROM Users WHERE firebase_uid = @uid`,
    { uid: decoded.uid }
  );

  if (user) {
    req.user = user;
  }

  next();
}
