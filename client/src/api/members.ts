import { api } from './client';
import type { PublisherRole } from '@/types';

export interface Member {
  id: string;
  publisherId: string;
  userId: string;
  role: PublisherRole;
  joinedAt: string;
  email: string;
  displayName: string | null;
  avatarUrl: string | null;
}

export interface Invitation {
  id: string;
  email: string;
  role: PublisherRole;
  expiresAt: string;
  createdAt: string;
  invitedByName: string;
}

export interface CreateInvitationRequest {
  email: string;
  role: 'admin' | 'editor' | 'analyst';
}

export interface InvitationResponse {
  id: string;
  email: string;
  role: string;
  expiresAt: string;
  inviteUrl: string;
}

export const membersApi = {
  /**
   * List members of a publisher
   */
  list: (publisherId: string) =>
    api.get<Member[]>(`/publishers/${publisherId}/members`),

  /**
   * Update member role
   */
  updateRole: (publisherId: string, memberId: string, role: string) =>
    api.patch<{ success: boolean }>(`/publishers/${publisherId}/members/${memberId}`, { role }),

  /**
   * Remove member from publisher
   */
  remove: (publisherId: string, memberId: string) =>
    api.delete<void>(`/publishers/${publisherId}/members/${memberId}`),

  /**
   * List pending invitations
   */
  listInvitations: (publisherId: string) =>
    api.get<Invitation[]>(`/publishers/${publisherId}/invitations`),

  /**
   * Create invitation
   */
  createInvitation: (publisherId: string, data: CreateInvitationRequest) =>
    api.post<InvitationResponse>(`/publishers/${publisherId}/invitations`, data),

  /**
   * Cancel invitation
   */
  cancelInvitation: (publisherId: string, invitationId: string) =>
    api.delete<void>(`/publishers/${publisherId}/invitations/${invitationId}`),

  /**
   * Accept invitation (for invited user)
   */
  acceptInvitation: (token: string) =>
    api.post<{ success: boolean; publisher: { id: string; name: string; slug: string }; role: string }>(
      `/invitations/${token}/accept`
    ),
};
