import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import path from 'path';
import { fileURLToPath } from 'url';
import { mkdir } from 'fs/promises';

import { env, validateEnv } from './config/env.js';
import { getPool, closePool } from './config/db.js';
import { initializeFirebase } from './config/firebase.js';
import { authMiddleware, errorHandler } from './middleware/index.js';

// Routes
import authRoutes from './routes/auth.js';
import healthRoutes from './routes/health.js';
import publisherRoutes from './routes/publishers.js';
import flipbookRoutes from './routes/flipbooks.js';
import memberRoutes from './routes/members.js';
import viewerRoutes from './routes/viewers.js';
import analyticsRoutes from './routes/analytics.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/**
 * Create and configure Express application
 */
async function createApp(): Promise<express.Application> {
  const app = express();

  // Ensure uploads directory exists
  const uploadsPath = path.resolve(__dirname, '..', env.storage.localPath);
  await mkdir(uploadsPath, { recursive: true });

  // Security middleware
  app.use(helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  }));

  // CORS
  app.use(cors({
    origin: env.clientUrl,
    credentials: true,
  }));

  // Logging
  app.use(morgan(env.isDev ? 'dev' : 'combined'));

  // Serve uploaded files statically
  app.use('/uploads', express.static(uploadsPath));

  // Body parsing - JSON for most routes
  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true }));

  // Auth middleware for /api routes
  app.use(authMiddleware);

  // Routes
  app.use('/api/health', healthRoutes);
  app.use('/api/auth', authRoutes);
  app.use('/api/publishers', publisherRoutes);
  app.use('/api', flipbookRoutes); // Mounts both /api/publishers/:id/flipbooks and /api/flipbooks/:id
  app.use('/api', memberRoutes); // Team members and invitations
  app.use('/api', viewerRoutes); // Viewer groups
  app.use('/api', analyticsRoutes); // Analytics

  // Global error handler
  app.use(errorHandler);

  return app;
}

/**
 * Start the server
 */
async function start(): Promise<void> {
  try {
    // Validate environment
    validateEnv();

    // Initialize services
    await getPool();
    initializeFirebase();

    // Create and start app
    const app = await createApp();

    const server = app.listen(env.port, () => {
      console.log(`
╔═══════════════════════════════════════════════════╗
║           Fleepbook API Server Started            ║
╠═══════════════════════════════════════════════════╣
║  Environment: ${env.nodeEnv.padEnd(35)}║
║  Port:        ${String(env.port).padEnd(35)}║
║  Client URL:  ${env.clientUrl.padEnd(35)}║
╚═══════════════════════════════════════════════════╝
      `);
    });

    // Graceful shutdown
    const shutdown = async (signal: string) => {
      console.log(`\n${signal} received. Shutting down gracefully...`);
      server.close(async () => {
        await closePool();
        console.log('Server closed');
        process.exit(0);
      });
    };

    process.on('SIGTERM', () => shutdown('SIGTERM'));
    process.on('SIGINT', () => shutdown('SIGINT'));

  } catch (error) {
    console.error('Failed to start server:', error);
    process.exit(1);
  }
}

start();
