import { INestApplication, ValidationPipe } from '@nestjs/common';
import { EmptyResponseException } from '@nestjs/microservices/errors/empty-response.exception';
import { OpenAPIObject } from '@nestjs/swagger';
import { Test } from '@nestjs/testing';
import { defer, of, throwError } from 'rxjs';
import request from 'supertest';
import { App } from 'supertest/types';
import { RpcCustomExeptionFilter } from '../src/common/exceptions/rpc-exeption.filter';
import { NATS_SERVERS } from '../src/config/services';
import { OrdersController } from '../src/orders/orders.controller';
import { ProductsController } from '../src/products/products.controller';
import { setupSwagger } from '../src/swagger';

describe('Gateway OpenAPI', () => {
  let app: INestApplication<App>;
  const send = jest.fn();

  beforeAll(async () => {
    const moduleFixture = await Test.createTestingModule({
      controllers: [OrdersController, ProductsController],
      providers: [{ provide: NATS_SERVERS, useValue: { send } }],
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
