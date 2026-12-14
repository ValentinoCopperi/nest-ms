import { Inject, Injectable } from '@nestjs/common';
import { ClientProxy } from '@nestjs/microservices';
import { HealthCheckService, HealthIndicatorService } from '@nestjs/terminus';
import { defer, firstValueFrom, ObservableInput, tap, timeout } from 'rxjs';
import { NATS_SERVERS } from '../config/services';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class HealthService {
  private pingNats?: () => Promise<void>;

  constructor(
    private readonly health: HealthCheckService,
    private readonly indicators: HealthIndicatorService,
    private readonly prisma: PrismaService,
    @Inject(NATS_SERVERS) private readonly productsClient: ClientProxy,
  ) {}

  setNatsProbe(ping: () => Promise<void>) {
    this.pingNats = ping;
  }

  readiness() {
    return this.health.check(this.localChecks());
  }

  dependencies() {
    return this.health.check([
      ...this.localChecks(),
      () => this.checkProducts(),
    ]);
  }

  private localChecks() {
    return [
      () =>
        this.checkDependency('nats', () => {
          if (!this.pingNats) throw new Error('NATS has not started');
          return this.pingNats();
        }),
      () =>
        this.checkDependency('mysql', () => this.prisma.$queryRaw`SELECT 1`),
    ];
  }

  private checkProducts() {
    return this.checkDependency(
      'products',
      () =>
        this.productsClient
          .send<{ status: 'up' | 'down' }>('products.health', {})
          .pipe(
            tap((result: { status: 'up' | 'down' }) => {
              if (result?.status !== 'up')
                throw new Error('Products is unavailable');
            }),
          ),
      2000,
    );
  }

  private async checkDependency<Key extends string>(
    name: Key,
    probe: () => ObservableInput<unknown>,
    timeoutMs = 1000,
  ) {
    const indicator = this.indicators.check(name);
    try {
      await firstValueFrom(defer(probe).pipe(timeout(timeoutMs)));
      return indicator.up();
    } catch {
      return indicator.down();
    }
  }
}
