import { useEffect, useRef, useState, useCallback } from 'react';
import { PageFlip } from 'page-flip';
import { ChevronLeft, ChevronRight, Maximize, Minimize, ZoomIn, ZoomOut } from 'lucide-react';
import { Spinner } from '@/components/ui';

interface FlipbookViewerProps {
  pageUrls: string[];
  title?: string;
  onPageChange?: (page: number) => void;
}

export function FlipbookViewer({ pageUrls, title, onPageChange }: FlipbookViewerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const bookRef = useRef<HTMLDivElement>(null);
  const pageFlipRef = useRef<PageFlip | null>(null);

  const [currentPage, setCurrentPage] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [loadedImages, setLoadedImages] = useState<Set<number>>(new Set());
  const [zoom, setZoom] = useState(1);

  // Preload images
  useEffect(() => {
    const preloadImages = async () => {
      const loadPromises = pageUrls.map((url, index) => {
        return new Promise<void>((resolve) => {
          const img = new Image();
          img.onload = () => {
            setLoadedImages((prev) => new Set(prev).add(index));
            resolve();
          };
          img.onerror = () => resolve();
          img.src = url;
        });
      });

      await Promise.all(loadPromises);
      setIsLoading(false);
    };

    if (pageUrls.length > 0) {
      preloadImages();
    }
  }, [pageUrls]);

  // Initialize PageFlip
  useEffect(() => {
    if (isLoading || !bookRef.current || pageUrls.length === 0) return;

    // Clean up previous instance
    if (pageFlipRef.current) {
      pageFlipRef.current.destroy();
    }

    const pageFlip = new PageFlip(bookRef.current, {
      width: 550,
      height: 733,
      size: 'stretch',
      minWidth: 315,
      maxWidth: 1000,
      minHeight: 420,
      maxHeight: 1350,
      showCover: true,
      maxShadowOpacity: 0.5,
      mobileScrollSupport: false,
      usePortrait: true,
      startPage: 0,
      drawShadow: true,
      flippingTime: 800,
      useMouseEvents: true,
      swipeDistance: 30,
      showPageCorners: true,
      disableFlipByClick: false,
    });

    // Load pages
    pageFlip.loadFromHTML(document.querySelectorAll('.flipbook-page'));

    // Handle page flip
    pageFlip.on('flip', (e) => {
      setCurrentPage(e.data);
      onPageChange?.(e.data);
    });

    pageFlipRef.current = pageFlip;

    return () => {
      if (pageFlipRef.current) {
        pageFlipRef.current.destroy();
        pageFlipRef.current = null;
      }
    };
  }, [isLoading, pageUrls, onPageChange]);

  // Handle fullscreen
  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
    };

    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', handleFullscreenChange);
  }, []);

  const flipPrev = useCallback(() => {
    pageFlipRef.current?.flipPrev();
  }, []);

  const flipNext = useCallback(() => {
    pageFlipRef.current?.flipNext();
  }, []);

  const toggleFullscreen = useCallback(async () => {
    if (!containerRef.current) return;

    if (isFullscreen) {
      await document.exitFullscreen();
    } else {
      await containerRef.current.requestFullscreen();
    }
  }, [isFullscreen]);

  const handleZoomIn = useCallback(() => {
    setZoom((prev) => Math.min(prev + 0.25, 2));
  }, []);

  const handleZoomOut = useCallback(() => {
    setZoom((prev) => Math.max(prev - 0.25, 0.5));
  }, []);

  // Keyboard navigation
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') {
        flipPrev();
      } else if (e.key === 'ArrowRight') {
        flipNext();
      } else if (e.key === 'Escape' && isFullscreen) {
        document.exitFullscreen();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [flipPrev, flipNext, isFullscreen]);

  if (pageUrls.length === 0) {
    return (
      <div className="flex h-96 items-center justify-center rounded-xl bg-gray-100">
        <p className="text-gray-500">No pages available</p>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className={`relative flex flex-col ${
        isFullscreen ? 'fixed inset-0 z-50 bg-gray-900' : ''
      }`}
    >
      {/* Header */}
      {title && (
        <div className={`flex items-center justify-between px-4 py-2 ${
          isFullscreen ? 'bg-gray-800 text-white' : 'bg-gray-100 text-gray-900'
        }`}>
          <h2 className="font-medium truncate">{title}</h2>
          <span className="text-sm opacity-75">
            Page {currentPage + 1} of {pageUrls.length}
          </span>
        </div>
      )}

      {/* Viewer */}
      <div className={`relative flex flex-1 items-center justify-center overflow-hidden ${
        isFullscreen ? 'bg-gray-900' : 'bg-gray-100'
      }`}>
        {isLoading ? (
          <div className="flex flex-col items-center gap-4">
            <Spinner size="lg" />
            <p className="text-gray-500">
              Loading pages... ({loadedImages.size}/{pageUrls.length})
            </p>
          </div>
        ) : (
          <>
            {/* Book container */}
            <div
              className="relative transition-transform duration-200"
              style={{ transform: `scale(${zoom})` }}
            >
              <div ref={bookRef} className="flipbook-container">
                {pageUrls.map((url, index) => (
                  <div
                    key={index}
                    className="flipbook-page bg-white shadow-lg"
                    data-density={index === 0 || index === pageUrls.length - 1 ? 'hard' : 'soft'}
                  >
                    <img
                      src={url}
                      alt={`Page ${index + 1}`}
                      className="h-full w-full object-contain"
                      loading="lazy"
                    />
                  </div>
                ))}
              </div>
            </div>

            {/* Navigation buttons */}
            <button
              onClick={flipPrev}
              disabled={currentPage === 0}
              className={`absolute left-4 top-1/2 -translate-y-1/2 rounded-full p-3 transition-all ${
                currentPage === 0
                  ? 'cursor-not-allowed opacity-30'
                  : 'bg-white/90 shadow-lg hover:bg-white'
              }`}
              aria-label="Previous page"
            >
              <ChevronLeft className="h-6 w-6" />
            </button>

            <button
              onClick={flipNext}
              disabled={currentPage >= pageUrls.length - 1}
              className={`absolute right-4 top-1/2 -translate-y-1/2 rounded-full p-3 transition-all ${
                currentPage >= pageUrls.length - 1
                  ? 'cursor-not-allowed opacity-30'
                  : 'bg-white/90 shadow-lg hover:bg-white'
              }`}
              aria-label="Next page"
            >
              <ChevronRight className="h-6 w-6" />
            </button>
          </>
        )}
      </div>

      {/* Controls */}
      <div className={`flex items-center justify-center gap-2 px-4 py-3 ${
        isFullscreen ? 'bg-gray-800' : 'bg-gray-100'
      }`}>
        {/* Page indicator */}
        <div className={`flex items-center gap-2 rounded-lg px-3 py-1 ${
          isFullscreen ? 'bg-gray-700 text-white' : 'bg-white text-gray-700'
        }`}>
          <span className="text-sm font-medium">
            {currentPage + 1} / {pageUrls.length}
          </span>
        </div>

        <div className="h-6 w-px bg-gray-300" />

        {/* Zoom controls */}
        <button
          onClick={handleZoomOut}
          disabled={zoom <= 0.5}
          className={`rounded-lg p-2 transition-colors ${
            zoom <= 0.5
              ? 'opacity-30 cursor-not-allowed'
              : isFullscreen
              ? 'bg-gray-700 text-white hover:bg-gray-600'
              : 'bg-white hover:bg-gray-50'
          }`}
          aria-label="Zoom out"
        >
          <ZoomOut className="h-5 w-5" />
        </button>

        <span className={`min-w-[3rem] text-center text-sm ${
          isFullscreen ? 'text-white' : 'text-gray-600'
        }`}>
          {Math.round(zoom * 100)}%
        </span>

        <button
          onClick={handleZoomIn}
          disabled={zoom >= 2}
          className={`rounded-lg p-2 transition-colors ${
            zoom >= 2
              ? 'opacity-30 cursor-not-allowed'
              : isFullscreen
              ? 'bg-gray-700 text-white hover:bg-gray-600'
              : 'bg-white hover:bg-gray-50'
          }`}
          aria-label="Zoom in"
        >
          <ZoomIn className="h-5 w-5" />
        </button>

        <div className="h-6 w-px bg-gray-300" />

        {/* Fullscreen toggle */}
        <button
          onClick={toggleFullscreen}
          className={`rounded-lg p-2 transition-colors ${
            isFullscreen
              ? 'bg-gray-700 text-white hover:bg-gray-600'
              : 'bg-white hover:bg-gray-50'
          }`}
          aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
        >
          {isFullscreen ? (
            <Minimize className="h-5 w-5" />
          ) : (
            <Maximize className="h-5 w-5" />
          )}
        </button>
      </div>
    </div>
  );
}
