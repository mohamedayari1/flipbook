import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  type ReactNode,
} from 'react';
import type { PublisherSummary, PublisherRole } from '@/types';
import { useAuth } from './AuthContext';

const STORAGE_KEY = 'fleepbook-active-publisher';

/**
 * Active publisher with role info
 */
interface ActivePublisher {
  id: string;
  name: string;
  slug: string;
  role: PublisherRole;
}

/**
 * Publisher context value
 */
interface PublisherContextValue {
  /** Currently active publisher */
  activePublisher: ActivePublisher | null;
  /** List of publishers the user belongs to */
  publishers: PublisherSummary[];
  /** Set the active publisher */
  setActivePublisher: (publisher: ActivePublisher | null) => void;
  /** Check if user has specific role */
  hasRole: (...roles: PublisherRole[]) => boolean;
  /** Check if user can upload/edit content */
  canManageContent: boolean;
  /** Check if user can manage team and settings */
  canManageTeam: boolean;
  /** Check if user is the owner */
  isOwner: boolean;
}

const PublisherContext = createContext<PublisherContextValue | null>(null);

interface PublisherProviderProps {
  children: ReactNode;
}

/**
 * Publisher provider component
 * Manages active publisher state with localStorage persistence
 */
export function PublisherProvider({ children }: PublisherProviderProps) {
  const { user, isAuthenticated } = useAuth();
  const publishers = user?.publishers ?? [];

  // Initialize from localStorage
  const [activePublisher, setActivePublisherState] = useState<ActivePublisher | null>(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      return stored ? JSON.parse(stored) : null;
    } catch {
      return null;
    }
  });

  // Sync with user's publishers
  useEffect(() => {
    if (!isAuthenticated || publishers.length === 0) {
      // Clear active publisher if not authenticated or no publishers
      if (!isAuthenticated && activePublisher) {
        setActivePublisherState(null);
        localStorage.removeItem(STORAGE_KEY);
      }
      return;
    }

    // If active publisher is set, verify user still has access
    if (activePublisher) {
      const stillHasAccess = publishers.some((p) => p.id === activePublisher.id);
      if (!stillHasAccess) {
        // User no longer has access, switch to first publisher
        const first = publishers[0];
        setActivePublisher({
          id: first.id,
          name: first.name,
          slug: first.slug,
          role: first.role,
        });
        return;
      }

      // Update role if it changed
      const current = publishers.find((p) => p.id === activePublisher.id);
      if (current && current.role !== activePublisher.role) {
        setActivePublisher({
          ...activePublisher,
          role: current.role,
        });
      }
    } else {
      // No active publisher, auto-select first one
      const first = publishers[0];
      setActivePublisher({
        id: first.id,
        name: first.name,
        slug: first.slug,
        role: first.role,
      });
    }
  }, [isAuthenticated, publishers, activePublisher]);

  /**
   * Set active publisher with persistence
   */
  const setActivePublisher = useCallback((publisher: ActivePublisher | null) => {
    setActivePublisherState(publisher);
    if (publisher) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(publisher));
    } else {
      localStorage.removeItem(STORAGE_KEY);
    }
  }, []);

  /**
   * Check if user has any of the specified roles
   */
  const hasRole = useCallback(
    (...roles: PublisherRole[]): boolean => {
      if (!activePublisher) return false;
      return roles.includes(activePublisher.role);
    },
    [activePublisher]
  );

  // Role-based permission helpers
  const canManageContent = hasRole('owner', 'admin', 'editor');
  const canManageTeam = hasRole('owner', 'admin');
  const isOwner = hasRole('owner');

  return (
    <PublisherContext.Provider
      value={{
        activePublisher,
        publishers,
        setActivePublisher,
        hasRole,
        canManageContent,
        canManageTeam,
        isOwner,
      }}
    >
      {children}
    </PublisherContext.Provider>
  );
}

/**
 * Hook to access publisher context
 */
export function usePublisher(): PublisherContextValue {
  const context = useContext(PublisherContext);
  if (!context) {
    throw new Error('usePublisher must be used within a PublisherProvider');
  }
  return context;
}
