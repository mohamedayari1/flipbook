import { pdfToPng } from 'pdf-to-png-converter';
import sharp from 'sharp';
import { getStorage } from './storage/index.js';

/**
 * Result of processing a single PDF page
 */
export interface ProcessedPage {
  pageNumber: number;
  url: string;
  width: number;
  height: number;
}

/**
 * Result of processing a PDF file
 */
export interface ProcessedPdf {
  pageCount: number;
  pages: ProcessedPage[];
  thumbnailUrl: string;
}

/**
 * Options for PDF processing
 */
export interface ProcessOptions {
  /** Maximum width for page images (default: 1600) */
  maxWidth?: number;
  /** JPEG quality 1-100 (default: 85) */
  quality?: number;
  /** DPI for rendering (default: 150) */
  dpi?: number;
}

const DEFAULT_OPTIONS: Required<ProcessOptions> = {
  maxWidth: 1600,
  quality: 85,
  dpi: 150,
};

/**
 * Process a PDF file into page images
 *
 * Designed for synchronous processing now, but structured for easy
 * migration to async/queue-based processing later.
 *
 * @param pdfBuffer - PDF file as Buffer
 * @param flipbookId - Unique ID for storage path
 * @param options - Processing options
 * @returns Processed PDF info with page URLs
 */
export async function processPdf(
  pdfBuffer: Buffer,
  flipbookId: string,
  options: ProcessOptions = {}
): Promise<ProcessedPdf> {
  const opts = { ...DEFAULT_OPTIONS, ...options };
  const storage = getStorage();
  const storagePath = `flipbooks/${flipbookId}`;

  // Convert PDF pages to PNG images
  const pngPages = await pdfToPng(pdfBuffer, {
    disableFontFace: false,
    useSystemFonts: true,
    viewportScale: opts.dpi / 72, // PDF default is 72 DPI
  });

  const pages: ProcessedPage[] = [];

  for (let i = 0; i < pngPages.length; i++) {
    const pngPage = pngPages[i];
    const pageNumber = i + 1;

    // Optimize image with sharp: resize if needed, convert to WebP
    let image = sharp(pngPage.content);
    const metadata = await image.metadata();

    // Resize if wider than maxWidth
    if (metadata.width && metadata.width > opts.maxWidth) {
      image = image.resize(opts.maxWidth, null, {
        fit: 'inside',
        withoutEnlargement: true,
      });
    }

    // Convert to WebP for better compression
    const optimizedBuffer = await image
      .webp({ quality: opts.quality })
      .toBuffer();

    // Get final dimensions
    const finalMetadata = await sharp(optimizedBuffer).metadata();

    // Save to storage
    const pagePath = `${storagePath}/page-${String(pageNumber).padStart(3, '0')}.webp`;
    const pageUrl = await storage.save(pagePath, optimizedBuffer, 'image/webp');

    pages.push({
      pageNumber,
      url: pageUrl,
      width: finalMetadata.width || 0,
      height: finalMetadata.height || 0,
    });
  }

  // Generate thumbnail from first page (smaller size)
  const thumbnailBuffer = await sharp(pngPages[0].content)
    .resize(400, null, { fit: 'inside', withoutEnlargement: true })
    .webp({ quality: 80 })
    .toBuffer();

  const thumbnailPath = `${storagePath}/thumbnail.webp`;
  const thumbnailUrl = await storage.save(thumbnailPath, thumbnailBuffer, 'image/webp');

  return {
    pageCount: pages.length,
    pages,
    thumbnailUrl,
  };
}

/**
 * Delete all processed files for a flipbook
 */
export async function deleteFlipbookFiles(flipbookId: string): Promise<void> {
  const storage = getStorage();
  await storage.deleteMany(`flipbooks/${flipbookId}/`);
}
