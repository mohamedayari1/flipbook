import { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import toast from 'react-hot-toast';
import { X } from 'lucide-react';
import { Button, Input } from '@/components/ui';
import { publishersApi } from '@/api/publishers';
import { useAuth } from '@/context/AuthContext';
import { usePublisher } from '@/context/PublisherContext';

const schema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters').max(100),
  slug: z
    .string()
    .min(2, 'Slug must be at least 2 characters')
    .max(100)
    .regex(/^[a-z0-9-]+$/, 'Slug can only contain lowercase letters, numbers, and hyphens'),
});

type FormData = z.infer<typeof schema>;

interface CreatePublisherModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function CreatePublisherModal({ isOpen, onClose }: CreatePublisherModalProps) {
  const { refreshUser } = useAuth();
  const { setActivePublisher } = usePublisher();
  const [isLoading, setIsLoading] = useState(false);

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    reset,
    formState: { errors },
  } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: { name: '', slug: '' },
  });

  // Auto-generate slug from name
  const name = watch('name');
  useEffect(() => {
    const slug = name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    setValue('slug', slug);
  }, [name, setValue]);

  const onSubmit = async (data: FormData) => {
    setIsLoading(true);
    try {
      const publisher = await publishersApi.create(data);

      // Refresh user data to include new publisher
      await refreshUser();

      // Set as active publisher
      setActivePublisher({
        id: publisher.id,
        name: publisher.name,
        slug: publisher.slug,
        role: publisher.role,
      });

      toast.success('Publisher created successfully!');
      reset();
      onClose();
    } catch (error: any) {
      toast.error(error.message || 'Failed to create publisher');
    } finally {
      setIsLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/50"
        onClick={onClose}
      />

      {/* Modal */}
      <div className="relative w-full max-w-md rounded-xl bg-white p-6 shadow-xl">
        <button
          onClick={onClose}
          className="absolute right-4 top-4 text-gray-400 hover:text-gray-600"
        >
          <X className="h-5 w-5" />
        </button>

        <h2 className="text-xl font-semibold text-gray-900">Create Publisher</h2>
        <p className="mt-1 text-sm text-gray-600">
          A publisher is your workspace for organizing flipbooks and team members.
        </p>

        <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4">
          <div>
            <label htmlFor="name" className="block text-sm font-medium text-gray-700">
              Publisher Name
            </label>
            <Input
              id="name"
              placeholder="My Company"
              error={!!errors.name}
              {...register('name')}
            />
            {errors.name && (
              <p className="mt-1 text-sm text-red-600">{errors.name.message}</p>
            )}
          </div>

          <div>
            <label htmlFor="slug" className="block text-sm font-medium text-gray-700">
              URL Slug
            </label>
            <div className="mt-1 flex items-center">
              <span className="text-sm text-gray-500">fleepbook.com/p/</span>
              <Input
                id="slug"
                className="ml-1"
                placeholder="my-company"
                error={!!errors.slug}
                {...register('slug')}
              />
            </div>
            {errors.slug && (
              <p className="mt-1 text-sm text-red-600">{errors.slug.message}</p>
            )}
          </div>

          <div className="flex gap-3 pt-4">
            <Button
              type="button"
              variant="secondary"
              className="flex-1"
              onClick={onClose}
            >
              Cancel
            </Button>
            <Button type="submit" className="flex-1" isLoading={isLoading}>
              Create Publisher
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
