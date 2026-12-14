import { Module } from '@nestjs/common';
import { envs } from '../config/envs';
import { NatsModule } from '../nats/nats.module';
import { HealthController } from './health.controller';
import { HEALTH_ENDPOINTS, HealthService } from './health.service';

@Module({
  imports: [NatsModule],
  controllers: [HealthController],
  providers: [
    HealthService,
    { provide: HEALTH_ENDPOINTS, useValue: envs.healthEndpoints },
  ],
})
export class HealthModule {}
