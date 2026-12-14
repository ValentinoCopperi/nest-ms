import { Module } from '@nestjs/common';
import { TerminusModule } from '@nestjs/terminus';
import { NatsModule } from '../nats/nats.module';
import { PrismaModule } from '../prisma/prisma.module';
import { HealthController } from './health.controller';
import { HealthService } from './health.service';

@Module({
  imports: [TerminusModule, PrismaModule, NatsModule],
  controllers: [HealthController],
  providers: [HealthService],
})
export class HealthModule {}
