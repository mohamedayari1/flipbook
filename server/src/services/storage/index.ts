import type { StorageProvider } from './StorageProvider.js';
import { LocalStorageProvider } from './LocalStorageProvider.js';
import { AzureStorageProvider } from './AzureStorageProvider.js';
import { env } from '../../config/env.js';

export type { StorageProvider } from './StorageProvider.js';
export { LocalStorageProvider } from './LocalStorageProvider.js';
export { AzureStorageProvider } from './AzureStorageProvider.js';

/**
 * Get the configured storage provider
 */
export function getStorageProvider(): StorageProvider {
  switch (env.storage.provider) {
    case 'azure':
      return new AzureStorageProvider();
    case 'local':
    default:
      return new LocalStorageProvider();
  }
}

// Singleton instance
let storageInstance: StorageProvider | null = null;

/**
 * Get the storage provider singleton
 */
export function getStorage(): StorageProvider {
  if (!storageInstance) {
    storageInstance = getStorageProvider();
  }
  return storageInstance;
}
