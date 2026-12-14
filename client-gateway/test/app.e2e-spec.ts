import { INestApplication, ValidationPipe } from '@nestjs/common';
import { EmptyResponseException } from '@nestjs/microservices/errors/empty-response.exception';
import { OpenAPIObject } from '@nestjs/swagger';
import { Test } from '@nestjs/testing';
import { defer, of, throwError } from 'rxjs';
import request from 'supertest';
import { App } from 'supertest/types';
import { RpcCustomExeptionFilter } from '../src/common/exceptions/rpc-exeption.filter';
import { NATS_SERVERS } from '../src/config/services';
import { HealthController } from '../src/health/health.controller';
import { HEALTH_ENDPOINTS, HealthService } from '../src/health/health.service';
import { OrdersController } from '../src/orders/orders.controller';
import { ProductsController } from '../src/products/products.controller';
import { setupSwagger } from '../src/swagger';

describe('Gateway OpenAPI', () => {
  let app: INestApplication<App>;
  const send = jest.fn();
  const connect = jest.fn().mockResolvedValue(undefined);
  const flush = jest.fn().mockResolvedValue(undefined);
  const endpoints = {
    orders: 'http://orders-ms:3002',
    products: 'http://products-ms:3001',
  };

  beforeAll(async () => {
    const moduleFixture = await Test.createTestingModule({
      controllers: [OrdersController, ProductsController, HealthController],
      providers: [
        HealthService,
        { provide: HEALTH_ENDPOINTS, useValue: endpoints },
        {
          provide: NATS_SERVERS,
          useValue: { send, connect, unwrap: () => ({ flush }) },
        },
      ],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('api');
    app.useGlobalFilters(new RpcCustomExeptionFilter());
    app.useGlobalPipes(
      new ValidationPipe({
        transform: true,
        whitelist: true,
        forbidNonWhitelisted: true,
      }),
    );
    setupSwagger(app);
    await app.listen(0, '127.0.0.1');
  });

  afterAll(async () => {
    await app?.close();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('serves Swagger UI under /api/docs', () => {
    return request(app.getHttpServer())
      .get('/api/docs')
      .expect(200)
      .expect('Content-Type', /html/)
      .expect(/Swagger UI/);
  });

  it('documents every gateway operation and its update schemas', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/docs-json')
      .expect(200)
      .expect('Content-Type', /json/);
    const spec = response.body as OpenAPIObject;

    const operations = Object.fromEntries(
      Object.entries(spec.paths).map(([path, methods]) => [
        path,
        Object.keys(methods).sort(),
      ]),
    );
    expect(operations).toEqual({
      '/api/health/dependencies': ['get'],
      '/api/health/live': ['get'],
      '/api/health/ready': ['get'],
      '/api/orders': ['get', 'post'],
      '/api/orders/{uuid}': ['delete', 'get', 'put'],
      '/api/products': ['get', 'post'],
      '/api/products/health': ['get'],
      '/api/products/validate': ['post'],
      '/api/products/{id}': ['delete', 'get', 'put'],
    });

    expect(spec.paths['/api/products/{id}'].put?.parameters).toEqual([
      expect.objectContaining({
        name: 'id',
        in: 'path',
        required: true,
        schema: expect.objectContaining({ type: 'integer', minimum: 1 }),
      }),
    ]);
    expect(spec.components?.schemas?.UpdateProductDto).toMatchObject({
      properties: {
        slug: { type: 'string' },
        price: { type: 'number' },
      },
    });
    expect(spec.components?.schemas?.UpdateOrderDto).toMatchObject({
      properties: {
        items: { type: 'array', minItems: 1 },
        status: { allOf: [{ $ref: '#/components/schemas/OrderStatus' }] },
      },
    });
    expect(spec.components?.schemas?.OrderStatus).toMatchObject({
      enum: ['PENDING', 'DELIVERED', 'CANCELLED', 'PAID'],
    });
    expect(spec.paths['/api/products/{id}'].delete?.responses['204']).toEqual({
      description: 'Producto eliminado.',
    });
    expect(spec.paths['/api/health/ready'].get?.responses['503']).toBeDefined();
    expect(
      spec.paths['/api/health/dependencies'].get?.responses['503'],
    ).toBeDefined();
  });

  it('keeps liveness independent from readiness when NATS fails', async () => {
    const server = app.getHttpServer();
    await request(server)
      .get('/api/health/ready')
      .expect(200, { status: 'ok', nats: 'up' });

    flush.mockRejectedValueOnce(new Error('NATS unavailable'));
    await request(server)
      .get('/api/health/ready')
      .expect(503, { status: 'error', nats: 'down' });
    await request(server).get('/api/health/live').expect(200, { status: 'ok' });
  });

  it('reports each service when Products is down and keeps the Gateway ready', async () => {
    const fetchProbe = jest
      .spyOn(globalThis, 'fetch')
      .mockImplementation((url) => {
        if (String(url) === `${endpoints.orders}/health/dependencies`) {
          return Promise.resolve(
            Response.json(
              {
                status: 'error',
                details: {
                  nats: { status: 'up' },
                  mysql: { status: 'up' },
                  products: { status: 'down' },
                },
              },
              { status: 503 },
            ),
          );
        }
        expect(String(url)).toBe(`${endpoints.products}/health/dependencies`);
        return Promise.resolve(
          Response.json(
            {
              status: 'error',
              details: {
                nats: { status: 'up' },
                mysql: {
                  status: 'down',
                  message: 'Internal connection details',
                },
              },
            },
            { status: 503 },
          ),
        );
      });

    const server = app.getHttpServer();
    await request(server)
      .get('/api/health/dependencies')
      .expect(503, {
        status: 'error',
        orders: {
          status: 'down',
          checks: { nats: 'up', mysql: 'up', products: 'down' },
        },
        products: { status: 'down', checks: { nats: 'up', mysql: 'down' } },
      });
    expect(fetchProbe).toHaveBeenCalledTimes(2);

    await request(server)
      .get('/api/health/ready')
      .expect(200, { status: 'ok', nats: 'up' });
  });

  it('keeps null and invalid nested values rejected by the documented PUT DTOs', async () => {
    const server = app.getHttpServer();
    await request(server)
      .put('/api/products/1')
      .send({ price: null })
      .expect(400);
    await request(server)
      .put('/api/orders/90e0f072-bf94-4b5f-9e74-2ef4eda5c636')
      .send({ items: [{ productId: 1, quantity: 0 }] })
      .expect(400);
  });

  it('serves the YAML contract', () => {
    return request(app.getHttpServer())
      .get('/api/docs-yaml')
      .expect(200)
      .expect(/^openapi:/m);
  });

  it('retries a Products list when a subscriber becomes available', async () => {
    const products = [{ id: 1, slug: 'demo' }];
    const attempt = jest
      .fn()
      .mockReturnValueOnce(
        throwError(() => new EmptyResponseException('findAllProducts')),
      )
      .mockReturnValueOnce(of(products));
    send.mockReturnValueOnce(defer(attempt));

    await request(app.getHttpServer())
      .get('/api/products')
      .expect(200, products);

    expect(attempt).toHaveBeenCalledTimes(2);
  });

  it('returns 503 without retrying order creation when no subscriber is available', async () => {
    const attempt = jest.fn(() =>
      throwError(() => new EmptyResponseException('createOrder')),
    );
    send.mockReturnValueOnce(defer(attempt));

    const response = await request(app.getHttpServer())
      .post('/api/orders')
      .send({ items: [{ productId: 1, quantity: 1 }] })
      .expect(503);

    expect(response.body.message).toBe('Orders microservice is unavailable');
    expect(attempt).toHaveBeenCalledTimes(1);
  });
});
