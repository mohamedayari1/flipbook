import { api } from './client';
import type { Publisher, PublisherSummary } from '@/types';

export interface CreatePublisherRequest {
  name: string;
  slug: string;
}

export interface PublisherWithStats extends Publisher {
  flipbookCount: number;
  memberCount: number;
  planName: string;
  planDisplayName: string;
  maxFlipbooks: number;
  maxStorageMb: number;
}

export const publishersApi = {
  /**
   * List all publishers the current user belongs to
   */
  list: () => api.get<PublisherSummary[]>('/publishers'),

  /**
   * Create a new publisher
   */
  create: (data: CreatePublisherRequest) =>
    api.post<PublisherSummary>('/publishers', data),

  /**
   * Get publisher details by ID
   */
  get: (publisherId: string) =>
    api.get<PublisherWithStats>(`/publishers/${publisherId}`),

  /**
   * Update publisher details
   */
  update: (publisherId: string, data: Partial<{ name: string; bio: string; logoUrl: string }>) =>
    api.patch<Publisher>(`/publishers/${publisherId}`, data),

  /**
   * Get public publisher profile by slug
   */
  getBySlug: (slug: string) =>
    api.public.get<Publisher & { flipbooks: any[] }>(`/publishers/by-slug/${slug}`),
};
