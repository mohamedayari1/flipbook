import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  type ReactNode,
} from 'react';
import {
  onAuthChange,
  signInWithEmail as firebaseSignInEmail,
  signUpWithEmail as firebaseSignUpEmail,
  signInWithGoogle as firebaseSignInGoogle,
  signOut as firebaseSignOut,
  getIdToken,
  type User as FirebaseUser,
} from '@/config/firebase';
import { api } from '@/api/client';
import type { AuthUser } from '@/types';

/**
 * Auth context value
 */
interface AuthContextValue {
  /** Firebase user object */
  firebaseUser: FirebaseUser | null;
  /** Database user with publishers */
  user: AuthUser | null;
  /** Whether auth state is loading */
  isLoading: boolean;
  /** Whether user is authenticated */
  isAuthenticated: boolean;
  /** Sign in with email and password */
  signInWithEmail: (email: string, password: string) => Promise<void>;
  /** Sign up with email and password */
  signUpWithEmail: (email: string, password: string, displayName?: string) => Promise<void>;
  /** Sign in with Google */
  signInWithGoogle: () => Promise<void>;
  /** Sign out */
  signOut: () => Promise<void>;
  /** Refresh user data from server */
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

interface AuthProviderProps {
  children: ReactNode;
}

/**
 * Auth provider component
 * Manages Firebase auth state and syncs with backend
 */
export function AuthProvider({ children }: AuthProviderProps) {
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const isAuthenticated = !!firebaseUser && !!user;

  /**
   * Fetch user data from backend
   */
  const fetchUser = useCallback(async () => {
    try {
      const userData = await api.get<AuthUser>('/auth/me');
      setUser(userData);
    } catch (error) {
      console.error('Failed to fetch user:', error);
      setUser(null);
    }
  }, []);

  /**
   * Refresh user data
   */
  const refreshUser = useCallback(async () => {
    if (firebaseUser) {
      await fetchUser();
    }
  }, [firebaseUser, fetchUser]);

  // Listen to Firebase auth state changes
  useEffect(() => {
    const unsubscribe = onAuthChange(async (fbUser) => {
      setFirebaseUser(fbUser);

      if (fbUser) {
        await fetchUser();
      } else {
        setUser(null);
      }

      setIsLoading(false);
    });

    return unsubscribe;
  }, [fetchUser]);

  /**
   * Sign in with email and password
   */
  const signInWithEmail = useCallback(async (email: string, password: string) => {
    setIsLoading(true);
    try {
      await firebaseSignInEmail(email, password);
      // Auth state change listener will handle fetching user
    } finally {
      setIsLoading(false);
    }
  }, []);

  /**
   * Sign up with email and password
   */
  const signUpWithEmail = useCallback(
    async (email: string, password: string, displayName?: string) => {
      setIsLoading(true);
      try {
        const fbUser = await firebaseSignUpEmail(email, password);
        const token = await fbUser.getIdToken();

        // Register user in backend
        const userData = await api.post<AuthUser>('/auth/register', {
          token,
          displayName,
        });
        setUser(userData);
      } finally {
        setIsLoading(false);
      }
    },
    []
  );

  /**
   * Sign in with Google
   */
  const signInWithGoogle = useCallback(async () => {
    setIsLoading(true);
    try {
      const fbUser = await firebaseSignInGoogle();

      // Check if user exists in backend
      try {
        await fetchUser();
      } catch {
        // User doesn't exist, register them
        const token = await fbUser.getIdToken();
        const userData = await api.post<AuthUser>('/auth/register', {
          token,
          displayName: fbUser.displayName,
        });
        setUser(userData);
      }
    } finally {
      setIsLoading(false);
    }
  }, [fetchUser]);

  /**
   * Sign out
   */
  const signOut = useCallback(async () => {
    setIsLoading(true);
    try {
      await firebaseSignOut();
      setUser(null);
    } finally {
      setIsLoading(false);
    }
  }, []);

  return (
    <AuthContext.Provider
      value={{
        firebaseUser,
        user,
        isLoading,
        isAuthenticated,
        signInWithEmail,
        signUpWithEmail,
        signInWithGoogle,
        signOut,
        refreshUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

/**
 * Hook to access auth context
 */
export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
