import { Controller, Get } from '@nestjs/common';
import { MessagePattern } from '@nestjs/microservices';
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
    await this.health.dependencies();
    return { status: 'ok' };
  }

  @Get('dependencies')
  @HealthCheck()
  dependencies() {
    return this.health.dependencies();
  }

  @MessagePattern('products.health')
  async catalogHealth() {
    const { mysql } = await this.health.checkMysql();
    return { status: mysql.status };
  }
}
