import { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import toast from 'react-hot-toast';
import {
  ArrowLeft,
  ExternalLink,
  Copy,
  Eye,
  Lock,
  Users,
  Trash2,
  Save,
} from 'lucide-react';
import { Button, Input, Spinner } from '@/components/ui';
import { usePublisher } from '@/context/PublisherContext';
import { flipbooksApi } from '@/api/flipbooks';
import type { Flipbook, FlipbookVisibility } from '@/types';

const schema = z.object({
  title: z.string().min(1, 'Title is required').max(200),
  description: z.string().max(2000).optional(),
  visibility: z.enum(['public', 'viewers_only', 'private']),
});

type FormData = z.infer<typeof schema>;

const visibilityOptions: { value: FlipbookVisibility; label: string; description: string; icon: typeof Eye }[] = [
  { value: 'public', label: 'Public', description: 'Anyone can view this flipbook', icon: Eye },
  { value: 'private', label: 'Private Link', description: 'Only people with the link can view', icon: Lock },
  { value: 'viewers_only', label: 'Viewers Only', description: 'Only authorized viewer groups can access', icon: Users },
];

export function FlipbookDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { canManageContent } = usePublisher();

  const [flipbook, setFlipbook] = useState<Flipbook | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isDirty },
  } = useForm<FormData>({
    resolver: zodResolver(schema),
  });

  useEffect(() => {
    if (!id) return;

    const fetchFlipbook = async () => {
      setIsLoading(true);
      try {
        const data = await flipbooksApi.get(id);
        setFlipbook(data);
        reset({
          title: data.title,
          description: data.description || '',
          visibility: data.visibility,
        });
      } catch (err: any) {
        toast.error(err.message || 'Failed to load flipbook');
        navigate('/dashboard/flipbooks');
      } finally {
        setIsLoading(false);
      }
    };

    fetchFlipbook();
  }, [id, reset, navigate]);

  const onSubmit = async (data: FormData) => {
    if (!id) return;

    setIsSaving(true);
    try {
      const updated = await flipbooksApi.update(id, data);
      setFlipbook((prev) => (prev ? { ...prev, ...updated } : null));
      reset(data);
      toast.success('Flipbook updated');
    } catch (err: any) {
      toast.error(err.message || 'Failed to update flipbook');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!id) return;

    setIsDeleting(true);
    try {
      await flipbooksApi.delete(id);
      toast.success('Flipbook deleted');
      navigate('/dashboard/flipbooks');
    } catch (err: any) {
      toast.error(err.message || 'Failed to delete flipbook');
    } finally {
      setIsDeleting(false);
      setShowDeleteConfirm(false);
    }
  };

  const copyShareLink = () => {
    if (!flipbook) return;

    let url = `${window.location.origin}/view/${flipbook.id}`;
    if (flipbook.visibility === 'private' && flipbook.privateToken) {
      url += `?t=${flipbook.privateToken}`;
    }

    navigator.clipboard.writeText(url);
    toast.success('Link copied to clipboard');
  };

  if (isLoading) {
    return (
      <div className="flex justify-center py-12">
        <Spinner size="lg" />
      </div>
    );
  }

  if (!flipbook) {
    return (
      <div className="text-center py-12">
        <p className="text-gray-600">Flipbook not found</p>
        <Link to="/dashboard/flipbooks">
          <Button variant="secondary" className="mt-4">
            <ArrowLeft className="h-4 w-4" />
            Back to Flipbooks
          </Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl">
      {/* Header */}
      <div className="flex items-center gap-4 mb-6">
        <Link
          to="/dashboard/flipbooks"
          className="rounded-lg p-2 hover:bg-gray-100 transition-colors"
        >
          <ArrowLeft className="h-5 w-5 text-gray-600" />
        </Link>
        <div className="flex-1">
          <h1 className="text-2xl font-bold text-gray-900">{flipbook.title}</h1>
          <p className="text-sm text-gray-500">
            {flipbook.pageCount} pages | {flipbook.status}
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="secondary" onClick={copyShareLink}>
            <Copy className="h-4 w-4" />
            Copy Link
          </Button>
          <Link to={`/view/${flipbook.id}`} target="_blank">
            <Button variant="secondary">
              <ExternalLink className="h-4 w-4" />
              View
            </Button>
          </Link>
        </div>
      </div>

      {/* Thumbnail Preview */}
      {flipbook.thumbnailUrl && (
        <div className="mb-8 overflow-hidden rounded-xl bg-gray-100">
          <img
            src={flipbook.thumbnailUrl}
            alt={flipbook.title}
            className="mx-auto max-h-64 object-contain"
          />
        </div>
      )}

      {/* Edit Form */}
      {canManageContent ? (
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
          <div className="rounded-xl bg-white p-6 shadow-sm">
            <h2 className="text-lg font-semibold text-gray-900 mb-4">Details</h2>

            {/* Title */}
            <div className="mb-4">
              <label htmlFor="title" className="block text-sm font-medium text-gray-700">
                Title
              </label>
              <Input
                id="title"
                error={!!errors.title}
                {...register('title')}
              />
              {errors.title && (
                <p className="mt-1 text-sm text-red-600">{errors.title.message}</p>
              )}
            </div>

            {/* Description */}
            <div>
              <label htmlFor="description" className="block text-sm font-medium text-gray-700">
                Description
              </label>
              <textarea
                id="description"
                rows={3}
                className="mt-1 w-full rounded-lg border border-gray-300 px-4 py-2 focus:border-primary-500 focus:outline-none focus:ring-2 focus:ring-primary-500/20"
                {...register('description')}
              />
            </div>
          </div>

          {/* Visibility */}
          <div className="rounded-xl bg-white p-6 shadow-sm">
            <h2 className="text-lg font-semibold text-gray-900 mb-4">Visibility</h2>
            <div className="space-y-2">
              {visibilityOptions.map((option) => {
                const Icon = option.icon;
                return (
                  <label
                    key={option.value}
                    className="flex items-start gap-3 rounded-lg border border-gray-200 p-4 cursor-pointer hover:bg-gray-50"
                  >
                    <input
                      type="radio"
                      value={option.value}
                      className="mt-0.5"
                      {...register('visibility')}
                    />
                    <Icon className="h-5 w-5 text-gray-400 mt-0.5" />
                    <div>
                      <p className="font-medium text-gray-900">{option.label}</p>
                      <p className="text-sm text-gray-500">{option.description}</p>
                    </div>
                  </label>
                );
              })}
            </div>

            {/* Private token display */}
            {flipbook.visibility === 'private' && flipbook.privateToken && (
              <div className="mt-4 p-4 bg-gray-50 rounded-lg">
                <p className="text-sm font-medium text-gray-700">Private Access Token</p>
                <p className="mt-1 font-mono text-sm text-gray-600 break-all">
                  {flipbook.privateToken}
                </p>
              </div>
            )}
          </div>

          {/* Actions */}
          <div className="flex items-center justify-between">
            <Button
              type="button"
              variant="danger"
              onClick={() => setShowDeleteConfirm(true)}
            >
              <Trash2 className="h-4 w-4" />
              Delete Flipbook
            </Button>

            <Button type="submit" isLoading={isSaving} disabled={!isDirty}>
              <Save className="h-4 w-4" />
              Save Changes
            </Button>
          </div>
        </form>
      ) : (
        <div className="rounded-xl bg-white p-6 shadow-sm">
          <p className="text-gray-600">
            You don't have permission to edit this flipbook.
          </p>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {showDeleteConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div
            className="absolute inset-0 bg-black/50"
            onClick={() => setShowDeleteConfirm(false)}
          />
          <div className="relative w-full max-w-md rounded-xl bg-white p-6 shadow-xl">
            <h2 className="text-xl font-semibold text-gray-900">Delete Flipbook</h2>
            <p className="mt-2 text-gray-600">
              Are you sure you want to delete "{flipbook.title}"? This action cannot be undone.
            </p>
            <div className="mt-6 flex gap-3">
              <Button
                variant="secondary"
                className="flex-1"
                onClick={() => setShowDeleteConfirm(false)}
              >
                Cancel
              </Button>
              <Button
                variant="danger"
                className="flex-1"
                isLoading={isDeleting}
                onClick={handleDelete}
              >
                Delete
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
