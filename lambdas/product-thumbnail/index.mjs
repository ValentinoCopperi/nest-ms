import { GetObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import sharp from 'sharp';

const s3 = new S3Client({});
const thumbnailWidth = 320;
const maxOriginalBytes = 5 * 1024 * 1024;
const maxOriginalPixels = 25_000_000;
const originalKeyPattern = /^productos\/([0-9a-f-]{36})\/original\.(jpg|png|webp)$/;

export async function handler(event) {
  if (event?.Event === 's3:TestEvent') {
    return;
  }
  if (!Array.isArray(event?.Records)) {
    throw new Error('Expected S3 event records');
  }

  const thumbnailsBucket = process.env.THUMBNAILS_BUCKET;
  if (!thumbnailsBucket) {
    throw new Error('THUMBNAILS_BUCKET is required');
  }

  for (const { s3: object } of event.Records) {
    const sourceBucket = object?.bucket?.name;
    const encodedKey = object?.object?.key;
    if (!sourceBucket || typeof encodedKey !== 'string') {
      throw new Error('S3 event record is missing a bucket or object key');
    }

    const sourceKey = decodeURIComponent(encodedKey.replace(/\+/g, ' '));
    const original = originalKeyPattern.exec(sourceKey);
    if (!original) {
      continue;
    }

    const [, imageId] = original;
    const thumbnailKey = `productos/${imageId}/thumb-${thumbnailWidth}.webp`;
    const image = await readOriginal(sourceBucket, sourceKey);
    const thumbnail = await sharp(image, { limitInputPixels: maxOriginalPixels })
      .autoOrient()
      .resize({ width: thumbnailWidth, withoutEnlargement: true })
      .webp({ quality: 80 })
      .toBuffer();

    await s3.send(
      new PutObjectCommand({
        Bucket: thumbnailsBucket,
        Key: thumbnailKey,
        Body: thumbnail,
        ContentType: 'image/webp',
      }),
    );

    console.log(JSON.stringify({ imageId, sourceKey, thumbnailKey, sizeBytes: thumbnail.length }));
  }
}

async function readOriginal(bucket, key) {
  const { Body, ContentLength } = await s3.send(
    new GetObjectCommand({ Bucket: bucket, Key: key }),
  );

  if (!Body) {
    throw new Error(`S3 returned an empty body for ${key}`);
  }
  if (ContentLength > maxOriginalBytes) {
    Body.destroy();
    throw new Error(`Original image exceeds 5 MiB: ${key}`);
  }

  return Body.transformToByteArray();
}
