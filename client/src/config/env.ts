/**
 * Client environment configuration
 */
export const env = {
  apiUrl: import.meta.env.VITE_API_URL || '',
  firebase: {
    apiKey: import.meta.env.VITE_FIREBASE_API_KEY || '',
    authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || '',
    projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || '',
  },
  isDev: import.meta.env.DEV,
  isProd: import.meta.env.PROD,
} as const;

/**
 * Check if Firebase is configured
 */
export const isFirebaseConfigured =
  !!env.firebase.apiKey &&
  !!env.firebase.authDomain &&
  !!env.firebase.projectId;
