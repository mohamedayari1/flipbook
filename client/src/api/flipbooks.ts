import { api } from './client';
import type { Flipbook, FlipbookWithPages, FlipbookVisibility, PaginatedResponse } from '@/types';

export interface UploadFlipbookRequest {
  title: string;
  description?: string;
  visibility: FlipbookVisibility;
  file: File;
}

export interface FlipbookListParams {
  status?: string;
  visibility?: string;
  page?: number;
  limit?: number;
}

export const flipbooksApi = {
  /**
   * Upload a new flipbook
   */
  upload: async (publisherId: string, data: UploadFlipbookRequest): Promise<Flipbook> => {
    const formData = new FormData();
    formData.append('title', data.title);
    formData.append('visibility', data.visibility);
    formData.append('file', data.file);
    if (data.description) {
      formData.append('description', data.description);
    }

    return api.upload<Flipbook>(`/publishers/${publisherId}/flipbooks`, formData);
  },

  /**
   * List flipbooks for a publisher
   */
  list: (publisherId: string, params?: FlipbookListParams) =>
    api.get<PaginatedResponse<Flipbook>>(`/publishers/${publisherId}/flipbooks`, params),

  /**
   * Get flipbook with pages (public endpoint)
   */
  get: (flipbookId: string, token?: string) =>
    api.public.get<FlipbookWithPages>(`/flipbooks/${flipbookId}`, token ? { t: token } : undefined),

  /**
   * Update flipbook
   */
  update: (flipbookId: string, data: Partial<{ title: string; description: string; visibility: FlipbookVisibility }>) =>
    api.patch<Flipbook>(`/flipbooks/${flipbookId}`, data),

  /**
   * Delete flipbook
   */
  delete: (flipbookId: string) =>
    api.delete<void>(`/flipbooks/${flipbookId}`),
};
