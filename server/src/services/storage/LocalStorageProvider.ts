import { mkdir, writeFile, unlink, readdir, rm, access } from 'fs/promises';
import { join, dirname } from 'path';
import type { StorageProvider } from './StorageProvider.js';
import { env } from '../../config/env.js';

/**
 * Local filesystem storage provider
 * Stores files in a local directory, serves via Express static middleware
 */
export class LocalStorageProvider implements StorageProvider {
  private basePath: string;
  private baseUrl: string;

  constructor(basePath?: string) {
    this.basePath = basePath || env.storage.localPath;
    // Files are served from /uploads/* via Express static middleware
    this.baseUrl = '/uploads';
  }

  async save(path: string, data: Buffer, _contentType: string): Promise<string> {
    const fullPath = join(this.basePath, path);

    // Ensure directory exists
    await mkdir(dirname(fullPath), { recursive: true });

    // Write file
    await writeFile(fullPath, data);

    return this.getUrl(path);
  }

  async delete(path: string): Promise<void> {
    const fullPath = join(this.basePath, path);
    try {
      await unlink(fullPath);
    } catch (error: any) {
      // Ignore if file doesn't exist
      if (error.code !== 'ENOENT') {
        throw error;
      }
    }
  }

  async deleteMany(prefix: string): Promise<void> {
    const fullPath = join(this.basePath, prefix);
    try {
      await rm(fullPath, { recursive: true, force: true });
    } catch (error: any) {
      // Ignore if directory doesn't exist
      if (error.code !== 'ENOENT') {
        throw error;
      }
    }
  }

  getUrl(path: string): string {
    return `${this.baseUrl}/${path}`;
  }

  async exists(path: string): Promise<boolean> {
    const fullPath = join(this.basePath, path);
    try {
      await access(fullPath);
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Get the absolute filesystem path for a file
   * Useful for serving files or debugging
   */
  getAbsolutePath(path: string): string {
    return join(this.basePath, path);
  }
}
