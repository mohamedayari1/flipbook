import { useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { usePublisher } from '@/context/PublisherContext';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui';
import { CreatePublisherModal } from '@/components/publisher/CreatePublisherModal';
import { Plus, BookOpen, Users, BarChart3 } from 'lucide-react';

export function DashboardPage() {
  const { user } = useAuth();
  const { activePublisher, canManageContent } = usePublisher();
  const [showCreatePublisher, setShowCreatePublisher] = useState(false);

  return (
    <div className="space-y-8">
      {/* Welcome */}
      <div>
        <h1 className="text-2xl font-bold text-gray-900">
          Welcome back, {user?.displayName || 'there'}!
        </h1>
        <p className="mt-1 text-gray-600">
          {activePublisher
            ? `Managing ${activePublisher.name}`
            : 'Create a publisher to get started'}
        </p>
      </div>

      {/* Quick Actions */}
      {activePublisher && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {canManageContent && (
            <Link
              to="/dashboard/upload"
              className="flex items-center gap-4 rounded-xl bg-primary-600 p-6 text-white transition-colors hover:bg-primary-700"
            >
              <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-white/20">
                <Plus className="h-6 w-6" />
              </div>
              <div>
                <p className="font-semibold">New Flipbook</p>
                <p className="text-sm text-primary-100">Upload a PDF</p>
              </div>
            </Link>
          )}

          <Link
            to="/dashboard/flipbooks"
            className="flex items-center gap-4 rounded-xl bg-white p-6 shadow-sm transition-colors hover:bg-gray-50"
          >
            <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-gray-100">
              <BookOpen className="h-6 w-6 text-gray-600" />
            </div>
            <div>
              <p className="font-semibold text-gray-900">Flipbooks</p>
              <p className="text-sm text-gray-600">Manage your books</p>
            </div>
          </Link>

          <Link
            to="/dashboard/viewers"
            className="flex items-center gap-4 rounded-xl bg-white p-6 shadow-sm transition-colors hover:bg-gray-50"
          >
            <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-gray-100">
              <Users className="h-6 w-6 text-gray-600" />
            </div>
            <div>
              <p className="font-semibold text-gray-900">Viewers</p>
              <p className="text-sm text-gray-600">Manage access</p>
            </div>
          </Link>

          <Link
            to="/dashboard/analytics"
            className="flex items-center gap-4 rounded-xl bg-white p-6 shadow-sm transition-colors hover:bg-gray-50"
          >
            <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-gray-100">
              <BarChart3 className="h-6 w-6 text-gray-600" />
            </div>
            <div>
              <p className="font-semibold text-gray-900">Analytics</p>
              <p className="text-sm text-gray-600">View stats</p>
            </div>
          </Link>
        </div>
      )}

      {/* No Publisher State */}
      {!activePublisher && (
        <div className="rounded-xl bg-white p-8 text-center shadow-sm">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-gray-100">
            <BookOpen className="h-8 w-8 text-gray-400" />
          </div>
          <h2 className="mt-4 text-lg font-semibold text-gray-900">
            Create your first publisher
          </h2>
          <p className="mt-2 text-gray-600">
            Publishers are workspaces where you can organize your flipbooks
            and team.
          </p>
          <Button className="mt-6" onClick={() => setShowCreatePublisher(true)}>
            Create Publisher
          </Button>
        </div>
      )}

      {/* Create Publisher Modal */}
      <CreatePublisherModal
        isOpen={showCreatePublisher}
        onClose={() => setShowCreatePublisher(false)}
      />
    </div>
  );
}
