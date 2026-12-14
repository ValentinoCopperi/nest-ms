import { Controller, Get } from '@nestjs/common';
import { HealthCheck } from '@nestjs/terminus';
import { HealthService } from './health.service';

@Controller('health')
export class HealthController {
  constructor(private readonly health: HealthService) {}

  @Get('live')
  live() {
    return { status: 'ok' };
  }

  @Get('ready')
  @HealthCheck()
  async ready() {
    await this.health.readiness();
    return { status: 'ok' };
  }

  @Get('dependencies')
  @HealthCheck()
  dependencies() {
    return this.health.dependencies();
  }
}
