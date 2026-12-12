import { RpcException } from '@nestjs/microservices';
import { PrismaService } from '../prisma/prisma.service';
import { ProductsService } from './products.service';

describe('Product validation', () => {
  const findMany = jest.fn();
  const service = new ProductsService({
    product: { findMany },
  } as unknown as PrismaService);

  beforeEach(() => jest.resetAllMocks());

  it('accepts repeated IDs without requiring duplicate products in the catalog', async () => {
    const product = { id: 11, slug: 'test-product', price: 50 };
    findMany.mockResolvedValue([product]);

    await expect(service.validateProducts([11, 11])).resolves.toEqual([
      product,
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
});
