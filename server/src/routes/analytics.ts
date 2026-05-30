import { Router, Request, Response, NextFunction } from 'express';
import { query, queryOne, sql } from '../config/db.js';
import { requirePublisherRole } from '../middleware/index.js';

const router = Router();

/**
 * Get publisher analytics overview
 * GET /api/publishers/:publisherId/analytics
 */
router.get(
  '/publishers/:publisherId/analytics',
  requirePublisherRole(['owner', 'admin', 'analyst']),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { publisherId } = req.params;
      const { period = '30' } = req.query;
      const days = Math.min(parseInt(period as string) || 30, 365);

      // Get total views for period
      const viewsResult = await queryOne<any>(`
        SELECT
          COALESCE(SUM(total_views), 0) as totalViews,
          COALESCE(SUM(unique_views), 0) as uniqueViews
        FROM FlipbookStats fs
        JOIN Flipbooks f ON fs.flipbook_id = f.id
        WHERE f.publisher_id = @publisherId
          AND f.deleted_at IS NULL
          AND fs.stat_date >= DATEADD(day, -@days, CAST(GETUTCDATE() AS DATE))
      `, { publisherId, days });

      // Get flipbook count
      const flipbookResult = await queryOne<any>(`
        SELECT COUNT(*) as count
        FROM Flipbooks
        WHERE publisher_id = @publisherId AND deleted_at IS NULL
      `, { publisherId });

      // Get daily stats for chart
      const dailyStats = await query(`
        SELECT
          fs.stat_date as date,
          SUM(fs.total_views) as views,
          SUM(fs.unique_views) as uniqueViews
        FROM FlipbookStats fs
        JOIN Flipbooks f ON fs.flipbook_id = f.id
        WHERE f.publisher_id = @publisherId
          AND f.deleted_at IS NULL
          AND fs.stat_date >= DATEADD(day, -@days, CAST(GETUTCDATE() AS DATE))
        GROUP BY fs.stat_date
        ORDER BY fs.stat_date
      `, { publisherId, days });

      // Get top flipbooks
      const topFlipbooks = await query(`
        SELECT TOP 5
          f.id,
          f.title,
          f.thumbnail_url as thumbnailUrl,
          COALESCE(SUM(fs.total_views), 0) as views
        FROM Flipbooks f
        LEFT JOIN FlipbookStats fs ON f.id = fs.flipbook_id
          AND fs.stat_date >= DATEADD(day, -@days, CAST(GETUTCDATE() AS DATE))
        WHERE f.publisher_id = @publisherId AND f.deleted_at IS NULL
        GROUP BY f.id, f.title, f.thumbnail_url
        ORDER BY views DESC
      `, { publisherId, days });

      res.json({
        period: days,
        totalViews: viewsResult?.totalViews || 0,
        uniqueViews: viewsResult?.uniqueViews || 0,
        flipbookCount: flipbookResult?.count || 0,
        dailyStats: dailyStats.recordset,
        topFlipbooks: topFlipbooks.recordset,
      });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * Get specific flipbook analytics
 * GET /api/flipbooks/:flipbookId/analytics
 */
router.get(
  '/flipbooks/:flipbookId/analytics',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { flipbookId } = req.params;
      const { period = '30' } = req.query;
      const userId = req.user?.id;
      const days = Math.min(parseInt(period as string) || 30, 365);

      // Check access
      const flipbook = await queryOne<any>(`
        SELECT f.*, pm.role
        FROM Flipbooks f
        JOIN PublisherMembers pm ON f.publisher_id = pm.publisher_id
        WHERE f.id = @flipbookId AND pm.user_id = @userId
      `, { flipbookId, userId });

      if (!flipbook) {
        return res.status(404).json({ error: 'Flipbook not found' });
      }

      if (!['owner', 'admin', 'analyst'].includes(flipbook.role)) {
        return res.status(403).json({ error: 'Insufficient permissions' });
      }

      // Get overall stats
      const overallResult = await queryOne<any>(`
        SELECT
          COALESCE(SUM(total_views), 0) as totalViews,
          COALESCE(SUM(unique_views), 0) as uniqueViews,
          COALESCE(AVG(avg_time_sec), 0) as avgTimeSeconds
        FROM FlipbookStats
        WHERE flipbook_id = @flipbookId
          AND stat_date >= DATEADD(day, -@days, CAST(GETUTCDATE() AS DATE))
      `, { flipbookId, days });

      // Get daily stats
      const dailyStats = await query(`
        SELECT
          stat_date as date,
          total_views as views,
          unique_views as uniqueViews,
          avg_time_sec as avgTimeSeconds
        FROM FlipbookStats
        WHERE flipbook_id = @flipbookId
          AND stat_date >= DATEADD(day, -@days, CAST(GETUTCDATE() AS DATE))
        ORDER BY stat_date
      `, { flipbookId, days });

      // Get page stats
      const pageStats = await query(`
        SELECT
          page_num as pageNumber,
          SUM(views) as views,
          AVG(avg_time_sec) as avgTimeSeconds
        FROM PageStats
        WHERE flipbook_id = @flipbookId
          AND stat_date >= DATEADD(day, -@days, CAST(GETUTCDATE() AS DATE))
        GROUP BY page_num
        ORDER BY page_num
      `, { flipbookId, days });

      res.json({
        flipbook: {
          id: flipbook.id,
          title: flipbook.title,
          pageCount: flipbook.page_count,
        },
        period: days,
        totalViews: overallResult?.totalViews || 0,
        uniqueViews: overallResult?.uniqueViews || 0,
        avgTimeSeconds: Math.round(overallResult?.avgTimeSeconds || 0),
        dailyStats: dailyStats.recordset,
        pageStats: pageStats.recordset,
      });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * Record analytics event (public endpoint for viewer)
 * POST /api/analytics/event
 */
router.post(
  '/analytics/event',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const {
        flipbookId,
        sessionId,
        eventType,
        pageNum,
        durationMs,
        metadata,
      } = req.body;

      if (!flipbookId || !sessionId || !eventType) {
        return res.status(400).json({ error: 'Missing required fields' });
      }

      const validEventTypes = ['view_start', 'view_end', 'page_enter', 'page_exit', 'link_click'];
      if (!validEventTypes.includes(eventType)) {
        return res.status(400).json({ error: 'Invalid event type' });
      }

      // Get request info
      const ipAddress = req.ip || req.headers['x-forwarded-for'] || 'unknown';
      const userAgent = req.headers['user-agent'] || '';
      const referrer = req.headers['referer'] || '';

      // Insert event
      await query(`
        INSERT INTO AnalyticsEvents (
          flipbook_id, session_id, user_id, event_type,
          page_num, duration_ms, metadata,
          ip_address, user_agent, referrer
        )
        VALUES (
          @flipbookId, @sessionId, @userId, @eventType,
          @pageNum, @durationMs, @metadata,
          @ipAddress, @userAgent, @referrer
        )
      `, {
        flipbookId,
        sessionId,
        userId: req.user?.id || null,
        eventType,
        pageNum: pageNum || null,
        durationMs: durationMs || null,
        metadata: metadata ? JSON.stringify(metadata) : null,
        ipAddress: String(ipAddress).substring(0, 45),
        userAgent: String(userAgent).substring(0, 500),
        referrer: String(referrer).substring(0, 500),
      });

      res.status(201).json({ success: true });
    } catch (error) {
      next(error);
    }
  }
);

export default router;
