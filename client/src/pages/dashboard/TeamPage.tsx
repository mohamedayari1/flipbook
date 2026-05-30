import { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import toast from 'react-hot-toast';
import {
  Users,
  Mail,
  MoreVertical,
  Trash2,
  Shield,
  UserPlus,
  X,
  Clock,
  Copy,
} from 'lucide-react';
import { Button, Input, Spinner } from '@/components/ui';
import { usePublisher } from '@/context/PublisherContext';
import { membersApi, Member, Invitation } from '@/api/members';
import type { PublisherRole } from '@/types';

const inviteSchema = z.object({
  email: z.string().email('Invalid email address'),
  role: z.enum(['admin', 'editor', 'analyst']),
});

type InviteFormData = z.infer<typeof inviteSchema>;

const roleLabels: Record<PublisherRole, string> = {
  owner: 'Owner',
  admin: 'Admin',
  editor: 'Editor',
  analyst: 'Analyst',
};

const roleColors: Record<PublisherRole, string> = {
  owner: 'bg-purple-100 text-purple-700',
  admin: 'bg-blue-100 text-blue-700',
  editor: 'bg-green-100 text-green-700',
  analyst: 'bg-gray-100 text-gray-700',
};

export function TeamPage() {
  const { activePublisher, canManageTeam, isOwner } = usePublisher();

  const [members, setMembers] = useState<Member[]>([]);
  const [invitations, setInvitations] = useState<Invitation[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showInviteModal, setShowInviteModal] = useState(false);
  const [isInviting, setIsInviting] = useState(false);
  const [editingMember, setEditingMember] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<InviteFormData>({
    resolver: zodResolver(inviteSchema),
    defaultValues: { role: 'editor' },
  });

  useEffect(() => {
    if (!activePublisher || !canManageTeam) return;

    const fetchData = async () => {
      setIsLoading(true);
      try {
        const [membersData, invitationsData] = await Promise.all([
          membersApi.list(activePublisher.id),
          membersApi.listInvitations(activePublisher.id),
        ]);
        setMembers(membersData);
        setInvitations(invitationsData);
      } catch (err: any) {
        toast.error(err.message || 'Failed to load team data');
      } finally {
        setIsLoading(false);
      }
    };

    fetchData();
  }, [activePublisher?.id, canManageTeam]);

  const handleInvite = async (data: InviteFormData) => {
    if (!activePublisher) return;

    setIsInviting(true);
    try {
      const response = await membersApi.createInvitation(activePublisher.id, data);

      // Copy invite URL to clipboard
      await navigator.clipboard.writeText(response.inviteUrl);
      toast.success('Invitation sent! Link copied to clipboard.');

      // Refresh invitations
      const invitationsData = await membersApi.listInvitations(activePublisher.id);
      setInvitations(invitationsData);

      reset();
      setShowInviteModal(false);
    } catch (err: any) {
      toast.error(err.message || 'Failed to send invitation');
    } finally {
      setIsInviting(false);
    }
  };

  const handleRoleChange = async (memberId: string, newRole: string) => {
    if (!activePublisher) return;

    try {
      await membersApi.updateRole(activePublisher.id, memberId, newRole);
      setMembers((prev) =>
        prev.map((m) =>
          m.id === memberId ? { ...m, role: newRole as PublisherRole } : m
        )
      );
      toast.success('Role updated');
    } catch (err: any) {
      toast.error(err.message || 'Failed to update role');
    }
    setEditingMember(null);
  };

  const handleRemoveMember = async (memberId: string) => {
    if (!activePublisher) return;
    if (!confirm('Remove this team member?')) return;

    try {
      await membersApi.remove(activePublisher.id, memberId);
      setMembers((prev) => prev.filter((m) => m.id !== memberId));
      toast.success('Member removed');
    } catch (err: any) {
      toast.error(err.message || 'Failed to remove member');
    }
  };

  const handleCancelInvitation = async (invitationId: string) => {
    if (!activePublisher) return;

    try {
      await membersApi.cancelInvitation(activePublisher.id, invitationId);
      setInvitations((prev) => prev.filter((i) => i.id !== invitationId));
      toast.success('Invitation cancelled');
    } catch (err: any) {
      toast.error(err.message || 'Failed to cancel invitation');
    }
  };

  if (!canManageTeam) {
    return (
      <div className="text-center py-12">
        <Shield className="mx-auto h-12 w-12 text-gray-400" />
        <h2 className="mt-4 text-lg font-semibold text-gray-900">Access Restricted</h2>
        <p className="mt-2 text-gray-600">
          You don't have permission to manage team members.
        </p>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="flex justify-center py-12">
        <Spinner size="lg" />
      </div>
    );
  }

  return (
    <div>
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Team</h1>
          <p className="mt-1 text-gray-600">
            Manage your publishing team members
          </p>
        </div>
        <Button onClick={() => setShowInviteModal(true)}>
          <UserPlus className="h-4 w-4" />
          Invite Member
        </Button>
      </div>

      {/* Members List */}
      <div className="rounded-xl bg-white shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-100">
          <h2 className="font-semibold text-gray-900">
            Members ({members.length})
          </h2>
        </div>

        <ul className="divide-y divide-gray-100">
          {members.map((member) => (
            <li key={member.id} className="px-6 py-4 flex items-center justify-between">
              <div className="flex items-center gap-4">
                <div className="h-10 w-10 rounded-full bg-gray-200 flex items-center justify-center">
                  {member.avatarUrl ? (
                    <img
                      src={member.avatarUrl}
                      alt={member.displayName || member.email}
                      className="h-10 w-10 rounded-full"
                    />
                  ) : (
                    <span className="text-sm font-medium text-gray-600">
                      {(member.displayName || member.email)[0].toUpperCase()}
                    </span>
                  )}
                </div>
                <div>
                  <p className="font-medium text-gray-900">
                    {member.displayName || 'Unknown'}
                  </p>
                  <p className="text-sm text-gray-500">{member.email}</p>
                </div>
              </div>

              <div className="flex items-center gap-3">
                {editingMember === member.id ? (
                  <select
                    value={member.role}
                    onChange={(e) => handleRoleChange(member.id, e.target.value)}
                    onBlur={() => setEditingMember(null)}
                    className="rounded-lg border border-gray-300 px-3 py-1 text-sm"
                    autoFocus
                  >
                    {isOwner && <option value="admin">Admin</option>}
                    <option value="editor">Editor</option>
                    <option value="analyst">Analyst</option>
                  </select>
                ) : (
                  <span
                    className={`rounded-full px-3 py-1 text-xs font-medium ${roleColors[member.role]}`}
                  >
                    {roleLabels[member.role]}
                  </span>
                )}

                {member.role !== 'owner' && (
                  <div className="flex gap-1">
                    <button
                      onClick={() => setEditingMember(member.id)}
                      className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-lg"
                      title="Change role"
                    >
                      <Shield className="h-4 w-4" />
                    </button>
                    <button
                      onClick={() => handleRemoveMember(member.id)}
                      className="p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg"
                      title="Remove member"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                )}
              </div>
            </li>
          ))}
        </ul>
      </div>

      {/* Pending Invitations */}
      {invitations.length > 0 && (
        <div className="mt-8 rounded-xl bg-white shadow-sm overflow-hidden">
          <div className="px-6 py-4 border-b border-gray-100">
            <h2 className="font-semibold text-gray-900">
              Pending Invitations ({invitations.length})
            </h2>
          </div>

          <ul className="divide-y divide-gray-100">
            {invitations.map((invitation) => (
              <li key={invitation.id} className="px-6 py-4 flex items-center justify-between">
                <div className="flex items-center gap-4">
                  <div className="h-10 w-10 rounded-full bg-yellow-100 flex items-center justify-center">
                    <Mail className="h-5 w-5 text-yellow-600" />
                  </div>
                  <div>
                    <p className="font-medium text-gray-900">{invitation.email}</p>
                    <p className="text-sm text-gray-500 flex items-center gap-1">
                      <Clock className="h-3 w-3" />
                      Expires {new Date(invitation.expiresAt).toLocaleDateString()}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <span className={`rounded-full px-3 py-1 text-xs font-medium ${roleColors[invitation.role]}`}>
                    {roleLabels[invitation.role]}
                  </span>
                  <button
                    onClick={() => handleCancelInvitation(invitation.id)}
                    className="p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg"
                    title="Cancel invitation"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Invite Modal */}
      {showInviteModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div
            className="absolute inset-0 bg-black/50"
            onClick={() => setShowInviteModal(false)}
          />
          <div className="relative w-full max-w-md rounded-xl bg-white p-6 shadow-xl">
            <button
              onClick={() => setShowInviteModal(false)}
              className="absolute right-4 top-4 text-gray-400 hover:text-gray-600"
            >
              <X className="h-5 w-5" />
            </button>

            <h2 className="text-xl font-semibold text-gray-900">Invite Team Member</h2>
            <p className="mt-1 text-sm text-gray-600">
              Send an invitation to join your publishing team.
            </p>

            <form onSubmit={handleSubmit(handleInvite)} className="mt-6 space-y-4">
              <div>
                <label htmlFor="email" className="block text-sm font-medium text-gray-700">
                  Email Address
                </label>
                <Input
                  id="email"
                  type="email"
                  placeholder="colleague@company.com"
                  error={!!errors.email}
                  {...register('email')}
                />
                {errors.email && (
                  <p className="mt-1 text-sm text-red-600">{errors.email.message}</p>
                )}
              </div>

              <div>
                <label htmlFor="role" className="block text-sm font-medium text-gray-700">
                  Role
                </label>
                <select
                  id="role"
                  className="mt-1 w-full rounded-lg border border-gray-300 px-4 py-2 focus:border-primary-500 focus:outline-none focus:ring-2 focus:ring-primary-500/20"
                  {...register('role')}
                >
                  {isOwner && <option value="admin">Admin - Full management access</option>}
                  <option value="editor">Editor - Create and edit content</option>
                  <option value="analyst">Analyst - View analytics only</option>
                </select>
              </div>

              <div className="flex gap-3 pt-4">
                <Button
                  type="button"
                  variant="secondary"
                  className="flex-1"
                  onClick={() => setShowInviteModal(false)}
                >
                  Cancel
                </Button>
                <Button type="submit" className="flex-1" isLoading={isInviting}>
                  Send Invitation
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
