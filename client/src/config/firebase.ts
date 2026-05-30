import { initializeApp, type FirebaseApp } from 'firebase/app';
import {
  getAuth,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signInWithPopup,
  GoogleAuthProvider,
  signOut as firebaseSignOut,
  onAuthStateChanged,
  type Auth,
  type User,
} from 'firebase/auth';
import { env, isFirebaseConfigured } from './env';

let app: FirebaseApp | null = null;
let auth: Auth | null = null;

/**
 * Initialize Firebase (only if configured)
 */
function initFirebase(): { app: FirebaseApp; auth: Auth } | null {
  if (!isFirebaseConfigured) {
    console.warn('Firebase not configured. Auth features will be disabled.');
    return null;
  }

  if (!app) {
    app = initializeApp({
      apiKey: env.firebase.apiKey,
      authDomain: env.firebase.authDomain,
      projectId: env.firebase.projectId,
    });
    auth = getAuth(app);
  }

  return { app, auth: auth! };
}

// Initialize on module load
const firebase = initFirebase();

/**
 * Get Firebase Auth instance
 */
export function getFirebaseAuth(): Auth | null {
  return firebase?.auth ?? null;
}

/**
 * Sign in with email and password
 */
export async function signInWithEmail(email: string, password: string): Promise<User> {
  const authInstance = getFirebaseAuth();
  if (!authInstance) {
    throw new Error('Firebase not configured');
  }
  const result = await signInWithEmailAndPassword(authInstance, email, password);
  return result.user;
}

/**
 * Sign up with email and password
 */
export async function signUpWithEmail(email: string, password: string): Promise<User> {
  const authInstance = getFirebaseAuth();
  if (!authInstance) {
    throw new Error('Firebase not configured');
  }
  const result = await createUserWithEmailAndPassword(authInstance, email, password);
  return result.user;
}

/**
 * Sign in with Google
 */
export async function signInWithGoogle(): Promise<User> {
  const authInstance = getFirebaseAuth();
  if (!authInstance) {
    throw new Error('Firebase not configured');
  }
  const provider = new GoogleAuthProvider();
  const result = await signInWithPopup(authInstance, provider);
  return result.user;
}

/**
 * Sign out
 */
export async function signOut(): Promise<void> {
  const authInstance = getFirebaseAuth();
  if (authInstance) {
    await firebaseSignOut(authInstance);
  }
}

/**
 * Subscribe to auth state changes
 */
export function onAuthChange(callback: (user: User | null) => void): () => void {
  const authInstance = getFirebaseAuth();
  if (!authInstance) {
    // Call with null immediately and return no-op unsubscribe
    callback(null);
    return () => {};
  }
  return onAuthStateChanged(authInstance, callback);
}

/**
 * Get current user's ID token
 */
export async function getIdToken(forceRefresh = false): Promise<string | null> {
  const authInstance = getFirebaseAuth();
  const user = authInstance?.currentUser;
  if (!user) return null;
  return user.getIdToken(forceRefresh);
}

export type { User };
