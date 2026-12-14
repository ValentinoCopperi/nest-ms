import 'dotenv/config';
import * as joi from 'joi';

interface EnvVars {
  PORT: number;

  // PRODUCTS_MICROSERVICES_HOST: string;
  // PRODUCTS_MICROSERVICES_PORT: number;

  // ORDERS_MICROSERVICES_HOST: string;
  // ORDERS_MICROSERVICES_PORT: number;

  NATS_SERVERS: string[];
  ORDERS_HEALTH_URL: string;
  PRODUCTS_HEALTH_URL: string;
  CUSTOMERS_HEALTH_URL: string;
}

const envsSchema = joi
  .object({
    PORT: joi.number().required(),
    // PRODUCTS_MICROSERVICES_HOST: joi.string().required(),
    // PRODUCTS_MICROSERVICES_PORT: joi.number().required(),
    // ORDERS_MICROSERVICES_HOST: joi.string().required(),
    // ORDERS_MICROSERVICES_PORT: joi.number().required(),
    NATS_SERVERS: joi.array().items(joi.string()).required(),
    ORDERS_HEALTH_URL: joi
      .string()
      .uri({ scheme: ['http', 'https'] })
      .default('http://127.0.0.1:3002'),
    CUSTOMERS_HEALTH_URL: joi
      .string()
      .uri({ scheme: ['http', 'https'] })
      .default('http://127.0.0.1:3003'),
    PRODUCTS_HEALTH_URL: joi
      .string()
      .uri({ scheme: ['http', 'https'] })
      .default('http://127.0.0.1:3001'),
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
  port: envVars.PORT,

  // productsMicroservicesHost: envVars.PRODUCTS_MICROSERVICES_HOST,
  // productsMicroservicesPort: envVars.PRODUCTS_MICROSERVICES_PORT,

  // ordersMicroservicesHost : envVars.ORDERS_MICROSERVICES_HOST,
  // ordersMicroservicesPort : envVars.ORDERS_MICROSERVICES_PORT,

  natsServers: envVars.NATS_SERVERS,
  healthEndpoints: {
    orders: envVars.ORDERS_HEALTH_URL,
    products: envVars.PRODUCTS_HEALTH_URL,
    customers: envVars.CUSTOMERS_HEALTH_URL,
  },
};
