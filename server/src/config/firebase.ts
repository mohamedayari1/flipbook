import admin from 'firebase-admin';
import { env } from './env.js';

let firebaseApp: admin.app.App | null = null;

/**
 * Initialize Firebase Admin SDK
 * Returns null if credentials are not configured (dev mode without Firebase)
 */
export function initializeFirebase(): admin.app.App | null {
  if (firebaseApp) {
    return firebaseApp;
  }

  // Skip initialization if no credentials (development without Firebase)
  if (!env.firebase.projectId || !env.firebase.clientEmail || !env.firebase.privateKey) {
    console.warn('Firebase credentials not configured. Auth will be disabled.');
    return null;
  }

  firebaseApp = admin.initializeApp({
    credential: admin.credential.cert({
      projectId: env.firebase.projectId,
      clientEmail: env.firebase.clientEmail,
      privateKey: env.firebase.privateKey,
    }),
  });

  console.log('Firebase Admin initialized');
  return firebaseApp;
}

/**
 * Get Firebase Auth instance
 */
export function getAuth(): admin.auth.Auth | null {
  const app = initializeFirebase();
  return app ? admin.auth(app) : null;
}

/**
 * Verify Firebase ID token
 * Returns decoded token or null if invalid/disabled
 */
export async function verifyIdToken(token: string): Promise<admin.auth.DecodedIdToken | null> {
  const auth = getAuth();
  if (!auth) {
    return null;
  }

  try {
    return await auth.verifyIdToken(token);
  } catch (error) {
    return null;
  }
}
