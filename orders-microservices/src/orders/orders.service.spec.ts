import { ClientProxy, RpcException } from '@nestjs/microservices';
import { of, throwError, TimeoutError } from 'rxjs';
import { PrismaService } from '../prisma/prisma.service';
import { OrdersService } from './orders.service';

describe('Order creation', () => {
  const create = jest.fn();
  const send = jest.fn();
  const service = new OrdersService(
    { order: { create } } as unknown as PrismaService,
    { send } as unknown as ClientProxy,
  );

  beforeEach(() => jest.resetAllMocks());

  it('uses catalog prices even when the client supplies a different price', async () => {
    send.mockReturnValue(
      of([
        { id: 1, slug: 'first', price: 10.25 },
        { id: 2, slug: 'second', price: 4.5 },
      ]),
    );
    create.mockResolvedValue({ id: 'new-order' });

    await service.create({
      items: [
        { productId: 1, quantity: 2, price: 0.01 },
        { productId: 2, quantity: 3 },
        { productId: 1, quantity: 1, price: 999 },
      ],
    });

    expect(send).toHaveBeenCalledWith('validateProducts', { ids: [1, 2] });
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: {
          totalAmount: 44.25,
          totalItems: 6,
          orderItem: {
            createMany: {
              data: [
                { productId: 1, quantity: 2, price: 10.25 },
                { productId: 2, quantity: 3, price: 4.5 },
                { productId: 1, quantity: 1, price: 10.25 },
              ],
            },
          },
        },
      }),
    );
  });

  it('does not write an order when product validation fails', async () => {
    const failure = { statusCode: 400, message: 'Products not found: 99' };
    send.mockReturnValue(throwError(() => failure));

    const error: unknown = await service
      .create({ items: [{ productId: 99, quantity: 1 }] })
      .catch((error: unknown) => error);
    expect(error).toBeInstanceOf(RpcException);
    expect((error as RpcException).getError()).toEqual(failure);
    expect(create).not.toHaveBeenCalled();
  });

  it('returns a timeout error without writing an order when products does not respond', async () => {
    send.mockReturnValue(throwError(() => new TimeoutError()));

    const error: unknown = await service
      .create({ items: [{ productId: 1, quantity: 1 }] })
      .catch((error: unknown) => error);
    expect(error).toBeInstanceOf(RpcException);
    expect((error as RpcException).getError()).toEqual({
      statusCode: 504,
      message: 'Products microservice is not responding',
    });
    expect(create).not.toHaveBeenCalled();
  });
});
