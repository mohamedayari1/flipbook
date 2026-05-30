/**
 * Common type definitions
 */
export type UUID = string;

/**
 * Publishing team roles (NOT viewer - viewers are external users)
 */
export type PublisherRole = 'owner' | 'admin' | 'editor' | 'analyst';

export type FlipbookVisibility = 'public' | 'viewers_only' | 'private';
export type FlipbookStatus = 'pending' | 'processing' | 'ready' | 'error';
export type SubscriptionStatus = 'active' | 'past_due' | 'cancelled' | 'trialing' | 'incomplete';

/**
 * User entity
 */
export interface User {
  id: UUID;
  email: string;
  displayName: string | null;
  avatarUrl: string | null;
  emailVerified: boolean;
}

/**
 * User with publishers (auth response)
 */
export interface AuthUser extends User {
  publishers: PublisherSummary[];
}

/**
 * Publisher summary for user's publisher list
 */
export interface PublisherSummary {
  id: UUID;
  name: string;
  slug: string;
  role: PublisherRole;
  logoUrl: string | null;
}

/**
 * Plan entity
 */
export interface Plan {
  id: UUID;
  name: 'free' | 'starter' | 'pro' | 'enterprise';
  displayName: string;
  description: string | null;
  maxFlipbooks: number;
  maxStorageMb: number;
  maxPageCount: number;
  maxTeamMembers: number;
  priceMonthly: number;
  lemonsqueezyVariantId: string | null;
}

/**
 * Publisher entity
 */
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
  plan?: Plan;
  memberRole?: PublisherRole;
}

/**
 * Publisher member
 */
export interface PublisherMember {
  id: UUID;
  publisherId: UUID;
  userId: UUID;
  role: PublisherRole;
  invitedBy: UUID | null;
  joinedAt: string;
  user?: Pick<User, 'id' | 'email' | 'displayName' | 'avatarUrl'>;
}

/**
 * Flipbook entity
 */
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
}

/**
 * Flipbook with page URLs for viewing
 */
export interface FlipbookWithPages extends Flipbook {
  pageUrls: string[];
}

/**
 * Viewer group
 */
export interface ViewerGroup {
  id: UUID;
  publisherId: UUID;
  name: string;
  description: string | null;
  createdAt: string;
  memberCount?: number;
}

/**
 * Subscription entity
 */
export interface Subscription {
  id: UUID;
  publisherId: UUID;
  planId: UUID;
  lemonsqueezySubId: string | null;
  status: SubscriptionStatus;
  periodStart: string | null;
  periodEnd: string | null;
  cancelAtPeriodEnd: boolean;
  plan?: Plan;
}

/**
 * API error response
 */
export interface ApiErrorResponse {
  error: string;
  code?: string;
  details?: Record<string, string[]>;
}

/**
 * Paginated response
 */
export interface PaginatedResponse<T> {
  data: T[];
  total: number;
  page: number;
  limit: number;
  hasMore: boolean;
}
