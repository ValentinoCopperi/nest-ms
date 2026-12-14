import 'dotenv/config';
import * as joi from 'joi';

interface EnvVars {
  DATABASE_URL: string;

  NATS_SERVERS: string[];
  HEALTH_PORT: number;
}

const envsSchema = joi
  .object({
    DATABASE_URL: joi.string().required(),
    NATS_SERVERS: joi.array().items(joi.string()).required(),
    HEALTH_PORT: joi.number().port().min(1).default(3002),
  })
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
  SdatabaseUrl: envVars.DATABASE_URL,
  natsServers: envVars.NATS_SERVERS,
  healthPort: envVars.HEALTH_PORT,
};
