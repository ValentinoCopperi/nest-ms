import {
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
  S3ServiceException,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import {
  HttpStatus,
  Injectable,
  Logger,
  OnModuleDestroy,
} from '@nestjs/common';
import { RpcException } from '@nestjs/microservices';
import { envs } from '../config/envs';

const downloadTtlSeconds = 300;

@Injectable()
export class S3Service implements OnModuleDestroy {
  private readonly logger = new Logger(S3Service.name);
  private readonly bucket = envs.productImagesOriginalsBucket;
  private readonly thumbnailsBucket = envs.productImagesThumbnailsBucket;
  private readonly client = this.bucket
    ? new S3Client({ region: envs.awsRegion, maxAttempts: 2 })
    : undefined;

  async putObject(key: string, body: Buffer, contentType: string) {
    const { client, bucket } = this.connection();
    try {
      await client.send(
        new PutObjectCommand({
          Bucket: bucket,
          Key: key,
          Body: body,
          ContentType: contentType,
        }),
        { abortSignal: AbortSignal.timeout(8000) },
      );
    } catch (error) {
      this.storageError('upload product image', error);
    }
  }

  async downloadUrl(key: string) {
    const { client, bucket } = this.connection();
    try {
      return await this.signDownload(client, bucket, key);
    } catch (error) {
      this.storageError('sign product image URL', error);
    }
  }

  async thumbnailDownloadUrl(key: string): Promise<string | undefined> {
    const { client, thumbnailsBucket: bucket } = this;
    if (!client || !bucket) {
      return undefined;
    }

    try {
      await client.send(new HeadObjectCommand({ Bucket: bucket, Key: key }), {
        abortSignal: AbortSignal.timeout(1000),
      });
      return await this.signDownload(client, bucket, key);
    } catch (error) {
      const status =
        error instanceof S3ServiceException
          ? error.$metadata.httpStatusCode
          : undefined;
      // S3 can return 403 for an absent object if the caller lacks ListBucket.
      if (status !== HttpStatus.NOT_FOUND && status !== HttpStatus.FORBIDDEN) {
        this.logger.warn(
          `Thumbnail lookup failed for ${key}: ${error instanceof Error ? error.name : 'unknown error'}`,
        );
      }
      return undefined;
    }
  }

  async deleteObject(key: string) {
    const { client, bucket } = this.connection();
    await client.send(new DeleteObjectCommand({ Bucket: bucket, Key: key }), {
      abortSignal: AbortSignal.timeout(2500),
    });
  }

  onModuleDestroy() {
    this.client?.destroy();
  }

  private connection() {
    if (!this.client || !this.bucket) {
      throw new RpcException({
        statusCode: HttpStatus.SERVICE_UNAVAILABLE,
        message: 'Product image storage is not configured',
      });
    }
    return { client: this.client, bucket: this.bucket };
  }

  private signDownload(client: S3Client, bucket: string, key: string) {
    return getSignedUrl(
      client,
      new GetObjectCommand({ Bucket: bucket, Key: key }),
      { expiresIn: downloadTtlSeconds },
    );
  }

  private storageError(operation: string, error: unknown): never {
    this.logger.error(
      operation,
      error instanceof Error ? error.name : undefined,
    );
    throw new RpcException({
      statusCode: HttpStatus.SERVICE_UNAVAILABLE,
      message: 'Product image storage is unavailable',
    });
  }
}
