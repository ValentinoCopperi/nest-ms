import { Inject, Injectable } from '@nestjs/common';
import { ClientProxy } from '@nestjs/microservices';
import type { NatsConnection } from 'nats';
import { defer, firstValueFrom, timeout } from 'rxjs';
import { NATS_SERVERS } from '../config/services';
import type {
  DependenciesResponseDto,
  ReadinessResponseDto,
  ServiceHealthDto,
} from './health-response.dto';

export const HEALTH_ENDPOINTS = Symbol('HEALTH_ENDPOINTS');

interface HealthEndpoints {
  orders: string;
  products: string;
  customers: string;
}

const NATS_TIMEOUT_MS = 1000;
const SERVICE_TIMEOUT_MS = 3000;

@Injectable()
export class HealthService {
  constructor(
    @Inject(NATS_SERVERS) private readonly nats: ClientProxy,
    @Inject(HEALTH_ENDPOINTS) private readonly endpoints: HealthEndpoints,
  ) {}

  async readiness(): Promise<ReadinessResponseDto> {
    try {
      await firstValueFrom(
        defer(async () => {
          await this.nats.connect();
          await this.nats.unwrap<NatsConnection>().flush();
        }).pipe(timeout(NATS_TIMEOUT_MS)),
      );
      return { status: 'ok', nats: 'up' };
    } catch {
      return { status: 'error', nats: 'down' };
    }
  }

  async dependencies(): Promise<DependenciesResponseDto> {
    const [orders, products, customers] = await Promise.all([
      this.checkService(this.endpoints.orders, ['nats', 'mysql', 'products']),
      this.checkService(this.endpoints.products, ['nats', 'mysql']),
      this.checkService(this.endpoints.customers, ['nats', 'mysql']),
    ]);

    return {
      status: [orders, products, customers].every(
        ({ status }) => status === 'up',
      )
        ? 'ok'
        : 'error',
      orders,
      products,
      customers,
    };
  }

  private async checkService(
    origin: string,
    expectedChecks: string[],
  ): Promise<ServiceHealthDto> {
    try {
      const result = await fetch(new URL('/health/dependencies', origin), {
        signal: AbortSignal.timeout(SERVICE_TIMEOUT_MS),
        redirect: 'error',
      });
      const body: unknown = await result.json();
      if (!isRecord(body) || !isRecord(body.details)) {
        return { status: 'down' };
      }

      const checks: NonNullable<ServiceHealthDto['checks']> = {};
      for (const name of expectedChecks) {
        const detail = body.details[name];
        checks[name] =
          isRecord(detail) && detail.status === 'up' ? 'up' : 'down';
      }

      const healthy =
        result.ok &&
        body.status === 'ok' &&
        Object.values(checks).every((check) => check === 'up');
      return { status: healthy ? 'up' : 'down', checks };
    } catch {
      return { status: 'down' };
    }
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
