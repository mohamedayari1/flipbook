import { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import toast from 'react-hot-toast';
import {
  Users,
  Plus,
  Trash2,
  Edit,
  X,
  UserPlus,
  ChevronRight,
  ChevronDown,
} from 'lucide-react';
import { Button, Input, Spinner } from '@/components/ui';
import { usePublisher } from '@/context/PublisherContext';
import { viewersApi, ViewerGroup, ViewerGroupMember } from '@/api/viewers';

const groupSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters').max(100),
  description: z.string().max(500).optional(),
});

type GroupFormData = z.infer<typeof groupSchema>;

export function ViewersPage() {
  const { activePublisher, canManageContent } = usePublisher();

  const [groups, setGroups] = useState<ViewerGroup[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const [expandedGroup, setExpandedGroup] = useState<string | null>(null);
  const [groupMembers, setGroupMembers] = useState<Record<string, ViewerGroupMember[]>>({});
  const [loadingMembers, setLoadingMembers] = useState<string | null>(null);
  const [addingMemberTo, setAddingMemberTo] = useState<string | null>(null);
  const [newMemberEmail, setNewMemberEmail] = useState('');
  const [isAddingMember, setIsAddingMember] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<GroupFormData>({
    resolver: zodResolver(groupSchema),
  });

  useEffect(() => {
    if (!activePublisher) return;

    const fetchGroups = async () => {
      setIsLoading(true);
      try {
        const data = await viewersApi.listGroups(activePublisher.id);
        setGroups(data);
      } catch (err: any) {
        toast.error(err.message || 'Failed to load viewer groups');
      } finally {
        setIsLoading(false);
      }
    };

    fetchGroups();
  }, [activePublisher?.id]);

  const handleCreateGroup = async (data: GroupFormData) => {
    if (!activePublisher) return;

    setIsCreating(true);
    try {
      const newGroup = await viewersApi.createGroup(activePublisher.id, data);
      setGroups((prev) => [...prev, newGroup]);
      toast.success('Viewer group created');
      reset();
      setShowCreateModal(false);
    } catch (err: any) {
      toast.error(err.message || 'Failed to create group');
    } finally {
      setIsCreating(false);
    }
  };

  const handleDeleteGroup = async (groupId: string) => {
    if (!confirm('Delete this viewer group? Members will lose access to assigned flipbooks.')) return;

    try {
      await viewersApi.deleteGroup(groupId);
      setGroups((prev) => prev.filter((g) => g.id !== groupId));
      toast.success('Viewer group deleted');
    } catch (err: any) {
      toast.error(err.message || 'Failed to delete group');
    }
  };

  const toggleExpand = async (groupId: string) => {
    if (expandedGroup === groupId) {
      setExpandedGroup(null);
      return;
    }

    setExpandedGroup(groupId);

    // Load members if not already loaded
    if (!groupMembers[groupId]) {
      setLoadingMembers(groupId);
      try {
        const members = await viewersApi.getMembers(groupId);
        setGroupMembers((prev) => ({ ...prev, [groupId]: members }));
      } catch (err: any) {
        toast.error(err.message || 'Failed to load members');
      } finally {
        setLoadingMembers(null);
      }
    }
  };

  const handleAddMember = async (groupId: string) => {
    if (!newMemberEmail.trim()) return;

    setIsAddingMember(true);
    try {
      const member = await viewersApi.addMember(groupId, newMemberEmail.trim());
      setGroupMembers((prev) => ({
        ...prev,
        [groupId]: [...(prev[groupId] || []), member],
      }));
      setGroups((prev) =>
        prev.map((g) =>
          g.id === groupId ? { ...g, memberCount: g.memberCount + 1 } : g
        )
      );
      toast.success('Member added');
      setNewMemberEmail('');
      setAddingMemberTo(null);
    } catch (err: any) {
      toast.error(err.message || 'Failed to add member');
    } finally {
      setIsAddingMember(false);
    }
  };

  const handleRemoveMember = async (groupId: string, userId: string) => {
    try {
      await viewersApi.removeMember(groupId, userId);
      setGroupMembers((prev) => ({
        ...prev,
        [groupId]: prev[groupId]?.filter((m) => m.userId !== userId) || [],
      }));
      setGroups((prev) =>
        prev.map((g) =>
          g.id === groupId ? { ...g, memberCount: Math.max(0, g.memberCount - 1) } : g
        )
      );
      toast.success('Member removed');
    } catch (err: any) {
      toast.error(err.message || 'Failed to remove member');
    }
  };

  if (!activePublisher) {
    return (
      <div className="text-center py-12">
        <p className="text-gray-600">Please select a publisher first.</p>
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
          <h1 className="text-2xl font-bold text-gray-900">Viewers</h1>
          <p className="mt-1 text-gray-600">
            Manage viewer groups for controlled access to flipbooks
          </p>
        </div>
        {canManageContent && (
          <Button onClick={() => setShowCreateModal(true)}>
            <Plus className="h-4 w-4" />
            New Group
          </Button>
        )}
      </div>

      {/* Groups List */}
      {groups.length === 0 ? (
        <div className="rounded-xl bg-white p-12 text-center shadow-sm">
          <Users className="mx-auto h-12 w-12 text-gray-400" />
          <h2 className="mt-4 text-lg font-semibold text-gray-900">No viewer groups</h2>
          <p className="mt-2 text-gray-600">
            Create viewer groups to control who can access your "Viewers Only" flipbooks.
          </p>
          {canManageContent && (
            <Button className="mt-6" onClick={() => setShowCreateModal(true)}>
              <Plus className="h-4 w-4" />
              Create First Group
            </Button>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {groups.map((group) => (
            <div key={group.id} className="rounded-xl bg-white shadow-sm overflow-hidden">
              {/* Group Header */}
              <div
                className="px-6 py-4 flex items-center justify-between cursor-pointer hover:bg-gray-50"
                onClick={() => toggleExpand(group.id)}
              >
                <div className="flex items-center gap-3">
                  {expandedGroup === group.id ? (
                    <ChevronDown className="h-5 w-5 text-gray-400" />
                  ) : (
                    <ChevronRight className="h-5 w-5 text-gray-400" />
                  )}
                  <div>
                    <h3 className="font-semibold text-gray-900">{group.name}</h3>
                    {group.description && (
                      <p className="text-sm text-gray-500">{group.description}</p>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-4">
                  <span className="text-sm text-gray-500">
                    {group.memberCount} member{group.memberCount !== 1 ? 's' : ''}
                  </span>
                  {canManageContent && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDeleteGroup(group.id);
                      }}
                      className="p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>

              {/* Expanded Members */}
              {expandedGroup === group.id && (
                <div className="border-t border-gray-100 px-6 py-4">
                  {loadingMembers === group.id ? (
                    <div className="flex justify-center py-4">
                      <Spinner />
                    </div>
                  ) : (
                    <>
                      {/* Add Member */}
                      {canManageContent && (
                        <div className="mb-4">
                          {addingMemberTo === group.id ? (
                            <div className="flex gap-2">
                              <Input
                                type="email"
                                placeholder="Email address"
                                value={newMemberEmail}
                                onChange={(e) => setNewMemberEmail(e.target.value)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') handleAddMember(group.id);
                                }}
                              />
                              <Button
                                onClick={() => handleAddMember(group.id)}
                                isLoading={isAddingMember}
                              >
                                Add
                              </Button>
                              <Button
                                variant="secondary"
                                onClick={() => {
                                  setAddingMemberTo(null);
                                  setNewMemberEmail('');
                                }}
                              >
                                Cancel
                              </Button>
                            </div>
                          ) : (
                            <Button
                              variant="secondary"
                              size="sm"
                              onClick={() => setAddingMemberTo(group.id)}
                            >
                              <UserPlus className="h-4 w-4" />
                              Add Member
                            </Button>
                          )}
                        </div>
                      )}

                      {/* Members List */}
                      {groupMembers[group.id]?.length === 0 ? (
                        <p className="text-sm text-gray-500 py-2">No members in this group</p>
                      ) : (
                        <ul className="divide-y divide-gray-100">
                          {groupMembers[group.id]?.map((member) => (
                            <li
                              key={member.userId}
                              className="py-3 flex items-center justify-between"
                            >
                              <div className="flex items-center gap-3">
                                <div className="h-8 w-8 rounded-full bg-gray-200 flex items-center justify-center">
                                  {member.avatarUrl ? (
                                    <img
                                      src={member.avatarUrl}
                                      alt={member.displayName || member.email}
                                      className="h-8 w-8 rounded-full"
                                    />
                                  ) : (
                                    <span className="text-xs font-medium text-gray-600">
                                      {(member.displayName || member.email)[0].toUpperCase()}
                                    </span>
                                  )}
                                </div>
                                <div>
                                  <p className="text-sm font-medium text-gray-900">
                                    {member.displayName || member.email}
                                  </p>
                                  {member.displayName && (
                                    <p className="text-xs text-gray-500">{member.email}</p>
                                  )}
                                </div>
                              </div>

                              {canManageContent && (
                                <button
                                  onClick={() => handleRemoveMember(group.id, member.userId)}
                                  className="p-1 text-gray-400 hover:text-red-600"
                                >
                                  <X className="h-4 w-4" />
                                </button>
                              )}
                            </li>
                          ))}
                        </ul>
                      )}
                    </>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Create Group Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div
            className="absolute inset-0 bg-black/50"
            onClick={() => setShowCreateModal(false)}
          />
          <div className="relative w-full max-w-md rounded-xl bg-white p-6 shadow-xl">
            <button
              onClick={() => setShowCreateModal(false)}
              className="absolute right-4 top-4 text-gray-400 hover:text-gray-600"
            >
              <X className="h-5 w-5" />
            </button>

            <h2 className="text-xl font-semibold text-gray-900">Create Viewer Group</h2>
            <p className="mt-1 text-sm text-gray-600">
              Group viewers together to manage flipbook access.
            </p>

            <form onSubmit={handleSubmit(handleCreateGroup)} className="mt-6 space-y-4">
              <div>
                <label htmlFor="name" className="block text-sm font-medium text-gray-700">
                  Group Name
                </label>
                <Input
                  id="name"
                  placeholder="e.g., Premium Subscribers"
                  error={!!errors.name}
                  {...register('name')}
                />
                {errors.name && (
                  <p className="mt-1 text-sm text-red-600">{errors.name.message}</p>
                )}
              </div>

              <div>
                <label htmlFor="description" className="block text-sm font-medium text-gray-700">
                  Description (optional)
                </label>
                <textarea
                  id="description"
                  rows={2}
                  className="mt-1 w-full rounded-lg border border-gray-300 px-4 py-2 focus:border-primary-500 focus:outline-none focus:ring-2 focus:ring-primary-500/20"
                  placeholder="Who should be in this group?"
                  {...register('description')}
                />
              </div>

              <div className="flex gap-3 pt-4">
                <Button
                  type="button"
                  variant="secondary"
                  className="flex-1"
                  onClick={() => setShowCreateModal(false)}
                >
                  Cancel
                </Button>
                <Button type="submit" className="flex-1" isLoading={isCreating}>
                  Create Group
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
