import { api } from './client';

export interface ViewerGroup {
  id: string;
  publisherId: string;
  name: string;
  description: string | null;
  createdAt: string;
  memberCount: number;
}

export interface ViewerGroupMember {
  groupId: string;
  userId: string;
  email: string;
  displayName: string | null;
  avatarUrl: string | null;
  addedAt: string;
}

export interface ViewerGroupFlipbook {
  id: string;
  title: string;
  thumbnailUrl: string | null;
}

export const viewersApi = {
  /**
   * List viewer groups for a publisher
   */
  listGroups: (publisherId: string) =>
    api.get<ViewerGroup[]>(`/publishers/${publisherId}/viewer-groups`),

  /**
   * Create viewer group
   */
  createGroup: (publisherId: string, data: { name: string; description?: string }) =>
    api.post<ViewerGroup>(`/publishers/${publisherId}/viewer-groups`, data),

  /**
   * Update viewer group
   */
  updateGroup: (groupId: string, data: { name?: string; description?: string }) =>
    api.patch<{ success: boolean }>(`/viewer-groups/${groupId}`, data),

  /**
   * Delete viewer group
   */
  deleteGroup: (groupId: string) =>
    api.delete<void>(`/viewer-groups/${groupId}`),

  /**
   * Get members of a viewer group
   */
  getMembers: (groupId: string) =>
    api.get<ViewerGroupMember[]>(`/viewer-groups/${groupId}/members`),

  /**
   * Add member to viewer group
   */
  addMember: (groupId: string, email: string) =>
    api.post<ViewerGroupMember>(`/viewer-groups/${groupId}/members`, { email }),

  /**
   * Remove member from viewer group
   */
  removeMember: (groupId: string, userId: string) =>
    api.delete<void>(`/viewer-groups/${groupId}/members/${userId}`),

  /**
   * Get flipbooks assigned to a viewer group
   */
  getFlipbooks: (groupId: string) =>
    api.get<ViewerGroupFlipbook[]>(`/viewer-groups/${groupId}/flipbooks`),
};
