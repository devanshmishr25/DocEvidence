import {
  DeleteObjectCommand,
  GetObjectCommand,
  HeadBucketCommand,
  CreateBucketCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { Readable } from 'node:stream';
import { env } from './env';

export interface StorageProvider {
  putObject(params: { key: string; body: Buffer; contentType: string }): Promise<void>;
  getObjectBuffer(key: string): Promise<Buffer>;
  deleteObject(key: string): Promise<void>;
  healthCheck(): Promise<boolean>;
}

export class MinioStorageProvider implements StorageProvider {
  private readonly client: S3Client;
  private readonly bucket: string;
  private bucketEnsured = false;

  constructor() {
    const protocol = env.MINIO_USE_SSL ? 'https' : 'http';
    const customEndpoint = env.S3_ENDPOINT?.trim().replace(/\/+$/, '');
    this.bucket = env.MINIO_BUCKET;
    this.client = new S3Client({
      region: env.S3_REGION,
      endpoint: customEndpoint || `${protocol}://${env.MINIO_ENDPOINT}:${env.MINIO_PORT}`,
      forcePathStyle: env.S3_FORCE_PATH_STYLE,
      credentials: {
        accessKeyId: env.MINIO_ACCESS_KEY,
        secretAccessKey: env.MINIO_SECRET_KEY,
      },
    });
  }

  private async ensureBucket(): Promise<void> {
    if (this.bucketEnsured) return;
    try {
      await this.client.send(new HeadBucketCommand({ Bucket: this.bucket }));
      this.bucketEnsured = true;
    } catch {
      try {
        await this.client.send(new CreateBucketCommand({ Bucket: this.bucket }));
        this.bucketEnsured = true;
      } catch (err) {
        const errName = err instanceof Error ? err.name : '';
        if (errName === 'BucketAlreadyOwnedByYou' || errName === 'BucketAlreadyExists') {
          this.bucketEnsured = true;
          return;
        }
        throw err;
      }
    }
  }

  async putObject(params: { key: string; body: Buffer; contentType: string }): Promise<void> {
    await this.ensureBucket();
    await this.client.send(
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: params.key,
        Body: params.body,
        ContentType: params.contentType,
      }),
    );
  }

  async getObjectBuffer(key: string): Promise<Buffer> {
    const res = await this.client.send(
      new GetObjectCommand({
        Bucket: this.bucket,
        Key: key,
      }),
    );
    if (!res.Body) {
      throw new Error(`Object body empty for key ${key}`);
    }
    const stream = res.Body as Readable;
    const chunks: Buffer[] = [];
    for await (const chunk of stream) {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
    }
    return Buffer.concat(chunks);
  }

  async deleteObject(key: string): Promise<void> {
    await this.client.send(
      new DeleteObjectCommand({
        Bucket: this.bucket,
        Key: key,
      }),
    );
  }

  async healthCheck(): Promise<boolean> {
    try {
      await this.client.send(
        new HeadBucketCommand({ Bucket: this.bucket }),
        { abortSignal: AbortSignal.timeout(2500) },
      );
      return true;
    } catch {
      return false;
    }
  }
}

export class InMemoryStorageProvider implements StorageProvider {
  private readonly store = new Map<string, { body: Buffer; contentType: string }>();

  async putObject(params: { key: string; body: Buffer; contentType: string }): Promise<void> {
    this.store.set(params.key, { body: Buffer.from(params.body), contentType: params.contentType });
  }

  async getObjectBuffer(key: string): Promise<Buffer> {
    const entry = this.store.get(key);
    if (!entry) throw new Error(`Object not found: ${key}`);
    return entry.body;
  }

  async deleteObject(key: string): Promise<void> {
    this.store.delete(key);
  }

  async healthCheck(): Promise<boolean> {
    return true;
  }
}

let activeStorage: StorageProvider = new MinioStorageProvider();

export function getStorageProvider(): StorageProvider {
  return activeStorage;
}

export function setStorageProvider(provider: StorageProvider): void {
  activeStorage = provider;
}
