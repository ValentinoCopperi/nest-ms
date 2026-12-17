import { HttpStatus } from '@nestjs/common';
import { RpcException } from '@nestjs/microservices';
import { randomUUID } from 'node:crypto';

// Keep the base64 payload within the default NATS message limit.
export const maxProductImageBytes = 700 * 1024;
export const maxProductImageBase64Length =
  4 * Math.ceil(maxProductImageBytes / 3);

const pngSignature = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
]);
const jpegSignature = Buffer.from([0xff, 0xd8, 0xff]);

function imageFormat(body: Buffer) {
  if (body.subarray(0, pngSignature.length).equals(pngSignature)) {
    return { contentType: 'image/png', extension: 'png' };
  }
  if (body.subarray(0, jpegSignature.length).equals(jpegSignature)) {
    return { contentType: 'image/jpeg', extension: 'jpg' };
  }
  if (
    body.toString('ascii', 0, 4) === 'RIFF' &&
    body.toString('ascii', 8, 12) === 'WEBP'
  ) {
    return { contentType: 'image/webp', extension: 'webp' };
  }
  throw new RpcException({
    statusCode: HttpStatus.BAD_REQUEST,
    message: 'Image must be JPEG, PNG or WebP',
  });
}

export function prepareProductImage(base64: string) {
  const body = Buffer.from(base64, 'base64');
  if (body.length > maxProductImageBytes) {
    throw new RpcException({
      statusCode: HttpStatus.PAYLOAD_TOO_LARGE,
      message: 'Product image exceeds 700 KiB',
    });
  }
  const { contentType, extension } = imageFormat(body);
  const id = randomUUID();
  return {
    body,
    record: {
      id,
      objectKey: `productos/${id}/original.${extension}`,
      contentType,
      sizeBytes: body.length,
    },
  };
}
