import { api } from './client';

export interface DailyStat {
  date: string;
  views: number;
  uniqueViews: number;
}

export interface TopFlipbook {
  id: string;
  title: string;
  thumbnailUrl: string | null;
  views: number;
}

export interface PublisherAnalytics {
  period: number;
  totalViews: number;
  uniqueViews: number;
  flipbookCount: number;
  dailyStats: DailyStat[];
  topFlipbooks: TopFlipbook[];
}

export interface PageStat {
  pageNumber: number;
  views: number;
  avgTimeSeconds: number;
}

export interface FlipbookAnalytics {
  flipbook: {
    id: string;
    title: string;
    pageCount: number;
  };
  period: number;
  totalViews: number;
  uniqueViews: number;
  avgTimeSeconds: number;
  dailyStats: (DailyStat & { avgTimeSeconds: number })[];
  pageStats: PageStat[];
}

export const analyticsApi = {
  /**
   * Get publisher analytics overview
   */
  getPublisherAnalytics: (publisherId: string, period = 30) =>
    api.get<PublisherAnalytics>(`/publishers/${publisherId}/analytics`, { period }),

  /**
   * Get flipbook analytics
   */
  getFlipbookAnalytics: (flipbookId: string, period = 30) =>
    api.get<FlipbookAnalytics>(`/flipbooks/${flipbookId}/analytics`, { period }),

  /**
   * Record analytics event
   */
  recordEvent: (data: {
    flipbookId: string;
    sessionId: string;
    eventType: 'view_start' | 'view_end' | 'page_enter' | 'page_exit' | 'link_click';
    pageNum?: number;
    durationMs?: number;
    metadata?: Record<string, any>;
  }) => api.post<{ success: boolean }>('/analytics/event', data),
};
