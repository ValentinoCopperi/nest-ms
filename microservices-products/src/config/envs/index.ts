import 'dotenv/config';
import * as joi from 'joi';

interface EnvVars {
  NATS_SERVERS: string[];
  HEALTH_PORT: number;
  AWS_REGION?: string;
  PRODUCT_IMAGES_ORIGINALS_BUCKET?: string;
  PRODUCT_IMAGES_THUMBNAILS_BUCKET?: string;
}

const envsSchema = joi
  .object({
    NATS_SERVERS: joi.array().items(joi.string()).required(),
    HEALTH_PORT: joi.number().port().min(1).default(3001),
    AWS_REGION: joi.string().trim().empty(''),
    PRODUCT_IMAGES_ORIGINALS_BUCKET: joi.string().trim().empty(''),
    PRODUCT_IMAGES_THUMBNAILS_BUCKET: joi.string().trim().empty(''),
  })
  .with('PRODUCT_IMAGES_ORIGINALS_BUCKET', 'AWS_REGION')
  .with('PRODUCT_IMAGES_THUMBNAILS_BUCKET', 'PRODUCT_IMAGES_ORIGINALS_BUCKET')
  .unknown(true);

const { error, value } = envsSchema.validate({
  ...process.env,
  NATS_SERVERS: process.env.NATS_SERVERS!.split(','),
});

if (error) {
  throw new Error(`Config validation error: ${error.message}`);
}

const envVars: EnvVars = value;

export const envs = {
  natsServers: envVars.NATS_SERVERS,
  healthPort: envVars.HEALTH_PORT,
  awsRegion: envVars.AWS_REGION,
  productImagesOriginalsBucket: envVars.PRODUCT_IMAGES_ORIGINALS_BUCKET,
  productImagesThumbnailsBucket: envVars.PRODUCT_IMAGES_THUMBNAILS_BUCKET,
};
