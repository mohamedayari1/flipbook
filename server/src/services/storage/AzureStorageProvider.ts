import type { StorageProvider } from './StorageProvider.js';
import { env } from '../../config/env.js';

/**
 * Azure Blob Storage provider
 * TODO: Implement when ready to deploy to Azure
 */
export class AzureStorageProvider implements StorageProvider {
  private accountName: string;
  private containerName: string;
  private cdnBaseUrl: string;

  constructor() {
    this.accountName = env.azure.storageAccount;
    this.containerName = 'flipbooks'; // Or from env
    this.cdnBaseUrl = env.azure.cdnBaseUrl;

    if (!this.accountName) {
      throw new Error('Azure storage account not configured');
    }
  }

  async save(path: string, data: Buffer, contentType: string): Promise<string> {
    // TODO: Implement Azure Blob upload
    // const blobServiceClient = BlobServiceClient.fromConnectionString(...);
    // const containerClient = blobServiceClient.getContainerClient(this.containerName);
    // const blockBlobClient = containerClient.getBlockBlobClient(path);
    // await blockBlobClient.upload(data, data.length, { blobHTTPHeaders: { blobContentType: contentType } });

    throw new Error('Azure storage not implemented yet');
  }

  async delete(path: string): Promise<void> {
    // TODO: Implement Azure Blob delete
    throw new Error('Azure storage not implemented yet');
  }

  async deleteMany(prefix: string): Promise<void> {
    // TODO: Implement Azure Blob delete by prefix
    throw new Error('Azure storage not implemented yet');
  }

  getUrl(path: string): string {
    if (this.cdnBaseUrl) {
      return `${this.cdnBaseUrl}/${path}`;
    }
    return `https://${this.accountName}.blob.core.windows.net/${this.containerName}/${path}`;
  }

  async exists(path: string): Promise<boolean> {
    // TODO: Implement Azure Blob exists check
    throw new Error('Azure storage not implemented yet');
  }
}
