import { Router } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { query, queryOne } from '../config/db.js';
import { verifyIdToken } from '../config/firebase.js';
import { asyncHandler, ApiError } from '../middleware/index.js';

const router = Router();

/**
 * User with publishers for auth response
 */
interface AuthUserResponse {
  id: string;
  email: string;
  displayName: string | null;
  avatarUrl: string | null;
  emailVerified: boolean;
  publishers: Array<{
    id: string;
    name: string;
    slug: string;
    role: string;
    logoUrl: string | null;
  }>;
}

/**
 * POST /api/auth/register
 * Create user record after Firebase signup
 */
router.post('/register', asyncHandler(async (req, res) => {
  const { token, displayName } = req.body;

  if (!token) {
    throw ApiError.badRequest('Firebase token required');
  }

  // Verify Firebase token
  const decoded = await verifyIdToken(token);
  if (!decoded) {
    throw ApiError.unauthorized('Invalid Firebase token');
  }

  // Check if user already exists
  const existing = await queryOne<{ id: string }>(
    'SELECT id FROM Users WHERE firebase_uid = @uid',
    { uid: decoded.uid }
  );

  if (existing) {
    throw ApiError.conflict('User already registered');
  }

  // Create user
  const userId = uuidv4();
  await query(
    `INSERT INTO Users (id, firebase_uid, email, display_name, email_verified)
     VALUES (@id, @uid, @email, @displayName, @emailVerified)`,
    {
      id: userId,
      uid: decoded.uid,
      email: decoded.email,
      displayName: displayName || decoded.name || null,
      emailVerified: decoded.email_verified || false,
    }
  );

  // Fetch created user
  const user = await queryOne<AuthUserResponse>(
    `SELECT id, email, display_name as displayName, avatar_url as avatarUrl, email_verified as emailVerified
     FROM Users WHERE id = @id`,
    { id: userId }
  );

  res.status(201).json({
    ...user,
    publishers: [],
  });
}));

/**
 * GET /api/auth/me
 * Get current authenticated user with their publishers
 */
router.get('/me', asyncHandler(async (req, res) => {
  if (!req.user) {
    throw ApiError.unauthorized();
  }

  // Fetch user with publishers
  const user = await queryOne<Omit<AuthUserResponse, 'publishers'>>(
    `SELECT id, email, display_name as displayName, avatar_url as avatarUrl, email_verified as emailVerified
     FROM Users WHERE id = @id`,
    { id: req.user.id }
  );

  if (!user) {
    throw ApiError.notFound('User not found');
  }

  // Fetch user's publishers
  const publishersResult = await query<{
    id: string;
    name: string;
    slug: string;
    role: string;
    logoUrl: string | null;
  }>(
    `SELECT p.id, p.name, p.slug, pm.role, p.logo_url as logoUrl
     FROM Publishers p
     JOIN PublisherMembers pm ON p.id = pm.publisher_id
     WHERE pm.user_id = @userId
     ORDER BY pm.joined_at DESC`,
    { userId: req.user.id }
  );

  res.json({
    ...user,
    publishers: publishersResult.recordset,
  });
}));

/**
 * PATCH /api/auth/me
 * Update current user's profile
 */
router.patch('/me', asyncHandler(async (req, res) => {
  if (!req.user) {
    throw ApiError.unauthorized();
  }

  const { displayName, avatarUrl } = req.body;

  // Build update query dynamically
  const updates: string[] = [];
  const params: Record<string, any> = { id: req.user.id };

  if (displayName !== undefined) {
    updates.push('display_name = @displayName');
    params.displayName = displayName;
  }

  if (avatarUrl !== undefined) {
    updates.push('avatar_url = @avatarUrl');
    params.avatarUrl = avatarUrl;
  }

  if (updates.length === 0) {
    throw ApiError.badRequest('No fields to update');
  }

  updates.push('updated_at = GETUTCDATE()');

  await query(
    `UPDATE Users SET ${updates.join(', ')} WHERE id = @id`,
    params
  );

  // Return updated user
  const user = await queryOne<AuthUserResponse>(
    `SELECT id, email, display_name as displayName, avatar_url as avatarUrl, email_verified as emailVerified
     FROM Users WHERE id = @id`,
    { id: req.user.id }
  );

  res.json(user);
}));

export default router;
