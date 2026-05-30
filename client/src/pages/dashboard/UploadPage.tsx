import { useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import toast from 'react-hot-toast';
import { Upload, FileText, X } from 'lucide-react';
import { Button, Input } from '@/components/ui';
import { usePublisher } from '@/context/PublisherContext';
import { flipbooksApi } from '@/api/flipbooks';
import type { FlipbookVisibility } from '@/types';

const MAX_FILE_SIZE = 50 * 1024 * 1024; // 50MB

const schema = z.object({
  title: z.string().min(1, 'Title is required').max(200),
  description: z.string().max(2000).optional(),
  visibility: z.enum(['public', 'viewers_only', 'private']),
});

type FormData = z.infer<typeof schema>;

export function UploadPage() {
  const navigate = useNavigate();
  const { activePublisher } = usePublisher();
  const [file, setFile] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: {
      visibility: 'public',
    },
  });

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);

    const droppedFile = e.dataTransfer.files[0];
    if (droppedFile?.type === 'application/pdf') {
      if (droppedFile.size > MAX_FILE_SIZE) {
        toast.error('File size must be less than 50MB');
        return;
      }
      setFile(droppedFile);
    } else {
      toast.error('Please upload a PDF file');
    }
  }, []);

  const handleFileSelect = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0];
    if (selectedFile) {
      if (selectedFile.size > MAX_FILE_SIZE) {
        toast.error('File size must be less than 50MB');
        return;
      }
      setFile(selectedFile);
    }
  }, []);

  const onSubmit = async (data: FormData) => {
    if (!file) {
      toast.error('Please select a PDF file');
      return;
    }

    if (!activePublisher) {
      toast.error('No publisher selected');
      return;
    }

    setIsUploading(true);
    setUploadProgress(10);

    try {
      // Simulate progress for better UX
      const progressInterval = setInterval(() => {
        setUploadProgress((prev) => Math.min(prev + 10, 90));
      }, 500);

      const flipbook = await flipbooksApi.upload(activePublisher.id, {
        title: data.title,
        description: data.description,
        visibility: data.visibility as FlipbookVisibility,
        file,
      });

      clearInterval(progressInterval);
      setUploadProgress(100);

      toast.success('Flipbook created successfully!');
      navigate(`/dashboard/flipbooks`);
    } catch (error: any) {
      toast.error(error.message || 'Failed to upload flipbook');
    } finally {
      setIsUploading(false);
      setUploadProgress(0);
    }
  };

  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="text-2xl font-bold text-gray-900">Upload Flipbook</h1>
      <p className="mt-1 text-gray-600">
        Upload a PDF to create an interactive flipbook.
      </p>

      <form onSubmit={handleSubmit(onSubmit)} className="mt-8 space-y-6">
        {/* File Upload */}
        <div>
          <label className="block text-sm font-medium text-gray-700">
            PDF File
          </label>
          <div
            className={`mt-2 flex justify-center rounded-lg border-2 border-dashed px-6 py-10 transition-colors ${
              isDragging
                ? 'border-primary-500 bg-primary-50'
                : file
                ? 'border-green-500 bg-green-50'
                : 'border-gray-300 hover:border-gray-400'
            }`}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
          >
            <div className="text-center">
              {file ? (
                <>
                  <FileText className="mx-auto h-12 w-12 text-green-600" />
                  <div className="mt-4 flex items-center justify-center gap-2">
                    <span className="text-sm font-medium text-gray-900">
                      {file.name}
                    </span>
                    <button
                      type="button"
                      onClick={() => setFile(null)}
                      className="text-gray-400 hover:text-red-600"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                  <p className="mt-1 text-xs text-gray-500">
                    {(file.size / (1024 * 1024)).toFixed(2)} MB
                  </p>
                </>
              ) : (
                <>
                  <Upload className="mx-auto h-12 w-12 text-gray-400" />
                  <div className="mt-4 flex text-sm text-gray-600">
                    <label
                      htmlFor="file-upload"
                      className="cursor-pointer font-medium text-primary-600 hover:text-primary-500"
                    >
                      <span>Upload a file</span>
                      <input
                        id="file-upload"
                        type="file"
                        accept="application/pdf"
                        className="sr-only"
                        onChange={handleFileSelect}
                      />
                    </label>
                    <p className="pl-1">or drag and drop</p>
                  </div>
                  <p className="mt-1 text-xs text-gray-500">PDF up to 50MB</p>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Title */}
        <div>
          <label htmlFor="title" className="block text-sm font-medium text-gray-700">
            Title
          </label>
          <Input
            id="title"
            placeholder="My Flipbook"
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
            Description (optional)
          </label>
          <textarea
            id="description"
            rows={3}
            className="mt-1 w-full rounded-lg border border-gray-300 px-4 py-2 focus:border-primary-500 focus:outline-none focus:ring-2 focus:ring-primary-500/20"
            placeholder="Describe your flipbook..."
            {...register('description')}
          />
        </div>

        {/* Visibility */}
        <div>
          <label className="block text-sm font-medium text-gray-700">
            Visibility
          </label>
          <div className="mt-2 space-y-2">
            <label className="flex items-start gap-3 rounded-lg border border-gray-200 p-4 cursor-pointer hover:bg-gray-50">
              <input
                type="radio"
                value="public"
                className="mt-0.5"
                {...register('visibility')}
              />
              <div>
                <p className="font-medium text-gray-900">Public</p>
                <p className="text-sm text-gray-500">Anyone can view this flipbook</p>
              </div>
            </label>
            <label className="flex items-start gap-3 rounded-lg border border-gray-200 p-4 cursor-pointer hover:bg-gray-50">
              <input
                type="radio"
                value="private"
                className="mt-0.5"
                {...register('visibility')}
              />
              <div>
                <p className="font-medium text-gray-900">Private Link</p>
                <p className="text-sm text-gray-500">Only people with the link can view</p>
              </div>
            </label>
            <label className="flex items-start gap-3 rounded-lg border border-gray-200 p-4 cursor-pointer hover:bg-gray-50">
              <input
                type="radio"
                value="viewers_only"
                className="mt-0.5"
                {...register('visibility')}
              />
              <div>
                <p className="font-medium text-gray-900">Viewers Only</p>
                <p className="text-sm text-gray-500">Only authorized viewer groups can access</p>
              </div>
            </label>
          </div>
        </div>

        {/* Progress */}
        {isUploading && (
          <div>
            <div className="flex justify-between text-sm text-gray-600 mb-1">
              <span>Processing PDF...</span>
              <span>{uploadProgress}%</span>
            </div>
            <div className="h-2 w-full rounded-full bg-gray-200">
              <div
                className="h-2 rounded-full bg-primary-600 transition-all duration-300"
                style={{ width: `${uploadProgress}%` }}
              />
            </div>
          </div>
        )}

        {/* Submit */}
        <div className="flex gap-4">
          <Button
            type="button"
            variant="secondary"
            onClick={() => navigate('/dashboard/flipbooks')}
            disabled={isUploading}
          >
            Cancel
          </Button>
          <Button type="submit" isLoading={isUploading} disabled={!file}>
            {isUploading ? 'Uploading...' : 'Create Flipbook'}
          </Button>
        </div>
      </form>
    </div>
  );
}
