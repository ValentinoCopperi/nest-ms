import {
  HeadObjectCommand,
  S3Client,
  S3ServiceException,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { S3Service } from './s3.service';

jest.mock('../config/envs', () => ({
  envs: {
    awsRegion: 'us-east-1',
    productImagesOriginalsBucket: 'originals-test',
    productImagesThumbnailsBucket: 'thumbnails-test',
  },
}));

jest.mock('@aws-sdk/client-s3', () => ({
  ...jest.requireActual<typeof import('@aws-sdk/client-s3')>(
    '@aws-sdk/client-s3',
  ),
  S3Client: jest.fn(),
}));

jest.mock('@aws-sdk/s3-request-presigner', () => ({ getSignedUrl: jest.fn() }));

describe('S3 thumbnail URLs', () => {
  const send = jest.fn();
  const key = 'productos/image-id/thumb-320.webp';

  beforeEach(() => {
    jest.resetAllMocks();
    jest
      .mocked(S3Client)
      .mockImplementation(() => ({ send }) as unknown as S3Client);
  });

  it('checks the thumbnail bucket before signing a URL', async () => {
    send.mockResolvedValue({});
    jest
      .mocked(getSignedUrl)
      .mockResolvedValue('https://example.test/thumb-320.webp');

    await expect(new S3Service().thumbnailDownloadUrl(key)).resolves.toBe(
      'https://example.test/thumb-320.webp',
    );
    expect(send.mock.calls[0][0]).toBeInstanceOf(HeadObjectCommand);
    expect(send.mock.calls[0][0].input).toEqual({
      Bucket: 'thumbnails-test',
      Key: key,
    });
    expect(getSignedUrl).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        input: { Bucket: 'thumbnails-test', Key: key },
      }),
      { expiresIn: 300 },
    );
  });

  it.each([403, 404])(
    'omits a thumbnail URL when S3 returns %s',
    async (status) => {
      send.mockRejectedValue(
        new S3ServiceException({
          name: 'Thumbnail unavailable',
          $fault: 'client',
          $metadata: { httpStatusCode: status },
        }),
      );

      await expect(
        new S3Service().thumbnailDownloadUrl(key),
      ).resolves.toBeUndefined();
      expect(getSignedUrl).not.toHaveBeenCalled();
    },
  );
});
