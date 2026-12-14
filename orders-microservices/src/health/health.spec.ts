import { Test, TestingModule } from '@nestjs/testing';
import { TerminusModule } from '@nestjs/terminus';
import { of } from 'rxjs';
import { NATS_SERVERS } from '../config/services';
import { PrismaService } from '../prisma/prisma.service';
import { HealthController } from './health.controller';
import { HealthService } from './health.service';

describe('Orders health probes', () => {
  const pingNats = jest.fn();
  const queryMysql = jest.fn();
  const send = jest.fn();
  let module: TestingModule;
  let controller: HealthController;

  beforeAll(async () => {
    module = await Test.createTestingModule({
      imports: [TerminusModule.forRoot({ logger: false })],
      controllers: [HealthController],
      providers: [
        HealthService,
        { provide: PrismaService, useValue: { $queryRaw: queryMysql } },
        { provide: NATS_SERVERS, useValue: { send } },
      ],
    }).compile();
    module.get(HealthService).setNatsProbe(pingNats);
    controller = module.get(HealthController);
  });

  afterAll(async () => {
    await module.close();
  });

  beforeEach(() => {
    jest.resetAllMocks();
    pingNats.mockResolvedValue(undefined);
    queryMysql.mockResolvedValue([{ 1: 1 }]);
    send.mockReturnValue(of({ status: 'up' }));
  });

  it('reports liveness without checking dependencies', () => {
    expect(controller.live()).toEqual({ status: 'ok' });
    expect(pingNats).not.toHaveBeenCalled();
    expect(queryMysql).not.toHaveBeenCalled();
    expect(send).not.toHaveBeenCalled();
  });

  it('fails readiness if MySQL or NATS cannot be reached', async () => {
    queryMysql.mockRejectedValueOnce(new Error('database unavailable'));
    await expect(controller.ready()).rejects.toMatchObject({
      status: 503,
      response: {
        details: { nats: { status: 'up' }, mysql: { status: 'down' } },
      },
    });

    pingNats.mockRejectedValueOnce(new Error('broker unavailable'));
    await expect(controller.ready()).rejects.toMatchObject({
      status: 503,
      response: {
        details: { nats: { status: 'down' }, mysql: { status: 'up' } },
      },
    });
  });

  it('reports a catalog outage in diagnostics while Orders remains ready', async () => {
    send.mockReturnValue(of({ status: 'down' }));

    await expect(controller.ready()).resolves.toEqual({ status: 'ok' });
    expect(send).not.toHaveBeenCalled();
    await expect(controller.dependencies()).rejects.toMatchObject({
      status: 503,
      response: { details: { products: { status: 'down' } } },
    });
    expect(send).toHaveBeenCalledWith('products.health', {});
  });
});
