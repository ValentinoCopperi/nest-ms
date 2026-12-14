import { Injectable } from '@nestjs/common';
import { HealthCheckService, HealthIndicatorService } from '@nestjs/terminus';
import { defer, firstValueFrom, timeout } from 'rxjs';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class HealthService {
  private pingNats?: () => Promise<void>;

  constructor(
    private readonly health: HealthCheckService,
    private readonly indicators: HealthIndicatorService,
    private readonly prisma: PrismaService,
  ) {}

  setNatsProbe(ping: () => Promise<void>) {
    this.pingNats = ping;
  }

  dependencies() {
    return this.health.check([() => this.checkNats(), () => this.checkMysql()]);
  }

  checkMysql() {
    return this.checkDependency('mysql', () => this.prisma.$queryRaw`SELECT 1`);
  }

  private checkNats() {
    return this.checkDependency('nats', () => {
      if (!this.pingNats) throw new Error('NATS has not started');
      return this.pingNats();
    });
  }

  private async checkDependency<Key extends string>(
    name: Key,
    probe: () => Promise<unknown>,
  ) {
    const indicator = this.indicators.check(name);
    try {
      await firstValueFrom(defer(probe).pipe(timeout(1000)));
      return indicator.up();
    } catch {
      return indicator.down();
    }
  }
}
