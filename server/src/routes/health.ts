import { Router } from 'express';
import { getPool } from '../config/db.js';

const router = Router();

/**
 * GET /api/health
 * Health check endpoint
 */
router.get('/', async (_req, res) => {
  const checks = {
    status: 'ok' as 'ok' | 'error',
    timestamp: new Date().toISOString(),
    services: {
      database: 'checking' as 'ok' | 'error' | 'checking',
    },
  };

  try {
    const pool = await getPool();
    await pool.request().query('SELECT 1');
    checks.services.database = 'ok';
  } catch {
    checks.services.database = 'error';
    checks.status = 'error';
  }

  const statusCode = checks.status === 'ok' ? 200 : 503;
  res.status(statusCode).json(checks);
});

export default router;
