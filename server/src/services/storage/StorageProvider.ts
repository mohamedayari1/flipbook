/**
 * Storage provider interface
 * Abstracts file storage operations for easy switching between local/Azure/S3
 */
export interface StorageProvider {
  /**
   * Save a file to storage
   * @param path - Relative path within storage (e.g., "flipbooks/123/page-1.webp")
   * @param data - File data as Buffer
   * @param contentType - MIME type
   * @returns Public URL to access the file
   */
  save(path: string, data: Buffer, contentType: string): Promise<string>;

  /**
   * Delete a file from storage
   * @param path - Relative path within storage
   */
  delete(path: string): Promise<void>;

  /**
   * Delete all files under a path prefix
   * @param prefix - Path prefix (e.g., "flipbooks/123/")
   */
  deleteMany(prefix: string): Promise<void>;

  /**
   * Get a public URL for a file
   * @param path - Relative path within storage
   * @returns Public URL
   */
  getUrl(path: string): string;

  /**
   * Check if a file exists
   * @param path - Relative path within storage
   */
  exists(path: string): Promise<boolean>;
}
