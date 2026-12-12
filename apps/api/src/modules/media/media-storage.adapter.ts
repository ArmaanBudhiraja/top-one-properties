import { Injectable, NotFoundException } from '@nestjs/common';
import * as fs from 'fs';
import * as path from 'path';
import { Readable } from 'stream';

export const MEDIA_STORAGE_ADAPTER = Symbol('MEDIA_STORAGE_ADAPTER');

export interface MediaStorageAdapter {
  saveBuffer(storageKey: string, buffer: Buffer): Promise<void>;
  deleteObject(storageKey: string): Promise<void>;
  createReadStream(storageKey: string): Promise<Readable>;
}

/**
 * Future S3/R2 adapter configuration contract (deferred until cloud object storage phase).
 */
export interface S3StorageConfig {
  bucket: string;
  region: string;
  endpoint?: string;
  accessKeyId: string;
  secretAccessKey: string;
}

@Injectable()
export class LocalMediaStorageAdapter implements MediaStorageAdapter {
  private readonly rootDir: string;

  constructor() {
    this.rootDir = path.resolve(process.cwd(), 'uploads');
  }

  private resolveSafePath(storageKey: string): string {
    const normalizedKey = storageKey.replace(/^\/+/, '');
    const resolved = path.resolve(this.rootDir, normalizedKey);
    if (!resolved.startsWith(this.rootDir + path.sep)) {
      throw new Error('Unsafe storage key path traversal attempt blocked.');
    }
    return resolved;
  }

  async saveBuffer(storageKey: string, buffer: Buffer): Promise<void> {
    const fullPath = this.resolveSafePath(storageKey);
    await fs.promises.mkdir(path.dirname(fullPath), { recursive: true });
    await fs.promises.writeFile(fullPath, buffer, { mode: 0o640 });
  }

  async deleteObject(storageKey: string): Promise<void> {
    if (!storageKey.startsWith('properties/')) {
      return;
    }
    const fullPath = this.resolveSafePath(storageKey);
    try {
      await fs.promises.unlink(fullPath);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') {
        throw error;
      }
    }
  }

  async createReadStream(storageKey: string): Promise<Readable> {
    const fullPath = this.resolveSafePath(storageKey);
    try {
      await fs.promises.access(fullPath, fs.constants.R_OK);
    } catch {
      throw new NotFoundException('Media file not found.');
    }
    return fs.createReadStream(fullPath);
  }
}

