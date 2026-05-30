# Flipbook SaaS — Frontend Implementation Specification

**Version:** 1.0
**Author:** Engineering Team
**Last Updated:** May 2026
**Status:** Pending Approval

---

## Table of Contents

k 
1. [Executive Summary](#1-executive-summary)
2. [Technology Stack](#2-technology-stack)
3. [Project Structure](#3-project-structure)
4. [Type System Architecture](#4-type-system-architecture)
5. [State Management Strategy](#5-state-management-strategy)
6. [Component Architecture](#6-component-architecture)
7. [API Integration Layer](#7-api-integration-layer)
8. [Authentication Flow](#8-authentication-flow)
9. [Routing & Navigation](#9-routing--navigation)
10. [Flipbook Viewer Implementation](#10-flipbook-viewer-implementation)
11. [Analytics Client](#11-analytics-client)
12. [Error Handling & Boundary Strategy](#12-error-handling--boundary-strategy)
13. [Testing Strategy](#13-testing-strategy)
14. [Build & Deployment](#14-build--deployment)
15. [Sequence Diagrams](#15-sequence-diagrams)
16. [Implementation Phases](#16-implementation-phases)

---

## 1. Executive Summary

This document outlines the frontend implementation for the Flipbook SaaS platform — a multi-tenant application enabling publishers to convert PDFs into interactive flipbooks with granular viewer access control.

The frontend is a Single Page Application (SPA) built with React 18, TypeScript, and Vite. It communicates with the Express backend via a REST API, uses Firebase for authentication, and renders flipbooks using the StPageFlip library.

**Key Technical Decisions:**

- **TypeScript** for type safety across the entire codebase
- **useState + useEffect** for all state management (no external state management libraries)
- **React Router v6** with type-safe route definitions
- **react-hot-toast** for toast notifications
- **Feature-based folder structure** for maintainability at scale

---

## 2. Technology Stack

### Core Framework

| Package | Version | Purpose |
|---------|---------|---------|
| `react` | ^18.3.x | UI library |
| `react-dom` | ^18.3.x | DOM rendering |
| `typescript` | ^5.4.x | Type system |
| `vite` | ^5.2.x | Build tooling & dev server |

### Routing & Navigation

| Package | Version | Purpose |
|---------|---------|---------|
| `react-router-dom` | ^6.22.x | Client-side routing |

### State Management

**No external state management libraries.** Use React's built-in `useState` and `useEffect` hooks for all state management:

| Pattern | Purpose |
|---------|---------|
| `useState` | Local component state, form state, UI state |
| `useEffect` | Data fetching, subscriptions, side effects |
| `useContext` | Sharing state across component tree (Auth, Publisher) |
| `useReducer` | Complex state logic (optional, for complex forms) |

### Notifications

| Package | Version | Purpose |
|---------|---------|---------|
| `react-hot-toast` | ^2.4.x | Toast notifications |

### Authentication

| Package | Version | Purpose |
|---------|---------|---------|
| `firebase` | ^10.11.x | Firebase Auth SDK |

### Flipbook Rendering

| Package | Version | Purpose |
|---------|---------|---------|
| `page-flip` | ^2.0.x | StPageFlip flipbook engine |

### UI Components & Styling

| Package | Version | Purpose |
|---------|---------|---------|
| `tailwindcss` | ^3.4.x | Utility-first CSS |
| `@headlessui/react` | ^1.7.x | Accessible primitives |
| `lucide-react` | ^0.363.x | Icon library |
| `clsx` | ^2.1.x | Conditional class names |
| `tailwind-merge` | ^2.2.x | Merge Tailwind classes safely |

### Forms & Validation

| Package | Version | Purpose |
|---------|---------|---------|
| `react-hook-form` | ^7.51.x | Form state management |
| `zod` | ^3.22.x | Schema validation |
| `@hookform/resolvers` | ^3.3.x | Zod resolver for RHF |

### Charts & Visualization

| Package | Version | Purpose |
|---------|---------|---------|
| `recharts` | ^2.12.x | Analytics charts |

### HTTP Client

| Package | Version | Purpose |
|---------|---------|---------|
| `ky` | ^1.2.x | HTTP client (fetch wrapper) |

### Date Handling

| Package | Version | Purpose |
|---------|---------|---------|
| `date-fns` | ^3.6.x | Date manipulation |

### Development Dependencies

| Package | Version | Purpose |
|---------|---------|---------|
| `@types/react` | ^18.2.x | React type definitions |
| `@types/react-dom` | ^18.2.x | ReactDOM type definitions |
| `eslint` | ^8.57.x | Linting |
| `@typescript-eslint/eslint-plugin` | ^7.3.x | TS-specific lint rules |
| `prettier` | ^3.2.x | Code formatting |
| `vitest` | ^1.4.x | Unit testing |
| `@testing-library/react` | ^14.2.x | Component testing |
| `@testing-library/user-event` | ^14.5.x | User interaction simulation |
| `msw` | ^2.2.x | API mocking |
| `playwright` | ^1.42.x | E2E testing |

---

## 3. Project Structure

```
client/
├── public/
│   └── favicon.ico
├── src/
│   ├── main.tsx                    # Application entry point
│   ├── App.tsx                     # Root component, providers setup
│   ├── vite-env.d.ts               # Vite environment types
│   │
│   ├── config/
│   │   ├── env.ts                  # Environment variable access
│   │   ├── firebase.ts             # Firebase initialization
│   │   └── routes.ts               # Route path constants
│   │
│   ├── types/
│   │   ├── index.ts                # Re-exports
│   │   ├── api.ts                  # API request/response types
│   │   ├── entities.ts             # Domain entity types
│   │   ├── auth.ts                 # Authentication types
│   │   └── analytics.ts            # Analytics event types
│   │
│   ├── api/
│   │   ├── client.ts               # HTTP client instance
│   │   ├── auth.api.ts             # Auth endpoints
│   │   ├── publishers.api.ts       # Publisher endpoints
│   │   ├── flipbooks.api.ts        # Flipbook endpoints
│   │   ├── members.api.ts          # Team member endpoints
│   │   ├── viewers.api.ts          # Viewer group endpoints
│   │   ├── analytics.api.ts        # Analytics endpoints
│   │   └── subscriptions.api.ts    # Billing endpoints
│   │
│   ├── hooks/
│   │   ├── useAuth.ts              # Authentication hook (useState + useEffect)
│   │   ├── useCurrentPublisher.ts  # Active publisher context
│   │   ├── usePermissions.ts       # Role-based access
│   │   ├── useApi.ts               # Generic API fetch hook (useState + useEffect)
│   │   ├── useDebounce.ts          # Debounce utility
│   │   └── useMediaQuery.ts        # Responsive breakpoints
│   │
│   ├── context/
│   │   ├── AuthContext.tsx         # Firebase auth context + state
│   │   └── PublisherContext.tsx    # Active publisher context + state
│   │
│   ├── components/
│   │   ├── ui/                     # Generic UI primitives
│   │   │   ├── Button.tsx
│   │   │   ├── Input.tsx
│   │   │   ├── Select.tsx
│   │   │   ├── Modal.tsx
│   │   │   ├── Dropdown.tsx
│   │   │   ├── Avatar.tsx
│   │   │   ├── Badge.tsx
│   │   │   ├── Card.tsx
│   │   │   ├── Spinner.tsx
│   │   │   └── Skeleton.tsx
│   │   ├── layout/                 # Layout components
│   │   │   ├── DashboardLayout.tsx
│   │   │   ├── PublicLayout.tsx
│   │   │   ├── Sidebar.tsx
│   │   │   ├── Header.tsx
│   │   │   └── Footer.tsx
│   │   ├── auth/                   # Auth-related components
│   │   │   ├── LoginForm.tsx
│   │   │   ├── RegisterForm.tsx
│   │   │   ├── GoogleSignInButton.tsx
│   │   │   └── ProtectedRoute.tsx
│   │   ├── flipbook/               # Flipbook components
│   │   │   ├── FlipbookViewer.tsx
│   │   │   ├── FlipbookCard.tsx
│   │   │   ├── FlipbookGrid.tsx
│   │   │   ├── FlipbookUploader.tsx
│   │   │   ├── FlipbookSettings.tsx
│   │   │   ├── VisibilityBadge.tsx
│   │   │   └── ProcessingStatus.tsx
│   │   ├── publisher/              # Publisher components
│   │   │   ├── PublisherProfile.tsx
│   │   │   ├── PublisherSelector.tsx
│   │   │   └── CreatePublisherForm.tsx
│   │   ├── team/                   # Team management
│   │   │   ├── MemberList.tsx
│   │   │   ├── InviteMemberModal.tsx
│   │   │   └── RoleSelect.tsx
│   │   ├── viewers/                # Viewer access control
│   │   │   ├── ViewerGroupList.tsx
│   │   │   ├── ViewerGroupForm.tsx
│   │   │   ├── AccessControlPanel.tsx
│   │   │   └── GroupMemberList.tsx
│   │   ├── analytics/              # Analytics components
│   │   │   ├── StatsOverview.tsx
│   │   │   ├── ViewsChart.tsx
│   │   │   ├── PageHeatmap.tsx
│   │   │   └── DateRangePicker.tsx
│   │   └── billing/                # Billing components
│   │       ├── PlanCard.tsx
│   │       ├── PlanComparison.tsx
│   │       ├── CurrentPlanBanner.tsx
│   │       └── UsageIndicator.tsx
│   │
│   ├── pages/
│   │   ├── public/
│   │   │   ├── LandingPage.tsx
│   │   │   ├── LoginPage.tsx
│   │   │   ├── RegisterPage.tsx
│   │   │   ├── PublisherProfilePage.tsx   # /p/:slug
│   │   │   └── ViewerPage.tsx             # /view/:flipbookId
│   │   ├── dashboard/
│   │   │   ├── DashboardPage.tsx          # /dashboard
│   │   │   ├── UploadPage.tsx             # /dashboard/upload
│   │   │   ├── FlipbooksPage.tsx          # /dashboard/flipbooks
│   │   │   ├── FlipbookDetailPage.tsx     # /dashboard/flipbooks/:id
│   │   │   ├── TeamPage.tsx               # /dashboard/team
│   │   │   ├── ViewersPage.tsx            # /dashboard/viewers
│   │   │   ├── AnalyticsPage.tsx          # /dashboard/analytics
│   │   │   ├── AnalyticsDetailPage.tsx    # /dashboard/analytics/:flipbookId
│   │   │   ├── BillingPage.tsx            # /dashboard/billing (current plan + usage)
│   │   │   └── SubscriptionPage.tsx       # /dashboard/subscription (upgrade/downgrade)
│   │   └── NotFoundPage.tsx
│   │
│   ├── lib/
│   │   ├── analytics.ts            # Client-side event tracking
│   │   ├── cn.ts                   # Class name utility
│   │   ├── formatters.ts           # Date/number formatting
│   │   └── validators.ts           # Zod schemas
│   │
│   └── styles/
│       └── globals.css             # Tailwind imports + custom CSS
│
├── index.html
├── vite.config.ts
├── tsconfig.json
├── tsconfig.node.json
├── tailwind.config.ts
├── postcss.config.js
├── .eslintrc.cjs
├── .prettierrc
└── package.json
```

---

## 4. Type System Architecture

### 4.1 Entity Types

These types mirror the database schema and represent domain objects returned from the API.

```typescript
// src/types/entities.ts

export type UUID = string;

export interface User {
  id: UUID;
  firebaseUid: string;
  email: string;
  displayName: string | null;
  avatarUrl: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Plan {
  id: UUID;
  name: 'free' | 'starter' | 'pro' | 'enterprise';
  maxFlipbooks: number;      // -1 = unlimited
  maxStorageMb: number;
  maxPageCount: number;
  priceMonthly: number;
  lemonsqueezyVariantId: string | null;
}

export interface Publisher {
  id: UUID;
  name: string;
  slug: string;
  ownerUserId: UUID;
  planId: UUID;
  storageUsedMb: number;
  logoUrl: string | null;
  bio: string | null;
  createdAt: string;
  updatedAt: string;
  // Populated via JOIN
  plan?: Plan;
  memberRole?: PublisherRole;
}

// Publishing team roles (NOT viewer - viewers are external users managed via ViewerGroups)
export type PublisherRole = 'owner' | 'admin' | 'editor' | 'analyst';

export interface PublisherMember {
  id: UUID;
  publisherId: UUID;
  userId: UUID;
  role: PublisherRole;
  invitedBy: UUID | null;
  joinedAt: string;
  // Populated via JOIN
  user?: Pick<User, 'id' | 'email' | 'displayName' | 'avatarUrl'>;
}

export type FlipbookVisibility = 'public' | 'viewers_only' | 'private';
export type FlipbookStatus = 'pending' | 'processing' | 'ready' | 'error';

export interface Flipbook {
  id: UUID;
  publisherId: UUID;
  uploadedBy: UUID;
  title: string;
  slug: string;
  description: string | null;
  visibility: FlipbookVisibility;
  privateToken: string | null;
  pdfBlobPath: string | null;
  pageCount: number | null;
  sizeMb: number | null;
  thumbnailUrl: string | null;
  status: FlipbookStatus;
  errorMessage: string | null;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
}

export interface FlipbookWithPages extends Flipbook {
  pageUrls: string[];  // CDN URLs or SAS token URLs
}

export interface ViewerGroup {
  id: UUID;
  publisherId: UUID;
  name: string;
  createdAt: string;
  memberCount?: number;
}

export interface ViewerGroupMember {
  groupId: UUID;
  userId: UUID;
  addedAt: string;
  user?: Pick<User, 'id' | 'email' | 'displayName' | 'avatarUrl'>;
}

export interface FlipbookAccess {
  flipbookId: UUID;
  groupId: UUID;
  group?: ViewerGroup;
}

export interface Subscription {
  id: UUID;
  publisherId: UUID;
  planId: UUID;
  lemonsqueezySubId: string | null;
  status: 'active' | 'past_due' | 'cancelled' | 'trialing';
  periodStart: string | null;
  periodEnd: string | null;
  plan?: Plan;
}
```

### 4.2 API Types

Request/response types for API operations.

```typescript
// src/types/api.ts

import type {
  Flipbook, FlipbookVisibility, Publisher,
  PublisherRole, Plan, UUID
} from './entities';

// Generic API response wrapper
export interface ApiResponse<T> {
  data: T;
}

export interface ApiError {
  error: string;
  code?: string;
  details?: Record<string, string[]>;
}

export interface PaginatedResponse<T> {
  data: T[];
  total: number;
  page: number;
  pageSize: number;
  hasMore: boolean;
}

// Auth
export interface RegisterRequest {
  email: string;
  displayName?: string;
}

export interface AuthUser {
  id: UUID;
  email: string;
  displayName: string | null;
  avatarUrl: string | null;
  publishers: Array<{
    id: UUID;
    name: string;
    slug: string;
    role: PublisherRole;
  }>;
}

// Publishers
export interface CreatePublisherRequest {
  name: string;
  slug: string;
  bio?: string;
}

export interface UpdatePublisherRequest {
  name?: string;
  bio?: string;
  logoFile?: File;
}

// Flipbooks
export interface UploadFlipbookRequest {
  title: string;
  description?: string;
  visibility: FlipbookVisibility;
  file: File;
}

export interface UpdateFlipbookRequest {
  title?: string;
  description?: string;
  visibility?: FlipbookVisibility;
}

export interface FlipbookListParams {
  page?: number;
  pageSize?: number;
  status?: 'pending' | 'processing' | 'ready' | 'error';
  search?: string;
}

// Members
export interface InviteMemberRequest {
  email: string;
  role: PublisherRole;
}

export interface UpdateMemberRoleRequest {
  role: PublisherRole;
}

// Viewer Groups
export interface CreateViewerGroupRequest {
  name: string;
}

export interface AddGroupMemberRequest {
  email: string;
}

// Flipbook Access
export interface GrantAccessRequest {
  groupIds: UUID[];
}

// Subscriptions
export interface CheckoutRequest {
  planId: UUID;
  successUrl: string;
  cancelUrl: string;
}

export interface CheckoutResponse {
  checkoutUrl: string;
}
```

### 4.3 Analytics Types

```typescript
// src/types/analytics.ts

import type { UUID } from './entities';

export type AnalyticsEventType =
  | 'view_start'
  | 'view_end'
  | 'page_enter'
  | 'page_exit'
  | 'link_click';

export interface AnalyticsEvent {
  flipbookId: UUID;
  sessionId: string;
  eventType: AnalyticsEventType;
  pageNum?: number;
  metadata?: {
    duration_ms?: number;
    url?: string;
    referrer?: string;
  };
}

export interface FlipbookStats {
  flipbookId: UUID;
  statDate: string;
  totalViews: number;
  uniqueViews: number;
  avgTimeSec: number;
}

export interface PageStats {
  flipbookId: UUID;
  pageNum: number;
  statDate: string;
  views: number;
  avgTimeSec: number;
}

export interface AnalyticsSummary {
  totalViews: number;
  uniqueViews: number;
  avgTimeSeconds: number;
  viewsByDate: Array<{
    date: string;
    views: number;
    uniqueViews: number;
  }>;
  topPages: Array<{
    pageNum: number;
    views: number;
    avgTimeSec: number;
  }>;
}
```

### 4.4 Auth Types

```typescript
// src/types/auth.ts

import type { User as FirebaseUser } from 'firebase/auth';
import type { AuthUser } from './api';

export interface AuthState {
  firebaseUser: FirebaseUser | null;
  dbUser: AuthUser | null;
  isLoading: boolean;
  isAuthenticated: boolean;
}

export interface AuthActions {
  signInWithEmail: (email: string, password: string) => Promise<void>;
  signInWithGoogle: () => Promise<void>;
  signUp: (email: string, password: string, displayName?: string) => Promise<void>;
  signOut: () => Promise<void>;
  getIdToken: (forceRefresh?: boolean) => Promise<string | null>;
}
```

---

## 5. State Management Strategy

**Important:** This application uses **only React's built-in hooks** (`useState`, `useEffect`, `useContext`, `useReducer`) for state management. No external state management libraries (React Query, Zustand, Redux, etc.) are used.

### 5.1 State Categories

| State Type | Tool | Example |
|------------|------|---------|
| Server state | useState + useEffect | Flipbooks, publishers, analytics |
| Auth state | useContext + useState | Current user, token |
| UI state | useState | Active publisher, sidebar collapsed |
| Form state | React Hook Form | Upload form, settings forms |
| URL state | React Router | Current route, query params |

### 5.2 Auth Context (useState + useContext)

```typescript
// src/context/AuthContext.tsx

import { createContext, useContext, useState, useEffect, useCallback, ReactNode } from 'react';
import { onAuthStateChanged, User as FirebaseUser } from 'firebase/auth';
import { auth } from '@/config/firebase';
import type { AuthUser } from '@/types/api';
import { authApi } from '@/api/auth.api';

interface AuthContextValue {
  firebaseUser: FirebaseUser | null;
  dbUser: AuthUser | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  signInWithGoogle: () => Promise<void>;
  signUp: (email: string, password: string, displayName?: string) => Promise<void>;
  signOut: () => Promise<void>;
  getIdToken: (forceRefresh?: boolean) => Promise<string | null>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [dbUser, setDbUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const isAuthenticated = firebaseUser !== null && dbUser !== null;

  // Listen to Firebase auth state changes
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);

      if (user) {
        try {
          const token = await user.getIdToken();
          const userData = await authApi.me(token);
          setDbUser(userData);
        } catch (error) {
          console.error('Failed to fetch user data:', error);
          setDbUser(null);
        }
      } else {
        setDbUser(null);
      }

      setIsLoading(false);
    });

    return unsubscribe;
  }, []);

  const getIdToken = useCallback(async (forceRefresh = false) => {
    if (!firebaseUser) return null;
    return firebaseUser.getIdToken(forceRefresh);
  }, [firebaseUser]);

  // Auth methods implemented here...
  const signInWithEmail = async (email: string, password: string) => {
    // Implementation
  };

  const signInWithGoogle = async () => {
    // Implementation
  };

  const signUp = async (email: string, password: string, displayName?: string) => {
    // Implementation
  };

  const signOut = async () => {
    // Implementation
  };

  return (
    <AuthContext.Provider value={{
      firebaseUser,
      dbUser,
      isLoading,
      isAuthenticated,
      signInWithEmail,
      signInWithGoogle,
      signUp,
      signOut,
      getIdToken,
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
```

### 5.3 Publisher Context (useState + useContext + localStorage)

```typescript
// src/context/PublisherContext.tsx

import { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import type { UUID, PublisherRole } from '@/types/entities';

interface ActivePublisher {
  id: UUID;
  name: string;
  slug: string;
  role: PublisherRole;
}

interface PublisherContextValue {
  activePublisher: ActivePublisher | null;
  setActivePublisher: (publisher: ActivePublisher | null) => void;
}

const PublisherContext = createContext<PublisherContextValue | null>(null);

const STORAGE_KEY = 'flipbook-publisher';

export function PublisherProvider({ children }: { children: ReactNode }) {
  const [activePublisher, setActivePublisherState] = useState<ActivePublisher | null>(() => {
    // Initialize from localStorage
    const stored = localStorage.getItem(STORAGE_KEY);
    return stored ? JSON.parse(stored) : null;
  });

  // Persist to localStorage when changed
  const setActivePublisher = (publisher: ActivePublisher | null) => {
    setActivePublisherState(publisher);
    if (publisher) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(publisher));
    } else {
      localStorage.removeItem(STORAGE_KEY);
    }
  };

  return (
    <PublisherContext.Provider value={{ activePublisher, setActivePublisher }}>
      {children}
    </PublisherContext.Provider>
  );
}

export function useCurrentPublisher() {
  const context = useContext(PublisherContext);
  if (!context) {
    throw new Error('useCurrentPublisher must be used within a PublisherProvider');
  }
  return context;
}
```

### 5.4 Generic API Hook (useState + useEffect)

```typescript
// src/hooks/useApi.ts

import { useState, useEffect, useCallback } from 'react';

interface UseApiState<T> {
  data: T | null;
  isLoading: boolean;
  error: Error | null;
}

interface UseApiOptions {
  enabled?: boolean;
}

export function useApi<T>(
  fetcher: () => Promise<T>,
  deps: any[] = [],
  options: UseApiOptions = {}
): UseApiState<T> & { refetch: () => Promise<void> } {
  const { enabled = true } = options;
  const [state, setState] = useState<UseApiState<T>>({
    data: null,
    isLoading: enabled,
    error: null,
  });

  const fetchData = useCallback(async () => {
    if (!enabled) return;

    setState(prev => ({ ...prev, isLoading: true, error: null }));

    try {
      const data = await fetcher();
      setState({ data, isLoading: false, error: null });
    } catch (error) {
      setState({ data: null, isLoading: false, error: error as Error });
    }
  }, [fetcher, enabled]);

  useEffect(() => {
    fetchData();
  }, [...deps, enabled]);

  return { ...state, refetch: fetchData };
}

// Example usage:
// const { data: flipbooks, isLoading, error, refetch } = useApi(
//   () => flipbooksApi.list(publisherId),
//   [publisherId]
// );
```

### 5.5 Data Fetching Pattern

All components fetch data using `useState` + `useEffect`:

```typescript
// Example: FlipbooksPage.tsx

import { useState, useEffect } from 'react';
import { flipbooksApi } from '@/api/flipbooks.api';
import { useCurrentPublisher } from '@/context/PublisherContext';
import type { Flipbook } from '@/types/entities';

export function FlipbooksPage() {
  const { activePublisher } = useCurrentPublisher();
  const [flipbooks, setFlipbooks] = useState<Flipbook[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    if (!activePublisher) return;

    const fetchFlipbooks = async () => {
      setIsLoading(true);
      setError(null);

      try {
        const data = await flipbooksApi.list(activePublisher.id);
        setFlipbooks(data);
      } catch (err) {
        setError(err as Error);
      } finally {
        setIsLoading(false);
      }
    };

    fetchFlipbooks();
  }, [activePublisher?.id]);

  if (isLoading) return <Spinner />;
  if (error) return <ErrorDisplay error={error} />;

  return (
    <FlipbookGrid flipbooks={flipbooks} />
  );
}
```

---

## 6. Component Architecture

### 6.1 Component Design Principles

1. **Single Responsibility**: Each component handles one concern
2. **Composition over Inheritance**: Build complex UI by composing primitives
3. **Controlled Components**: Forms use controlled inputs via React Hook Form
4. **Error Boundaries**: Wrap feature sections to isolate failures
5. **Suspense-Ready**: Components support React Suspense for loading states

### 6.2 UI Primitives

All UI primitives follow a consistent API pattern:

```typescript
// src/components/ui/Button.tsx

import { forwardRef } from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/cn';
import { Spinner } from './Spinner';

const buttonVariants = cva(
  'inline-flex items-center justify-center rounded-md font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50',
  {
    variants: {
      variant: {
        primary: 'bg-blue-600 text-white hover:bg-blue-700 focus-visible:ring-blue-500',
        secondary: 'bg-gray-100 text-gray-900 hover:bg-gray-200 focus-visible:ring-gray-500',
        outline: 'border border-gray-300 bg-transparent hover:bg-gray-50 focus-visible:ring-gray-500',
        ghost: 'hover:bg-gray-100 focus-visible:ring-gray-500',
        destructive: 'bg-red-600 text-white hover:bg-red-700 focus-visible:ring-red-500',
      },
      size: {
        sm: 'h-8 px-3 text-sm',
        md: 'h-10 px-4 text-sm',
        lg: 'h-12 px-6 text-base',
        icon: 'h-10 w-10',
      },
    },
    defaultVariants: {
      variant: 'primary',
      size: 'md',
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  isLoading?: boolean;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, isLoading, children, disabled, ...props }, ref) => {
    return (
      <button
        ref={ref}
        className={cn(buttonVariants({ variant, size, className }))}
        disabled={disabled || isLoading}
        {...props}
      >
        {isLoading && <Spinner className="mr-2 h-4 w-4" />}
        {children}
      </button>
    );
  }
);
Button.displayName = 'Button';
```

### 6.3 Layout Components

```typescript
// src/components/layout/DashboardLayout.tsx

import { Outlet, Navigate } from 'react-router-dom';
import { useAuthStore, selectIsAuthenticated } from '@/stores/authStore';
import { usePublisherStore } from '@/stores/publisherStore';
import { Sidebar } from './Sidebar';
import { Header } from './Header';

export function DashboardLayout() {
  const isAuthenticated = useAuthStore(selectIsAuthenticated);
  const activePublisher = usePublisherStore((s) => s.activePublisher);

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  if (!activePublisher) {
    return <Navigate to="/select-publisher" replace />;
  }

  return (
    <div className="flex h-screen bg-gray-50">
      <Sidebar />
      <div className="flex flex-1 flex-col overflow-hidden">
        <Header />
        <main className="flex-1 overflow-y-auto p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
```

### 6.4 Feature Components

Feature components encapsulate domain logic and compose UI primitives:

```typescript
// src/components/flipbook/FlipbookCard.tsx

import { Link } from 'react-router-dom';
import { MoreVertical, Eye, Lock, Users } from 'lucide-react';
import type { Flipbook } from '@/types/entities';
import { Card } from '@/components/ui/Card';
import { Dropdown } from '@/components/ui/Dropdown';
import { Badge } from '@/components/ui/Badge';
import { ProcessingStatus } from './ProcessingStatus';
import { formatDate } from '@/lib/formatters';

interface FlipbookCardProps {
  flipbook: Flipbook;
  onEdit: (id: string) => void;
  onDelete: (id: string) => void;
}

const visibilityConfig = {
  public: { icon: Eye, label: 'Public', color: 'green' },
  viewers_only: { icon: Users, label: 'Viewers Only', color: 'blue' },
  private: { icon: Lock, label: 'Private', color: 'gray' },
} as const;

export function FlipbookCard({ flipbook, onEdit, onDelete }: FlipbookCardProps) {
  const visibility = visibilityConfig[flipbook.visibility];
  const VisibilityIcon = visibility.icon;

  return (
    <Card className="group relative overflow-hidden">
      {/* Thumbnail */}
      <Link to={`/dashboard/flipbooks/${flipbook.id}`}>
        <div className="aspect-[3/4] bg-gray-100">
          {flipbook.thumbnailUrl ? (
            <img
              src={flipbook.thumbnailUrl}
              alt={flipbook.title}
              className="h-full w-full object-cover"
              loading="lazy"
            />
          ) : (
            <div className="flex h-full items-center justify-center">
              <ProcessingStatus status={flipbook.status} />
            </div>
          )}
        </div>
      </Link>

      {/* Info */}
      <div className="p-4">
        <div className="flex items-start justify-between">
          <div className="min-w-0 flex-1">
            <h3 className="truncate font-medium text-gray-900">
              {flipbook.title}
            </h3>
            <p className="mt-1 text-sm text-gray-500">
              {formatDate(flipbook.createdAt)}
            </p>
          </div>

          <Dropdown
            trigger={
              <button className="p-1 text-gray-400 hover:text-gray-600">
                <MoreVertical className="h-5 w-5" />
              </button>
            }
            items={[
              { label: 'Edit', onClick: () => onEdit(flipbook.id) },
              { label: 'Delete', onClick: () => onDelete(flipbook.id), variant: 'destructive' },
            ]}
          />
        </div>

        <div className="mt-3 flex items-center gap-2">
          <Badge color={visibility.color}>
            <VisibilityIcon className="mr-1 h-3 w-3" />
            {visibility.label}
          </Badge>
          {flipbook.pageCount && (
            <span className="text-sm text-gray-500">
              {flipbook.pageCount} pages
            </span>
          )}
        </div>
      </div>
    </Card>
  );
}
```

---

## 7. API Integration Layer

### 7.1 HTTP Client

```typescript
// src/api/client.ts

import ky from 'ky';
import { useAuthStore } from '@/stores/authStore';
import { env } from '@/config/env';

export const apiClient = ky.create({
  prefixUrl: env.API_URL,
  timeout: 30000,
  hooks: {
    beforeRequest: [
      async (request) => {
        const { firebaseUser } = useAuthStore.getState();
        if (firebaseUser) {
          const token = await firebaseUser.getIdToken(true);
          request.headers.set('Authorization', `Bearer ${token}`);
        }
      },
    ],
    afterResponse: [
      async (_request, _options, response) => {
        if (!response.ok) {
          const body = await response.json().catch(() => ({}));
          const error = new Error(body.error || 'Request failed');
          (error as any).status = response.status;
          (error as any).body = body;
          throw error;
        }
        return response;
      },
    ],
  },
});

// Typed request helpers
export async function get<T>(url: string, searchParams?: Record<string, any>): Promise<T> {
  return apiClient.get(url, { searchParams }).json<T>();
}

export async function post<T>(url: string, json?: unknown): Promise<T> {
  return apiClient.post(url, { json }).json<T>();
}

export async function patch<T>(url: string, json?: unknown): Promise<T> {
  return apiClient.patch(url, { json }).json<T>();
}

export async function del<T>(url: string): Promise<T> {
  return apiClient.delete(url).json<T>();
}

// Multipart form upload
export async function upload<T>(url: string, formData: FormData): Promise<T> {
  return apiClient.post(url, { body: formData }).json<T>();
}
```

### 7.2 API Modules

```typescript
// src/api/flipbooks.api.ts

import { get, post, patch, del, upload } from './client';
import type {
  Flipbook,
  FlipbookWithPages,
  PaginatedResponse,
  FlipbookListParams,
  UploadFlipbookRequest,
  UpdateFlipbookRequest,
  FlipbookAccess,
  GrantAccessRequest,
} from '@/types';

const BASE_PATH = 'api/publishers';

export const flipbooksApi = {
  list: (publisherId: string, params?: FlipbookListParams) =>
    get<PaginatedResponse<Flipbook>>(
      `${BASE_PATH}/${publisherId}/flipbooks`,
      params
    ),

  get: (flipbookId: string, token?: string) =>
    get<FlipbookWithPages>(
      `api/flipbooks/${flipbookId}`,
      token ? { t: token } : undefined
    ),

  upload: (publisherId: string, data: UploadFlipbookRequest) => {
    const formData = new FormData();
    formData.append('title', data.title);
    formData.append('visibility', data.visibility);
    formData.append('file', data.file);
    if (data.description) formData.append('description', data.description);

    return upload<{ flipbookId: string; status: 'pending' }>(
      `${BASE_PATH}/${publisherId}/flipbooks`,
      formData
    );
  },

  update: (flipbookId: string, data: UpdateFlipbookRequest) =>
    patch<Flipbook>(`api/flipbooks/${flipbookId}`, data),

  delete: (flipbookId: string) =>
    del<void>(`api/flipbooks/${flipbookId}`),

  // Access control
  getAccess: (flipbookId: string) =>
    get<FlipbookAccess[]>(`api/flipbooks/${flipbookId}/access`),

  grantAccess: (publisherId: string, flipbookId: string, data: GrantAccessRequest) =>
    post<void>(`${BASE_PATH}/${publisherId}/flipbooks/${flipbookId}/access`, data),

  revokeAccess: (publisherId: string, flipbookId: string, groupId: string) =>
    del<void>(`${BASE_PATH}/${publisherId}/flipbooks/${flipbookId}/access/${groupId}`),
};
```

### 7.3 Data Fetching Hooks (useState + useEffect)

```typescript
// src/hooks/useFlipbooks.ts

import { useState, useEffect, useCallback } from 'react';
import { flipbooksApi } from '@/api/flipbooks.api';
import type { Flipbook, FlipbookWithPages, FlipbookListParams } from '@/types';

export function useFlipbooks(publisherId: string, params?: FlipbookListParams) {
  const [data, setData] = useState<Flipbook[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  const fetchData = useCallback(async () => {
    if (!publisherId) return;
    setIsLoading(true);
    setError(null);

    try {
      const response = await flipbooksApi.list(publisherId, params);
      setData(response.data);
    } catch (err) {
      setError(err as Error);
    } finally {
      setIsLoading(false);
    }
  }, [publisherId, params]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  return { data, isLoading, error, refetch: fetchData };
}

export function useFlipbook(flipbookId: string, token?: string) {
  const [data, setData] = useState<FlipbookWithPages | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    if (!flipbookId) return;

    const fetchData = async () => {
      setIsLoading(true);
      setError(null);

      try {
        const response = await flipbooksApi.get(flipbookId, token);
        setData(response);
      } catch (err) {
        setError(err as Error);
      } finally {
        setIsLoading(false);
      }
    };

    fetchData();
  }, [flipbookId, token]);

  return { data, isLoading, error };
}

// Polling hook for processing status
export function useFlipbookStatus(flipbookId: string, enabled: boolean) {
  const [data, setData] = useState<FlipbookWithPages | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (!enabled || !flipbookId) return;

    let intervalId: NodeJS.Timeout | null = null;

    const fetchStatus = async () => {
      try {
        const response = await flipbooksApi.get(flipbookId);
        setData(response);
        setIsLoading(false);

        // Stop polling when ready or error
        if (response.status === 'ready' || response.status === 'error') {
          if (intervalId) clearInterval(intervalId);
        }
      } catch (err) {
        setIsLoading(false);
        if (intervalId) clearInterval(intervalId);
      }
    };

    fetchStatus();
    intervalId = setInterval(fetchStatus, 2000); // Poll every 2 seconds

    return () => {
      if (intervalId) clearInterval(intervalId);
    };
  }, [flipbookId, enabled]);

  return { data, isLoading };
}
```

---

## 8. Authentication Flow

### 8.1 Firebase Initialization

```typescript
// src/config/firebase.ts

import { initializeApp } from 'firebase/app';
import { getAuth, connectAuthEmulator } from 'firebase/auth';
import { env } from './env';

const firebaseConfig = {
  apiKey: env.FIREBASE_API_KEY,
  authDomain: env.FIREBASE_AUTH_DOMAIN,
  projectId: env.FIREBASE_PROJECT_ID,
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);

if (env.DEV && env.FIREBASE_EMULATOR_HOST) {
  connectAuthEmulator(auth, env.FIREBASE_EMULATOR_HOST);
}
```

### 8.2 Auth Provider

```typescript
// src/context/AuthProvider.tsx

import { useEffect, type ReactNode } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { auth } from '@/config/firebase';
import { useAuthStore } from '@/stores/authStore';
import { authApi } from '@/api/auth.api';
import { Spinner } from '@/components/ui/Spinner';

interface AuthProviderProps {
  children: ReactNode;
}

export function AuthProvider({ children }: AuthProviderProps) {
  const { isInitialized, setFirebaseUser, setDbUser, setInitialized, reset } =
    useAuthStore();

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (firebaseUser) {
        setFirebaseUser(firebaseUser);
        try {
          const dbUser = await authApi.getMe();
          setDbUser(dbUser);
        } catch (error) {
          // User exists in Firebase but not in DB — trigger registration
          if ((error as any).status === 401) {
            await authApi.register({ email: firebaseUser.email! });
            const dbUser = await authApi.getMe();
            setDbUser(dbUser);
          }
        }
      } else {
        reset();
      }
      setInitialized();
    });

    return () => unsubscribe();
  }, [setFirebaseUser, setDbUser, setInitialized, reset]);

  if (!isInitialized) {
    return (
      <div className="flex h-screen items-center justify-center">
        <Spinner className="h-8 w-8" />
      </div>
    );
  }

  return <>{children}</>;
}
```

### 8.3 Auth Hook

```typescript
// src/hooks/useAuth.ts

import { useCallback } from 'react';
import {
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signInWithPopup,
  GoogleAuthProvider,
  signOut as firebaseSignOut,
  updateProfile,
} from 'firebase/auth';
import { auth } from '@/config/firebase';
import { useAuthStore, selectIsAuthenticated } from '@/stores/authStore';
import { authApi } from '@/api/auth.api';

export function useAuth() {
  const { firebaseUser, dbUser, isLoading } = useAuthStore();
  const isAuthenticated = useAuthStore(selectIsAuthenticated);

  const signInWithEmail = useCallback(async (email: string, password: string) => {
    await signInWithEmailAndPassword(auth, email, password);
  }, []);

  const signUp = useCallback(async (
    email: string,
    password: string,
    displayName?: string
  ) => {
    const { user } = await createUserWithEmailAndPassword(auth, email, password);
    if (displayName) {
      await updateProfile(user, { displayName });
    }
    await authApi.register({ email, displayName });
  }, []);

  const signInWithGoogle = useCallback(async () => {
    const provider = new GoogleAuthProvider();
    await signInWithPopup(auth, provider);
  }, []);

  const signOut = useCallback(async () => {
    await firebaseSignOut(auth);
  }, []);

  const getIdToken = useCallback(async (forceRefresh = false) => {
    return firebaseUser?.getIdToken(forceRefresh) ?? null;
  }, [firebaseUser]);

  return {
    user: dbUser,
    firebaseUser,
    isLoading,
    isAuthenticated,
    signInWithEmail,
    signUp,
    signInWithGoogle,
    signOut,
    getIdToken,
  };
}
```

### 8.4 Protected Route Component

```typescript
// src/components/auth/ProtectedRoute.tsx

import { Navigate, useLocation } from 'react-router-dom';
import { useAuthStore, selectIsAuthenticated } from '@/stores/authStore';
import { Spinner } from '@/components/ui/Spinner';

interface ProtectedRouteProps {
  children: React.ReactNode;
}

export function ProtectedRoute({ children }: ProtectedRouteProps) {
  const isAuthenticated = useAuthStore(selectIsAuthenticated);
  const isLoading = useAuthStore((s) => s.isLoading);
  const location = useLocation();

  if (isLoading) {
    return (
      <div className="flex h-screen items-center justify-center">
        <Spinner className="h-8 w-8" />
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  return <>{children}</>;
}
```

---

## 9. Routing & Navigation

### 9.1 Route Configuration

```typescript
// src/config/routes.ts

export const ROUTES = {
  // Public
  HOME: '/',
  LOGIN: '/login',
  REGISTER: '/register',
  PUBLISHER_PROFILE: '/p/:slug',
  VIEWER: '/view/:flipbookId',

  // Dashboard
  DASHBOARD: '/dashboard',
  UPLOAD: '/dashboard/upload',
  FLIPBOOKS: '/dashboard/flipbooks',
  FLIPBOOK_DETAIL: '/dashboard/flipbooks/:id',
  TEAM: '/dashboard/team',
  VIEWERS: '/dashboard/viewers',
  ANALYTICS: '/dashboard/analytics',
  ANALYTICS_DETAIL: '/dashboard/analytics/:flipbookId',
  BILLING: '/dashboard/billing',
  SUBSCRIPTION: '/dashboard/subscription',

  // Utility
  SELECT_PUBLISHER: '/select-publisher',
} as const;

// Type-safe path builders
export const paths = {
  publisherProfile: (slug: string) => `/p/${slug}`,
  viewer: (flipbookId: string, token?: string) =>
    token ? `/view/${flipbookId}?t=${token}` : `/view/${flipbookId}`,
  flipbookDetail: (id: string) => `/dashboard/flipbooks/${id}`,
  analyticsDetail: (flipbookId: string) => `/dashboard/analytics/${flipbookId}`,
};
```

### 9.2 Router Setup

```typescript
// src/App.tsx

import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { AuthProvider } from '@/context/AuthContext';
import { PublisherProvider } from '@/context/PublisherContext';
import { ROUTES } from '@/config/routes';

// Layouts
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { PublicLayout } from '@/components/layout/PublicLayout';

// Public pages
import { LandingPage } from '@/pages/public/LandingPage';
import { LoginPage } from '@/pages/public/LoginPage';
import { RegisterPage } from '@/pages/public/RegisterPage';
import { PublisherProfilePage } from '@/pages/public/PublisherProfilePage';
import { ViewerPage } from '@/pages/public/ViewerPage';

// Dashboard pages
import { DashboardPage } from '@/pages/dashboard/DashboardPage';
import { UploadPage } from '@/pages/dashboard/UploadPage';
import { FlipbooksPage } from '@/pages/dashboard/FlipbooksPage';
import { FlipbookDetailPage } from '@/pages/dashboard/FlipbookDetailPage';
import { TeamPage } from '@/pages/dashboard/TeamPage';
import { ViewersPage } from '@/pages/dashboard/ViewersPage';
import { AnalyticsPage } from '@/pages/dashboard/AnalyticsPage';
import { AnalyticsDetailPage } from '@/pages/dashboard/AnalyticsDetailPage';
import { BillingPage } from '@/pages/dashboard/BillingPage';
import { SubscriptionPage } from '@/pages/dashboard/SubscriptionPage';

import { NotFoundPage } from '@/pages/NotFoundPage';

export function App() {
  return (
    <AuthProvider>
      <PublisherProvider>
        <BrowserRouter>
          <Routes>
            {/* Public routes */}
            <Route element={<PublicLayout />}>
              <Route path={ROUTES.HOME} element={<LandingPage />} />
              <Route path={ROUTES.LOGIN} element={<LoginPage />} />
              <Route path={ROUTES.REGISTER} element={<RegisterPage />} />
              <Route path={ROUTES.PUBLISHER_PROFILE} element={<PublisherProfilePage />} />
              <Route path={ROUTES.VIEWER} element={<ViewerPage />} />
            </Route>

            {/* Dashboard routes */}
            <Route path="/dashboard" element={<DashboardLayout />}>
              <Route index element={<DashboardPage />} />
              <Route path="upload" element={<UploadPage />} />
              <Route path="flipbooks" element={<FlipbooksPage />} />
              <Route path="flipbooks/:id" element={<FlipbookDetailPage />} />
              <Route path="team" element={<TeamPage />} />
              <Route path="viewers" element={<ViewersPage />} />
              <Route path="analytics" element={<AnalyticsPage />} />
              <Route path="analytics/:flipbookId" element={<AnalyticsDetailPage />} />
              <Route path="billing" element={<BillingPage />} />
              <Route path="subscription" element={<SubscriptionPage />} />
            </Route>

            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </BrowserRouter>
        <Toaster position="top-right" />
      </PublisherProvider>
    </AuthProvider>
  );
}
```

---

## 10. Flipbook Viewer Implementation

### 10.1 Viewer Component

```typescript
// src/components/flipbook/FlipbookViewer.tsx

import { useEffect, useRef, useCallback } from 'react';
import { PageFlip } from 'page-flip';
import { ChevronLeft, ChevronRight, Maximize2, Minimize2 } from 'lucide-react';
import { Analytics } from '@/lib/analytics';
import { Button } from '@/components/ui/Button';
import { cn } from '@/lib/cn';

interface FlipbookViewerProps {
  flipbookId: string;
  pageUrls: string[];
  className?: string;
}

interface PageFlipInstance {
  loadFromHTML: (elements: NodeListOf<Element> | HTMLElement[]) => void;
  on: (event: string, callback: (e: any) => void) => void;
  flip: (pageNum: number) => void;
  flipNext: () => void;
  flipPrev: () => void;
  getCurrentPageIndex: () => number;
  getPageCount: () => number;
  destroy: () => void;
}

export function FlipbookViewer({ flipbookId, pageUrls, className }: FlipbookViewerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const flipRef = useRef<PageFlipInstance | null>(null);
  const pagesRef = useRef<HTMLDivElement>(null);

  const handlePrev = useCallback(() => flipRef.current?.flipPrev(), []);
  const handleNext = useCallback(() => flipRef.current?.flipNext(), []);

  useEffect(() => {
    if (!containerRef.current || !pagesRef.current || pageUrls.length === 0) return;

    // Initialize PageFlip
    const pageFlip = new PageFlip(containerRef.current, {
      width: 550,
      height: 733,
      size: 'stretch',
      minWidth: 315,
      maxWidth: 1000,
      minHeight: 420,
      maxHeight: 1350,
      showCover: true,
      mobileScrollSupport: false,
      usePortrait: true,
      maxShadowOpacity: 0.5,
      flippingTime: 800,
    }) as PageFlipInstance;

    // Load pages
    const pageElements = pagesRef.current.querySelectorAll('.flip-page');
    pageFlip.loadFromHTML(pageElements);

    flipRef.current = pageFlip;

    // Analytics: view start
    Analytics.viewStart(flipbookId);
    Analytics.pageEnter(flipbookId, 1);

    // Track page flips
    pageFlip.on('flip', (e: { data: number }) => {
      Analytics.pageEnter(flipbookId, e.data + 1);
    });

    // Cleanup
    return () => {
      Analytics.viewEnd(flipbookId);
      pageFlip.destroy();
      flipRef.current = null;
    };
  }, [flipbookId, pageUrls]);

  // Handle beforeunload for analytics
  useEffect(() => {
    const handleBeforeUnload = () => Analytics.viewEnd(flipbookId);
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        Analytics.viewEnd(flipbookId);
      }
    };

    window.addEventListener('beforeunload', handleBeforeUnload);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [flipbookId]);

  return (
    <div className={cn('relative flex flex-col items-center', className)}>
      {/* Flipbook container */}
      <div
        ref={containerRef}
        className="relative bg-gray-900 shadow-2xl"
      />

      {/* Hidden page elements for PageFlip */}
      <div ref={pagesRef} className="hidden">
        {pageUrls.map((url, index) => (
          <div key={index} className="flip-page bg-white">
            <img
              src={url}
              alt={`Page ${index + 1}`}
              className="h-full w-full object-contain"
              loading={index < 4 ? 'eager' : 'lazy'}
              draggable={false}
            />
          </div>
        ))}
      </div>

      {/* Navigation controls */}
      <div className="mt-6 flex items-center gap-4">
        <Button
          variant="outline"
          size="icon"
          onClick={handlePrev}
          aria-label="Previous page"
        >
          <ChevronLeft className="h-5 w-5" />
        </Button>

        <span className="min-w-[80px] text-center text-sm text-gray-600">
          Page {/* Current page display handled via state */}
        </span>

        <Button
          variant="outline"
          size="icon"
          onClick={handleNext}
          aria-label="Next page"
        >
          <ChevronRight className="h-5 w-5" />
        </Button>
      </div>
    </div>
  );
}
```

### 10.2 Viewer Page

```typescript
// src/pages/public/ViewerPage.tsx

import { useParams, useSearchParams } from 'react-router-dom';
import { useFlipbook } from '@/hooks/queries/useFlipbooks';
import { FlipbookViewer } from '@/components/flipbook/FlipbookViewer';
import { Spinner } from '@/components/ui/Spinner';

export function ViewerPage() {
  const { flipbookId } = useParams<{ flipbookId: string }>();
  const [searchParams] = useSearchParams();
  const token = searchParams.get('t') ?? undefined;

  const { data: flipbook, isLoading, error } = useFlipbook(flipbookId!, token);

  if (isLoading) {
    return (
      <div className="flex h-screen items-center justify-center bg-gray-900">
        <Spinner className="h-12 w-12 text-white" />
      </div>
    );
  }

  if (error || !flipbook) {
    return (
      <div className="flex h-screen flex-col items-center justify-center bg-gray-900 text-white">
        <h1 className="text-2xl font-bold">Flipbook Not Found</h1>
        <p className="mt-2 text-gray-400">
          This flipbook may be private or no longer available.
        </p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-900 py-8">
      <div className="mx-auto max-w-6xl px-4">
        <h1 className="mb-8 text-center text-2xl font-bold text-white">
          {flipbook.title}
        </h1>
        <FlipbookViewer
          flipbookId={flipbook.id}
          pageUrls={flipbook.pageUrls}
        />
      </div>
    </div>
  );
}
```

---

## 11. Analytics Client

```typescript
// src/lib/analytics.ts

import type { AnalyticsEvent, AnalyticsEventType } from '@/types/analytics';
import { env } from '@/config/env';

const SESSION_ID = crypto.randomUUID();

let currentPage: number | null = null;
let pageEnterTime: number | null = null;

function sendEvent(event: AnalyticsEvent): void {
  const payload = JSON.stringify(event);

  // Use sendBeacon for reliability on page unload
  if (navigator.sendBeacon) {
    navigator.sendBeacon(`${env.API_URL}/api/analytics/event`, payload);
  } else {
    // Fallback to fetch with keepalive
    fetch(`${env.API_URL}/api/analytics/event`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: payload,
      keepalive: true,
    }).catch(() => {
      // Silently fail — analytics should never block UX
    });
  }
}

function createEvent(
  flipbookId: string,
  eventType: AnalyticsEventType,
  pageNum?: number,
  metadata?: AnalyticsEvent['metadata']
): AnalyticsEvent {
  return {
    flipbookId,
    sessionId: SESSION_ID,
    eventType,
    pageNum,
    metadata,
  };
}

export const Analytics = {
  viewStart(flipbookId: string): void {
    sendEvent(createEvent(flipbookId, 'view_start', undefined, {
      referrer: document.referrer || undefined,
    }));
  },

  viewEnd(flipbookId: string): void {
    // Exit current page first
    if (currentPage !== null) {
      this.pageExit(flipbookId, currentPage);
    }
    sendEvent(createEvent(flipbookId, 'view_end'));
  },

  pageEnter(flipbookId: string, pageNum: number): void {
    // Exit previous page if tracking
    if (currentPage !== null && currentPage !== pageNum) {
      this.pageExit(flipbookId, currentPage);
    }

    currentPage = pageNum;
    pageEnterTime = Date.now();
    sendEvent(createEvent(flipbookId, 'page_enter', pageNum));
  },

  pageExit(flipbookId: string, pageNum: number): void {
    const durationMs = pageEnterTime ? Date.now() - pageEnterTime : 0;
    sendEvent(createEvent(flipbookId, 'page_exit', pageNum, {
      duration_ms: durationMs,
    }));

    if (currentPage === pageNum) {
      currentPage = null;
      pageEnterTime = null;
    }
  },

  linkClick(flipbookId: string, pageNum: number, url: string): void {
    sendEvent(createEvent(flipbookId, 'link_click', pageNum, { url }));
  },
};
```

---

## 12. Error Handling & Boundary Strategy

### 12.1 Error Boundary Component

```typescript
// src/components/ErrorBoundary.tsx

import { Component, type ReactNode } from 'react';
import { Button } from '@/components/ui/Button';

interface Props {
  children: ReactNode;
  fallback?: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo): void {
    console.error('ErrorBoundary caught:', error, errorInfo);
    // TODO: Send to error tracking service (e.g., Sentry)
  }

  handleRetry = (): void => {
    this.setState({ hasError: false, error: null });
  };

  render(): ReactNode {
    if (this.state.hasError) {
      if (this.props.fallback) {
        return this.props.fallback;
      }

      return (
        <div className="flex min-h-[400px] flex-col items-center justify-center p-8">
          <h2 className="text-xl font-semibold text-gray-900">
            Something went wrong
          </h2>
          <p className="mt-2 text-gray-600">
            We encountered an unexpected error. Please try again.
          </p>
          <Button onClick={this.handleRetry} className="mt-4">
            Try Again
          </Button>
        </div>
      );
    }

    return this.props.children;
  }
}
```

### 12.2 API Error Handling

```typescript
// src/lib/errors.ts

export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
    public code?: string,
    public details?: Record<string, string[]>
  ) {
    super(message);
    this.name = 'ApiError';
  }

  get isUnauthorized(): boolean {
    return this.status === 401;
  }

  get isForbidden(): boolean {
    return this.status === 403;
  }

  get isNotFound(): boolean {
    return this.status === 404;
  }

  get isQuotaExceeded(): boolean {
    return this.status === 402;
  }

  get isValidationError(): boolean {
    return this.status === 422;
  }
}

export function parseApiError(error: unknown): ApiError {
  if (error instanceof ApiError) return error;

  if (error instanceof Error && 'status' in error) {
    const body = (error as any).body ?? {};
    return new ApiError(
      body.error ?? error.message,
      (error as any).status,
      body.code,
      body.details
    );
  }

  return new ApiError('An unexpected error occurred', 500);
}
```

### 12.3 Toast Notifications (react-hot-toast)

Using the `react-hot-toast` library for toast notifications:

```typescript
// src/App.tsx - Add Toaster to root

import { Toaster } from 'react-hot-toast';

export function App() {
  return (
    <>
      {/* ... other providers and routes */}
      <Toaster
        position="top-right"
        toastOptions={{
          duration: 5000,
          style: {
            background: '#363636',
            color: '#fff',
          },
          success: {
            duration: 3000,
            iconTheme: { primary: '#10B981', secondary: '#fff' },
          },
          error: {
            duration: 5000,
            iconTheme: { primary: '#EF4444', secondary: '#fff' },
          },
        }}
      />
    </>
  );
}
```

```typescript
// Usage in components

import toast from 'react-hot-toast';

// Success notification
toast.success('Flipbook uploaded successfully!');

// Error notification
toast.error('Failed to upload flipbook');

// Loading toast with promise
toast.promise(
  uploadFlipbook(data),
  {
    loading: 'Uploading...',
    success: 'Flipbook uploaded!',
    error: 'Upload failed',
  }
);

// Custom toast
toast('Custom message', {
  icon: '📚',
  duration: 4000,
});
```

---

## 13. Testing Strategy

### 13.1 Unit Tests (Vitest)

Test utilities, hooks, and pure functions.

```typescript
// src/lib/__tests__/formatters.test.ts

import { describe, it, expect } from 'vitest';
import { formatDate, formatBytes, formatDuration } from '../formatters';

describe('formatDate', () => {
  it('formats ISO date to readable string', () => {
    expect(formatDate('2026-05-10T14:30:00Z')).toBe('May 10, 2026');
  });
});

describe('formatBytes', () => {
  it('formats bytes to MB', () => {
    expect(formatBytes(1048576)).toBe('1.00 MB');
  });
});
```

### 13.2 Component Tests (Testing Library)

```typescript
// src/components/flipbook/__tests__/FlipbookCard.test.tsx

import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { BrowserRouter } from 'react-router-dom';
import { FlipbookCard } from '../FlipbookCard';

const mockFlipbook = {
  id: '123',
  title: 'Test Flipbook',
  visibility: 'public' as const,
  status: 'ready' as const,
  thumbnailUrl: 'https://example.com/thumb.webp',
  pageCount: 10,
  createdAt: '2026-05-10T00:00:00Z',
  // ... other fields
};

describe('FlipbookCard', () => {
  it('renders flipbook title and page count', () => {
    render(
      <BrowserRouter>
        <FlipbookCard
          flipbook={mockFlipbook}
          onEdit={vi.fn()}
          onDelete={vi.fn()}
        />
      </BrowserRouter>
    );

    expect(screen.getByText('Test Flipbook')).toBeInTheDocument();
    expect(screen.getByText('10 pages')).toBeInTheDocument();
  });

  it('calls onDelete when delete is clicked', async () => {
    const onDelete = vi.fn();
    const user = userEvent.setup();

    render(
      <BrowserRouter>
        <FlipbookCard
          flipbook={mockFlipbook}
          onEdit={vi.fn()}
          onDelete={onDelete}
        />
      </BrowserRouter>
    );

    // Open dropdown and click delete
    await user.click(screen.getByRole('button', { name: /more/i }));
    await user.click(screen.getByText('Delete'));

    expect(onDelete).toHaveBeenCalledWith('123');
  });
});
```

### 13.3 API Mocking (MSW)

```typescript
// src/mocks/handlers.ts

import { http, HttpResponse } from 'msw';

export const handlers = [
  http.get('/api/auth/me', () => {
    return HttpResponse.json({
      id: 'user-1',
      email: 'test@example.com',
      displayName: 'Test User',
      publishers: [],
    });
  }),

  http.get('/api/publishers/:publisherId/flipbooks', ({ params }) => {
    return HttpResponse.json({
      data: [
        {
          id: 'fb-1',
          publisherId: params.publisherId,
          title: 'Mock Flipbook',
          status: 'ready',
          visibility: 'public',
          pageCount: 5,
        },
      ],
      total: 1,
      page: 1,
      pageSize: 20,
      hasMore: false,
    });
  }),
];
```

### 13.4 E2E Tests (Playwright)

```typescript
// e2e/upload-flipbook.spec.ts

import { test, expect } from '@playwright/test';

test.describe('Flipbook Upload', () => {
  test.beforeEach(async ({ page }) => {
    // Login fixture
    await page.goto('/login');
    await page.fill('[name="email"]', 'test@example.com');
    await page.fill('[name="password"]', 'password123');
    await page.click('button[type="submit"]');
    await page.waitForURL('/dashboard');
  });

  test('uploads a PDF and shows processing status', async ({ page }) => {
    await page.goto('/dashboard/upload');

    // Fill form
    await page.fill('[name="title"]', 'E2E Test Flipbook');

    // Upload file
    const fileInput = page.locator('input[type="file"]');
    await fileInput.setInputFiles('e2e/fixtures/sample.pdf');

    // Submit
    await page.click('button[type="submit"]');

    // Verify redirect and processing status
    await expect(page).toHaveURL(/\/dashboard\/flipbooks\/[\w-]+/);
    await expect(page.getByText('Processing')).toBeVisible();

    // Wait for completion (with timeout)
    await expect(page.getByText('Ready')).toBeVisible({ timeout: 60000 });
  });
});
```

---

## 14. Build & Deployment

### 14.1 Vite Configuration

```typescript
// vite.config.ts

import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://localhost:4000',
        changeOrigin: true,
      },
    },
  },
  build: {
    outDir: 'dist',
    sourcemap: true,
    rollupOptions: {
      output: {
        manualChunks: {
          vendor: ['react', 'react-dom', 'react-router-dom'],
          firebase: ['firebase/app', 'firebase/auth'],
          flipbook: ['page-flip'],
          charts: ['recharts'],
        },
      },
    },
  },
});
```

### 14.2 TypeScript Configuration

```json
// tsconfig.json
{
  "compilerOptions": {
    "target": "ES2020",
    "useDefineForClassFields": true,
    "lib": ["ES2020", "DOM", "DOM.Iterable"],
    "module": "ESNext",
    "skipLibCheck": true,

    "moduleResolution": "bundler",
    "allowImportingTsExtensions": true,
    "resolveJsonModule": true,
    "isolatedModules": true,
    "noEmit": true,
    "jsx": "react-jsx",

    "strict": true,
    "noUnusedLocals": true,
    "noUnusedParameters": true,
    "noFallthroughCasesInSwitch": true,

    "baseUrl": ".",
    "paths": {
      "@/*": ["./src/*"]
    }
  },
  "include": ["src"],
  "references": [{ "path": "./tsconfig.node.json" }]
}
```

### 14.3 Environment Variables

```typescript
// src/config/env.ts

const getEnvVar = (key: string, required = true): string => {
  const value = import.meta.env[key];
  if (required && !value) {
    throw new Error(`Missing required environment variable: ${key}`);
  }
  return value ?? '';
};

export const env = {
  DEV: import.meta.env.DEV,
  PROD: import.meta.env.PROD,
  API_URL: getEnvVar('VITE_API_URL'),
  FIREBASE_API_KEY: getEnvVar('VITE_FIREBASE_API_KEY'),
  FIREBASE_AUTH_DOMAIN: getEnvVar('VITE_FIREBASE_AUTH_DOMAIN'),
  FIREBASE_PROJECT_ID: getEnvVar('VITE_FIREBASE_PROJECT_ID'),
  FIREBASE_EMULATOR_HOST: getEnvVar('VITE_FIREBASE_EMULATOR_HOST', false),
} as const;
```

---

## 15. Sequence Diagrams

### 15.1 User Authentication Flow

```
┌─────────┐          ┌─────────────┐          ┌─────────────┐          ┌──────────────┐
│  User   │          │   Client    │          │   Firebase  │          │  Express API │
└────┬────┘          └──────┬──────┘          └──────┬──────┘          └──────┬───────┘
     │                      │                        │                        │
     │  1. Enter credentials│                        │                        │
     │─────────────────────>│                        │                        │
     │                      │                        │                        │
     │                      │  2. signInWithEmail()  │                        │
     │                      │───────────────────────>│                        │
     │                      │                        │                        │
     │                      │  3. Firebase User +    │                        │
     │                      │     ID Token           │                        │
     │                      │<───────────────────────│                        │
     │                      │                        │                        │
     │                      │  4. GET /api/auth/me   │                        │
     │                      │     Authorization:     │                        │
     │                      │     Bearer {token}     │                        │
     │                      │────────────────────────────────────────────────>│
     │                      │                        │                        │
     │                      │                        │  5. Verify token with  │
     │                      │                        │     Firebase Admin     │
     │                      │                        │<───────────────────────│
     │                      │                        │                        │
     │                      │                        │  6. Token valid        │
     │                      │                        │─────────────────────── │
     │                      │                        │                        │
     │                      │  7. User data +        │                        │
     │                      │     publishers list    │                        │
     │                      │<───────────────────────────────────────────────-│
     │                      │                        │                        │
     │                      │  8. Store in Context   │                        │
     │                      │     (AuthContext)      │                        │
     │                      │───────┐                │                        │
     │                      │       │                │                        │
     │                      │<──────┘                │                        │
     │                      │                        │                        │
     │  9. Redirect to      │                        │                        │
     │     /dashboard       │                        │                        │
     │<─────────────────────│                        │                        │
     │                      │                        │                        │
```

### 15.2 PDF Upload & Processing Flow

```
┌─────────┐      ┌─────────────┐      ┌──────────────┐      ┌─────────────┐      ┌───────────┐
│  User   │      │   Client    │      │  Express API │      │    Redis    │      │  Worker   │
└────┬────┘      └──────┬──────┘      └──────┬───────┘      └──────┬──────┘      └─────┬─────┘
     │                  │                    │                     │                   │
     │ 1. Select PDF    │                    │                     │                   │
     │     + metadata   │                    │                     │                   │
     │─────────────────>│                    │                     │                   │
     │                  │                    │                     │                   │
     │                  │ 2. POST /flipbooks │                     │                   │
     │                  │    multipart/form  │                     │                   │
     │                  │───────────────────>│                     │                   │
     │                  │                    │                     │                   │
     │                  │                    │ 3. Validate quota   │                   │
     │                  │                    │    + file type      │                   │
     │                  │                    │───────┐             │                   │
     │                  │                    │       │             │                   │
     │                  │                    │<──────┘             │                   │
     │                  │                    │                     │                   │
     │                  │                    │ 4. INSERT Flipbook  │                   │
     │                  │                    │    status='pending' │                   │
     │                  │                    │───────┐             │                   │
     │                  │                    │       │             │                   │
     │                  │                    │<──────┘             │                   │
     │                  │                    │                     │                   │
     │                  │                    │ 5. Stream to Azure  │                   │
     │                  │                    │    Blob Storage     │                   │
     │                  │                    │───────┐             │                   │
     │                  │                    │       │             │                   │
     │                  │                    │<──────┘             │                   │
     │                  │                    │                     │                   │
     │                  │                    │ 6. Enqueue job      │                   │
     │                  │                    │────────────────────>│                   │
     │                  │                    │                     │                   │
     │                  │ 7. 202 Accepted    │                     │                   │
     │                  │    {flipbookId,    │                     │                   │
     │                  │     status:pending}│                     │                   │
     │                  │<───────────────────│                     │                   │
     │                  │                    │                     │                   │
     │ 8. Show spinner  │                    │                     │                   │
     │    + poll status │                    │                     │                   │
     │<─────────────────│                    │                     │                   │
     │                  │                    │                     │                   │
     │                  │                    │                     │ 9. Dequeue job   │
     │                  │                    │                     │<──────────────────│
     │                  │                    │                     │                   │
     │                  │                    │                     │ 10. UPDATE       │
     │                  │                    │                     │     status=      │
     │                  │                    │                     │     'processing' │
     │                  │                    │<────────────────────────────────────────│
     │                  │                    │                     │                   │
     │                  │                    │                     │ 11. Download PDF │
     │                  │                    │                     │     from Blob    │
     │                  │                    │                     │                   │
     │                  │                    │                     │ 12. Convert to   │
     │                  │                    │                     │     WebP pages   │
     │                  │                    │                     │                   │
     │                  │                    │                     │ 13. Upload pages │
     │                  │                    │                     │     to Blob      │
     │                  │                    │                     │                   │
     │                  │                    │                     │ 14. UPDATE       │
     │                  │                    │                     │     status='ready│
     │                  │                    │<────────────────────────────────────────│
     │                  │                    │                     │                   │
     │                  │ 15. Poll: GET      │                     │                   │
     │                  │     /flipbooks/:id │                     │                   │
     │                  │───────────────────>│                     │                   │
     │                  │                    │                     │                   │
     │                  │ 16. {status:'ready'│                     │                   │
     │                  │     pageUrls:[...]}│                     │                   │
     │                  │<───────────────────│                     │                   │
     │                  │                    │                     │                   │
     │ 17. Show viewer  │                    │                     │                   │
     │<─────────────────│                    │                     │                   │
```

### 15.3 Viewer Access Resolution

```
┌─────────┐      ┌─────────────┐      ┌──────────────┐      ┌───────────────┐
│  User   │      │   Client    │      │  Express API │      │  Azure Blob   │
└────┬────┘      └──────┬──────┘      └──────┬───────┘      └───────┬───────┘
     │                  │                    │                      │
     │ 1. Navigate to   │                    │                      │
     │    /view/:id     │                    │                      │
     │─────────────────>│                    │                      │
     │                  │                    │                      │
     │                  │ 2. GET /flipbooks/ │                      │
     │                  │    :id?t={token}   │                      │
     │                  │───────────────────>│                      │
     │                  │                    │                      │
     │                  │                    │ 3. Load flipbook     │
     │                  │                    │    metadata          │
     │                  │                    │────────┐             │
     │                  │                    │        │             │
     │                  │                    │<───────┘             │
     │                  │                    │                      │
     │                  │                    │ 4. Check visibility  │
     │                  │                    │                      │
     │                  │                    │ [IF public]          │
     │                  │                    │ ─────────────────────│
     │                  │                    │  Return CDN URLs     │
     │                  │                    │                      │
     │                  │                    │ [IF viewers_only]    │
     │                  │                    │ ─────────────────────│
     │                  │                    │  5. Check user in    │
     │                  │                    │     ViewerGroups     │
     │                  │                    │  6. If allowed →     │
     │                  │                    │     generate SAS     │
     │                  │                    │─────────────────────>│
     │                  │                    │                      │
     │                  │                    │  7. SAS token URLs   │
     │                  │                    │<─────────────────────│
     │                  │                    │                      │
     │                  │                    │ [IF private]         │
     │                  │                    │ ─────────────────────│
     │                  │                    │  8. Validate token   │
     │                  │                    │     param matches    │
     │                  │                    │     private_token    │
     │                  │                    │  9. Check viewer     │
     │                  │                    │     access           │
     │                  │                    │ 10. Generate SAS     │
     │                  │                    │─────────────────────>│
     │                  │                    │                      │
     │                  │                    │ 11. SAS token URLs   │
     │                  │                    │<─────────────────────│
     │                  │                    │                      │
     │                  │ 12. Flipbook data  │                      │
     │                  │     + page URLs    │                      │
     │                  │<───────────────────│                      │
     │                  │                    │                      │
     │ 13. Render       │                    │                      │
     │     flipbook     │                    │                      │
     │<─────────────────│                    │                      │
     │                  │                    │                      │
     │                  │ 14. Load images    │                      │
     │                  │     via SAS URLs   │                      │
     │                  │─────────────────────────────────────────> │
     │                  │                    │                      │
     │                  │ 15. Image data     │                      │
     │                  │<─────────────────────────────────────────-│
```

### 15.4 Analytics Event Capture

```
┌─────────┐      ┌─────────────┐      ┌──────────────┐      ┌───────────────┐
│  User   │      │   Client    │      │  Express API │      │   SQL Server  │
└────┬────┘      └──────┬──────┘      └──────┬───────┘      └───────┬───────┘
     │                  │                    │                      │
     │ 1. Open flipbook │                    │                      │
     │─────────────────>│                    │                      │
     │                  │                    │                      │
     │                  │ 2. Analytics.      │                      │
     │                  │    viewStart()     │                      │
     │                  │ ─ ─ ─ ─ ─ ─ ─ ─ ─ >│                      │
     │                  │   sendBeacon       │                      │
     │                  │                    │ 3. INSERT Events     │
     │                  │                    │    (view_start)      │
     │                  │                    │─────────────────────>│
     │                  │                    │                      │
     │                  │ 4. Analytics.      │                      │
     │                  │    pageEnter(1)    │                      │
     │                  │ ─ ─ ─ ─ ─ ─ ─ ─ ─ >│                      │
     │                  │                    │ 5. INSERT Events     │
     │                  │                    │    (page_enter)      │
     │                  │                    │─────────────────────>│
     │                  │                    │                      │
     │ 6. Flip to       │                    │                      │
     │    page 2        │                    │                      │
     │─────────────────>│                    │                      │
     │                  │                    │                      │
     │                  │ 7. Analytics.      │                      │
     │                  │    pageExit(1)     │                      │
     │                  │ ─ ─ ─ ─ ─ ─ ─ ─ ─ >│                      │
     │                  │   {duration_ms}    │ 8. INSERT Events     │
     │                  │                    │    (page_exit)       │
     │                  │                    │─────────────────────>│
     │                  │                    │                      │
     │                  │ 9. Analytics.      │                      │
     │                  │    pageEnter(2)    │                      │
     │                  │ ─ ─ ─ ─ ─ ─ ─ ─ ─ >│                      │
     │                  │                    │ 10. INSERT Events    │
     │                  │                    │     (page_enter)     │
     │                  │                    │─────────────────────>│
     │                  │                    │                      │
     │ 11. Close tab /  │                    │                      │
     │     navigate away│                    │                      │
     │─────────────────>│                    │                      │
     │                  │                    │                      │
     │                  │ 12. beforeunload   │                      │
     │                  │     Analytics.     │                      │
     │                  │     viewEnd()      │                      │
     │                  │ ─ ─ ─ ─ ─ ─ ─ ─ ─ >│                      │
     │                  │   sendBeacon       │ 13. INSERT Events    │
     │                  │                    │     (view_end)       │
     │                  │                    │─────────────────────>│
```

---

## 16. Implementation Phases

### Phase 1: Project Setup & Authentication

**Deliverables:**
- Vite project with TypeScript configuration
- Tailwind CSS setup
- Firebase client SDK integration
- AuthContext (useState + useContext)
- Login/Register pages
- Protected route wrapper
- API client with token injection
- react-hot-toast setup

**Acceptance Criteria:**
- User can sign up with email/password
- User can sign in with Google
- Token automatically refreshes
- Unauthenticated users redirected to login

---

### Phase 2: Publisher Dashboard Shell

**Deliverables:**
- Dashboard layout with sidebar navigation
- Publisher selector (for users with multiple publishers)
- PublisherContext (useState + useContext + localStorage persistence)
- Create publisher flow
- useApi hook for data fetching

**Acceptance Criteria:**
- User can create a new publisher
- User can switch between publishers
- Active publisher persists across sessions (localStorage)
- Dashboard shows placeholder content

---

### Phase 3: Flipbook Management

**Deliverables:**
- Flipbook list page with grid/list toggle
- Flipbook upload page with drag-and-drop
- Upload progress indicator
- Status polling during processing
- Flipbook detail page
- Edit flipbook metadata modal
- Delete confirmation modal

**Acceptance Criteria:**
- User can upload PDF (validates type/size)
- Processing status updates in real-time
- User can edit title, description, visibility
- User can soft-delete flipbooks

---

### Phase 4: Flipbook Viewer

**Deliverables:**
- FlipbookViewer component with page-flip
- Viewer page (public route)
- Private token URL support
- Keyboard navigation (arrow keys)
- Touch/swipe support
- Fullscreen mode

**Acceptance Criteria:**
- Public flipbooks viewable without auth
- Private flipbooks require valid token
- Page flip animations smooth
- Works on mobile devices

---

### Phase 5: Team & Viewer Access

**Deliverables:**
- Team management page
- Invite member modal
- Role selector component
- Viewer groups CRUD
- Group member management
- Flipbook access control panel

**Acceptance Criteria:**
- Owner can invite team members
- Admin can change roles (except owner)
- Publisher can create viewer groups
- Flipbooks can be assigned to groups
- viewers_only flipbooks enforce access

---

### Phase 6: Analytics Dashboard

**Deliverables:**
- Analytics client library
- Analytics overview page
- Views over time chart (Recharts)
- Per-page heatmap
- Date range picker
- Flipbook-specific analytics page

**Acceptance Criteria:**
- Events captured on view, page flip, exit
- sendBeacon works on page unload
- Charts render aggregated data
- Date filtering works

---

### Phase 7: Billing & Subscription Management

**Deliverables:**
- Plans comparison page
- Current plan banner
- Usage indicators (flipbooks, storage)
- Lemon Squeezy checkout integration
- Subscription management page (upgrade/downgrade via customer portal)

**Acceptance Criteria:**
- User sees current plan limits
- User can upgrade via Lemon Squeezy Checkout
- User can manage subscription (upgrade/downgrade) via customer portal
- Plan changes reflect after webhook processing
- Quota exceeded shows upgrade prompt

---

### Phase 8: Polish & Testing

**Deliverables:**
- Error boundaries on all routes
- Loading skeletons
- Toast notification system
- Unit tests for utilities
- Component tests for critical flows
- E2E tests for upload, view, auth

**Acceptance Criteria:**
- No unhandled errors crash the app
- Loading states feel responsive
- Test coverage > 70% for utilities
- E2E tests pass in CI

---

## Appendix A: Database Tables Referenced by Frontend

The frontend interacts with these tables via API responses:

| Table | Frontend Usage |
|-------|----------------|
| `Users` | Auth context, team member display |
| `Plans` | Plan comparison, quota display |
| `Publishers` | Publisher selector, profile pages |
| `Subscriptions` | Current plan status, billing page |
| `PublisherMembers` | Team management, role checks |
| `ViewerGroups` | Access control UI |
| `ViewerGroupMembers` | Group member lists |
| `Flipbooks` | Flipbook grid, detail pages, viewer |
| `FlipbookAccess` | Access control panel |
| `FlipbookStats` | Analytics charts |
| `PageStats` | Per-page analytics |

---

## Appendix B: Role-Based UI Visibility

**Publishing Team Roles** (owner, admin, editor, analyst):

| UI Element | owner | admin | editor | analyst |
|------------|-------|-------|--------|---------|
| Upload button | ✓ | ✓ | ✓ | — |
| Delete any flipbook | ✓ | ✓ | — | — |
| Delete own flipbook | ✓ | ✓ | ✓ | — |
| Team management | ✓ | ✓ | — | — |
| Viewer groups | ✓ | ✓ | — | — |
| Analytics | ✓ | ✓ | ✓ | ✓ |
| Billing | ✓ | — | — | — |
| Subscription management | ✓ | — | — | — |
| Transfer ownership | ✓ | — | — | — |

**Note:** Viewers (external users) are NOT part of the publishing team. They can only view flipbooks they have access to via ViewerGroups.

---

## Appendix C: Environment Configuration

```bash
# .env.development
VITE_API_URL=http://localhost:4000
VITE_FIREBASE_API_KEY=AIza...
VITE_FIREBASE_AUTH_DOMAIN=your-project.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=your-project
VITE_FIREBASE_EMULATOR_HOST=http://localhost:9099

# .env.production
VITE_API_URL=https://api.flipbook.example.com
VITE_FIREBASE_API_KEY=AIza...
VITE_FIREBASE_AUTH_DOMAIN=your-project.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=your-project
```

---

**Document Status:** Ready for Review
**Next Steps:** Upon approval, begin Phase 1 implementation
