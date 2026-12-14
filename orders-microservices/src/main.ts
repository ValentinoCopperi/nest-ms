import { NestFactory } from '@nestjs/core';
import type { NatsConnection } from 'nats';
import { AppModule } from './app.module';
import { MicroserviceOptions, Transport } from '@nestjs/microservices';
import { envs } from './config/envs';
import { HealthService } from './health/health.service';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const nats = app.connectMicroservice<MicroserviceOptions>({
    transport: Transport.NATS,
    options: {
      servers: envs.natsServers,
      waitOnFirstConnect: true,
      maxReconnectAttempts: -1,
    },
  });
  app
    .get(HealthService)
    .setNatsProbe(() => nats.unwrap<NatsConnection>().flush());
  app.enableShutdownHooks();
  await app.listen(envs.healthPort, '0.0.0.0');
  await app.startAllMicroservices();
}
bootstrap();
