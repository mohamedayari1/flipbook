import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.join(__dirname, '../../.env') });

/**
 * Environment configuration with validation
 */
export const env = {
  // Server
  nodeEnv: process.env.NODE_ENV || 'development',
  port: parseInt(process.env.PORT || '4000', 10),
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',

  // Database
  db: {
    server: process.env.DB_SERVER || 'localhost',
    port: parseInt(process.env.DB_PORT || '1433', 10),
    database: process.env.DB_NAME || 'fleepbook',
    user: process.env.DB_USER || 'sa',
    password: process.env.DB_PASSWORD || '',
  },

  // Firebase
  firebase: {
    projectId: process.env.FIREBASE_PROJECT_ID || '',
    clientEmail: process.env.FIREBASE_CLIENT_EMAIL || '',
    privateKey: (process.env.FIREBASE_PRIVATE_KEY || '').replace(/\\n/g, '\n'),
  },

  // Azure
  azure: {
    storageAccount: process.env.AZURE_STORAGE_ACCOUNT || '',
    storageKey: process.env.AZURE_STORAGE_KEY || '',
    cdnBaseUrl: process.env.AZURE_CDN_BASE_URL || '',
  },

  // Storage
  storage: {
    provider: (process.env.STORAGE_PROVIDER || 'local') as 'local' | 'azure',
    localPath: process.env.STORAGE_LOCAL_PATH || './uploads',
  },

  // Lemon Squeezy
  lemonSqueezy: {
    apiKey: process.env.LEMONSQUEEZY_API_KEY || '',
    storeId: process.env.LEMONSQUEEZY_STORE_ID || '',
    webhookSecret: process.env.LEMONSQUEEZY_WEBHOOK_SECRET || '',
  },

  // Computed
  isDev: process.env.NODE_ENV !== 'production',
  isProd: process.env.NODE_ENV === 'production',
} as const;

/**
 * Validate required environment variables
 */
export function validateEnv(): void {
  const required: string[] = [];

  // In production, validate all required vars
  if (env.isProd) {
    if (!env.db.password) required.push('DB_PASSWORD');
    if (!env.firebase.projectId) required.push('FIREBASE_PROJECT_ID');
    if (!env.firebase.clientEmail) required.push('FIREBASE_CLIENT_EMAIL');
    if (!env.firebase.privateKey) required.push('FIREBASE_PRIVATE_KEY');
  }

  if (required.length > 0) {
    throw new Error(`Missing required environment variables: ${required.join(', ')}`);
  }
}
