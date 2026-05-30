import { useState, useEffect } from 'react';
import { useParams, useSearchParams, Link } from 'react-router-dom';
import { AlertCircle, Lock, ArrowLeft } from 'lucide-react';
import { FlipbookViewer } from '@/components/flipbook/FlipbookViewer';
import { Spinner, Button } from '@/components/ui';
import { flipbooksApi } from '@/api/flipbooks';
import type { FlipbookWithPages } from '@/types';

export function ViewerPage() {
  const { flipbookId } = useParams<{ flipbookId: string }>();
  const [searchParams] = useSearchParams();
  const token = searchParams.get('t');

  const [flipbook, setFlipbook] = useState<FlipbookWithPages | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<{ message: string; code?: string } | null>(null);

  useEffect(() => {
    if (!flipbookId) return;

    const fetchFlipbook = async () => {
      setIsLoading(true);
      setError(null);

      try {
        const data = await flipbooksApi.get(flipbookId, token || undefined);
        setFlipbook(data);
      } catch (err: any) {
        setError({
          message: err.message || 'Failed to load flipbook',
          code: err.code,
        });
      } finally {
        setIsLoading(false);
      }
    };

    fetchFlipbook();
  }, [flipbookId, token]);

  // Loading state
  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gray-900">
        <div className="text-center">
          <Spinner size="lg" className="text-white" />
          <p className="mt-4 text-gray-400">Loading flipbook...</p>
        </div>
      </div>
    );
  }

  // Error states
  if (error) {
    const isAccessDenied = error.code === 'ACCESS_DENIED' || error.code === 'AUTH_REQUIRED';

    return (
      <div className="flex min-h-screen items-center justify-center bg-gray-50 px-4">
        <div className="max-w-md text-center">
          <div className={`mx-auto flex h-16 w-16 items-center justify-center rounded-full ${
            isAccessDenied ? 'bg-yellow-100' : 'bg-red-100'
          }`}>
            {isAccessDenied ? (
              <Lock className="h-8 w-8 text-yellow-600" />
            ) : (
              <AlertCircle className="h-8 w-8 text-red-600" />
            )}
          </div>

          <h1 className="mt-6 text-2xl font-bold text-gray-900">
            {isAccessDenied ? 'Access Restricted' : 'Unable to Load Flipbook'}
          </h1>

          <p className="mt-3 text-gray-600">
            {isAccessDenied
              ? 'This flipbook requires authentication or a valid access token to view.'
              : error.message}
          </p>

          <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:justify-center">
            {isAccessDenied && (
              <Link to="/login">
                <Button>Sign In to View</Button>
              </Link>
            )}
            <Link to="/">
              <Button variant={isAccessDenied ? 'secondary' : 'primary'}>
                <ArrowLeft className="h-4 w-4" />
                Go Home
              </Button>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // No flipbook found
  if (!flipbook) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gray-50 px-4">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-gray-900">Flipbook Not Found</h1>
          <p className="mt-2 text-gray-600">
            The flipbook you're looking for doesn't exist or has been removed.
          </p>
          <Link to="/">
            <Button className="mt-6">
              <ArrowLeft className="h-4 w-4" />
              Go Home
            </Button>
          </Link>
        </div>
      </div>
    );
  }

  // Flipbook still processing
  if (flipbook.status === 'processing' || flipbook.status === 'pending') {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gray-900">
        <div className="text-center">
          <Spinner size="lg" className="text-white" />
          <h1 className="mt-6 text-xl font-semibold text-white">{flipbook.title}</h1>
          <p className="mt-2 text-gray-400">
            This flipbook is being processed. Please check back shortly.
          </p>
        </div>
      </div>
    );
  }

  // Flipbook errored
  if (flipbook.status === 'error') {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gray-50 px-4">
        <div className="max-w-md text-center">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-red-100">
            <AlertCircle className="h-8 w-8 text-red-600" />
          </div>
          <h1 className="mt-6 text-2xl font-bold text-gray-900">Processing Error</h1>
          <p className="mt-3 text-gray-600">
            There was an error processing this flipbook. Please contact the publisher.
          </p>
        </div>
      </div>
    );
  }

  // Render the viewer
  return (
    <div className="min-h-screen bg-gray-900">
      <FlipbookViewer
        pageUrls={flipbook.pageUrls}
        title={flipbook.title}
      />
    </div>
  );
}
