import { RpcException } from '@nestjs/microservices';
import { Prisma } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { ProductsService } from './products.service';

describe('Product validation', () => {
  const findMany = jest.fn();
  const service = new ProductsService({
    product: { findMany },
  } as unknown as PrismaService);

  beforeEach(() => jest.resetAllMocks());

  it('accepts repeated IDs without requiring duplicate products in the catalog', async () => {
    const product = {
      id: 11,
      slug: 'test-product',
      name: null,
      active: true,
      price: new Prisma.Decimal('50.25'),
    };
    findMany.mockResolvedValue([product]);

    await expect(service.validateProducts([11, 11])).resolves.toEqual([
      { ...product, name: 'test-product', price: 50.25 },
    ]);
  });

  it('rejects the entire validation and identifies missing IDs', async () => {
    findMany.mockResolvedValue([{ id: 11, slug: 'test-product', price: 50 }]);

    const error: unknown = await service
      .validateProducts([11, 99, 99])
      .catch((error: unknown) => error);
    expect(error).toBeInstanceOf(RpcException);
    expect((error as RpcException).getError()).toEqual({
      statusCode: 400,
      message: 'Products not found: 99',
    });
  });

  it('rejects inactive products when validating a new order', async () => {
    findMany.mockResolvedValue([{ id: 11, active: false }]);

    const error: unknown = await service
      .validateProducts([11])
      .catch((error: unknown) => error);

    expect(error).toBeInstanceOf(RpcException);
    expect((error as RpcException).getError()).toEqual({
      statusCode: 400,
      message: 'Products not active: 11',
    });
  });
});

describe('Product writes', () => {
  const update = jest.fn();
  const remove = jest.fn();
  const service = new ProductsService({
    product: { update, delete: remove },
  } as unknown as PrismaService);

  beforeEach(() => jest.resetAllMocks());

  it('rejects prices that MySQL would round when persisting', async () => {
    const error: unknown = await service
      .update(11, { price: 1.005 })
      .catch((error: unknown) => error);

    expect(error).toBeInstanceOf(RpcException);
    expect((error as RpcException).getError()).toMatchObject({
      statusCode: 400,
    });
    expect(update).not.toHaveBeenCalled();
  });

  it('reports a duplicate slug when updating a product', async () => {
    update.mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError('Unique constraint', {
        code: 'P2002',
        clientVersion: 'test',
      }),
    );

    const error: unknown = await service
      .update(11, { slug: 'existing-slug' })
      .catch((error: unknown) => error);

    expect(error).toBeInstanceOf(RpcException);
    expect((error as RpcException).getError()).toEqual({
      statusCode: 409,
      message: 'Product with slug existing-slug already exists',
    });
  });

  it('reports missing products when deleting', async () => {
    remove.mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError('Missing record', {
        code: 'P2025',
        clientVersion: 'test',
      }),
    );

    const error: unknown = await service
      .remove(11)
      .catch((error: unknown) => error);

    expect(error).toBeInstanceOf(RpcException);
    expect((error as RpcException).getError()).toEqual({
      statusCode: 404,
      message: 'Product with ID: 11 not found',
    });
  });
});
