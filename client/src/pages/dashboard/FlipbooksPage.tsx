import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Plus, BookOpen, Eye, Lock, Users, MoreVertical, Trash2, Edit, ExternalLink } from 'lucide-react';
import { Button, Spinner } from '@/components/ui';
import { usePublisher } from '@/context/PublisherContext';
import { flipbooksApi } from '@/api/flipbooks';
import type { Flipbook, FlipbookVisibility } from '@/types';

const visibilityConfig: Record<FlipbookVisibility, { icon: typeof Eye; label: string; color: string }> = {
  public: { icon: Eye, label: 'Public', color: 'text-green-600 bg-green-100' },
  private: { icon: Lock, label: 'Private', color: 'text-gray-600 bg-gray-100' },
  viewers_only: { icon: Users, label: 'Viewers Only', color: 'text-blue-600 bg-blue-100' },
};

export function FlipbooksPage() {
  const { activePublisher, canManageContent } = usePublisher();
  const [flipbooks, setFlipbooks] = useState<Flipbook[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null);

  useEffect(() => {
    if (!activePublisher) return;

    const fetchFlipbooks = async () => {
      setIsLoading(true);
      setError(null);

      try {
        const response = await flipbooksApi.list(activePublisher.id);
        setFlipbooks(response.data);
      } catch (err: any) {
        setError(err.message || 'Failed to load flipbooks');
      } finally {
        setIsLoading(false);
      }
    };

    fetchFlipbooks();
  }, [activePublisher?.id]);

  const handleDelete = async (flipbookId: string) => {
    try {
      await flipbooksApi.delete(flipbookId);
      setFlipbooks((prev) => prev.filter((f) => f.id !== flipbookId));
      toast.success('Flipbook deleted');
    } catch (err: any) {
      toast.error(err.message || 'Failed to delete flipbook');
    }
    setDeleteConfirm(null);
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

  if (error) {
    return (
      <div className="rounded-lg bg-red-50 p-4 text-red-600">
        {error}
      </div>
    );
  }

  return (
    <div>
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Flipbooks</h1>
          <p className="mt-1 text-gray-600">
            {flipbooks.length} flipbook{flipbooks.length !== 1 ? 's' : ''}
          </p>
        </div>
        {canManageContent && (
          <Link to="/dashboard/upload">
            <Button>
              <Plus className="h-4 w-4" />
              New Flipbook
            </Button>
          </Link>
        )}
      </div>

      {flipbooks.length === 0 ? (
        <div className="mt-8 rounded-xl bg-white p-12 text-center shadow-sm">
          <BookOpen className="mx-auto h-12 w-12 text-gray-400" />
          <h2 className="mt-4 text-lg font-semibold text-gray-900">No flipbooks yet</h2>
          <p className="mt-2 text-gray-600">
            Upload your first PDF to create an interactive flipbook.
          </p>
          {canManageContent && (
            <Link to="/dashboard/upload">
              <Button className="mt-6">
                <Plus className="h-4 w-4" />
                Upload PDF
              </Button>
            </Link>
          )}
        </div>
      ) : (
        <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {flipbooks.map((flipbook) => {
            const visibility = visibilityConfig[flipbook.visibility];
            const VisibilityIcon = visibility.icon;

            return (
              <div
                key={flipbook.id}
                className="group relative rounded-xl bg-white shadow-sm overflow-hidden"
              >
                {/* Thumbnail */}
                <div className="aspect-[4/3] bg-gray-100">
                  {flipbook.thumbnailUrl ? (
                    <img
                      src={flipbook.thumbnailUrl}
                      alt={flipbook.title}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full items-center justify-center">
                      <BookOpen className="h-12 w-12 text-gray-300" />
                    </div>
                  )}

                  {/* Status overlay */}
                  {flipbook.status !== 'ready' && (
                    <div className="absolute inset-0 flex items-center justify-center bg-black/50">
                      <span className="rounded-full bg-white px-3 py-1 text-sm font-medium">
                        {flipbook.status === 'processing' ? 'Processing...' : 'Error'}
                      </span>
                    </div>
                  )}

                  {/* Quick actions */}
                  <div className="absolute right-2 top-2 opacity-0 group-hover:opacity-100 transition-opacity">
                    <div className="flex gap-1">
                      <Link
                        to={`/view/${flipbook.id}`}
                        target="_blank"
                        className="rounded-lg bg-white p-2 shadow-sm hover:bg-gray-50"
                        title="View"
                      >
                        <ExternalLink className="h-4 w-4 text-gray-600" />
                      </Link>
                      {canManageContent && (
                        <>
                          <Link
                            to={`/dashboard/flipbooks/${flipbook.id}`}
                            className="rounded-lg bg-white p-2 shadow-sm hover:bg-gray-50"
                            title="Edit"
                          >
                            <Edit className="h-4 w-4 text-gray-600" />
                          </Link>
                          <button
                            onClick={() => setDeleteConfirm(flipbook.id)}
                            className="rounded-lg bg-white p-2 shadow-sm hover:bg-red-50"
                            title="Delete"
                          >
                            <Trash2 className="h-4 w-4 text-red-600" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                {/* Info */}
                <div className="p-4">
                  <h3 className="font-semibold text-gray-900 truncate">
                    {flipbook.title}
                  </h3>
                  <div className="mt-2 flex items-center gap-2">
                    <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ${visibility.color}`}>
                      <VisibilityIcon className="h-3 w-3" />
                      {visibility.label}
                    </span>
                    {flipbook.pageCount && (
                      <span className="text-xs text-gray-500">
                        {flipbook.pageCount} pages
                      </span>
                    )}
                  </div>
                </div>

                {/* Delete confirmation */}
                {deleteConfirm === flipbook.id && (
                  <div className="absolute inset-0 flex items-center justify-center bg-white/95 p-4">
                    <div className="text-center">
                      <p className="font-medium text-gray-900">Delete this flipbook?</p>
                      <p className="mt-1 text-sm text-gray-500">This cannot be undone.</p>
                      <div className="mt-4 flex justify-center gap-2">
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => setDeleteConfirm(null)}
                        >
                          Cancel
                        </Button>
                        <Button
                          variant="danger"
                          size="sm"
                          onClick={() => handleDelete(flipbook.id)}
                        >
                          Delete
                        </Button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
