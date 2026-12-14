import { ClientProxy, NatsRecord, RpcException } from '@nestjs/microservices';
import { EmptyResponseException } from '@nestjs/microservices/errors/empty-response.exception';
import type { MsgHdrs } from 'nats';
import { defer, of, throwError, TimeoutError } from 'rxjs';
import { Prisma } from '../generated/prisma/client';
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
        { id: 1, slug: 'first', name: 'First Product', price: 10.25 },
        { id: 2, slug: 'second', name: 'Second Product', price: 4.5 },
      ]),
    );
    create.mockResolvedValue({
      id: 'new-order',
      totalAmount: new Prisma.Decimal('44.25'),
      orderItem: [],
    });

    const order = await service.create({
      items: [
        { productId: 1, quantity: 2, price: 0.01 },
        { productId: 2, quantity: 3 },
        { productId: 1, quantity: 1, price: 999 },
      ],
    });

    expect(order.totalAmount).toBe(44.25);
    expect(send).toHaveBeenCalledWith('validateProducts', { ids: [1, 2] });
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: {
          totalAmount: new Prisma.Decimal('44.25'),
          totalItems: 6,
          orderItem: {
            createMany: {
              data: [
                {
                  productId: 1,
                  productSlug: 'first',
                  productName: 'First Product',
                  quantity: 2,
                  price: new Prisma.Decimal('10.25'),
                },
                {
                  productId: 2,
                  productSlug: 'second',
                  productName: 'Second Product',
                  quantity: 3,
                  price: new Prisma.Decimal('4.50'),
                },
                {
                  productId: 1,
                  productSlug: 'first',
                  productName: 'First Product',
                  quantity: 1,
                  price: new Prisma.Decimal('10.25'),
                },
              ],
            },
          },
        },
      }),
    );
  });

  it('does not write an order when product validation fails', async () => {
    const requestId = '38f3e913-1c3c-4936-8208-6ca627d55415';
    const failure = { statusCode: 400, message: 'Products not found: 99' };
    const attempt = jest.fn(() => throwError(() => failure));
    send.mockReturnValue(defer(attempt));

    const error: unknown = await service
      .create({ items: [{ productId: 99, quantity: 1 }] }, requestId)
      .catch((error: unknown) => error);
    expect(error).toBeInstanceOf(RpcException);
    expect((error as RpcException).getError()).toEqual(failure);
    const [pattern, message] = send.mock.lastCall as [
      string,
      NatsRecord<unknown, MsgHdrs>,
    ];
    expect(pattern).toBe('validateProducts');
    expect(message.data).toEqual({ ids: [99] });
    expect(message.headers?.get('x-request-id')).toBe(requestId);
    expect(attempt).toHaveBeenCalledTimes(1);
    expect(create).not.toHaveBeenCalled();
  });

  it('retries the catalog lookup and inserts the order only once', async () => {
    const attempt = jest
      .fn()
      .mockReturnValueOnce(
        throwError(() => new EmptyResponseException('validateProducts')),
      )
      .mockReturnValueOnce(of([{ id: 1, slug: 'first', price: 10.25 }]));
    send.mockReturnValue(defer(attempt));
    create.mockResolvedValue({
      id: 'new-order',
      totalAmount: new Prisma.Decimal('10.25'),
      orderItem: [],
    });

    await expect(
      service.create({ items: [{ productId: 1, quantity: 1 }] }),
    ).resolves.toMatchObject({ id: 'new-order' });

    expect(attempt).toHaveBeenCalledTimes(2);
    expect(create).toHaveBeenCalledTimes(1);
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

describe('Order updates', () => {
  const update = jest.fn();
  const findUniqueOrThrow = jest.fn();
  const queryRaw = jest.fn();
  const transaction = jest.fn();
  const send = jest.fn();
  const service = new OrdersService(
    {
      order: { update },
      $transaction: transaction,
    } as unknown as PrismaService,
    { send } as unknown as ClientProxy,
  );

  beforeEach(() => {
    jest.resetAllMocks();
    transaction.mockImplementation((work) =>
      work({
        $queryRaw: queryRaw,
        order: { findUniqueOrThrow, update },
      }),
    );
    queryRaw.mockResolvedValue([{ id: 'order-id' }]);
    findUniqueOrThrow.mockResolvedValue({
      id: 'order-id',
      status: 'PENDING',
      paid: false,
      paidAt: null,
    });
    update.mockResolvedValue({
      id: 'order-id',
      totalAmount: new Prisma.Decimal('10'),
      orderItem: [],
    });
  });

  it('changes status without repricing or replacing the saved items', async () => {
    await service.update('order-id', { status: 'DELIVERED' });

    expect(update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'order-id' },
        data: expect.objectContaining({
          status: 'DELIVERED',
          totalAmount: undefined,
          orderItem: undefined,
        }),
        include: { orderItem: true },
      }),
    );
    expect(send).not.toHaveBeenCalled();
  });

  it('preserves the original payment time on repeated PAID updates', async () => {
    const paidAt = new Date('2026-12-13T12:00:00Z');
    findUniqueOrThrow.mockResolvedValue({
      id: 'order-id',
      status: 'PAID',
      paid: true,
      paidAt,
    });

    await service.update('order-id', { status: 'PAID' });

    expect(update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ status: 'PAID', paid: true, paidAt }),
      }),
    );
  });

  it('rejects cancelling a paid order', async () => {
    findUniqueOrThrow.mockResolvedValue({
      id: 'order-id',
      status: 'PAID',
      paid: true,
    });

    const error: unknown = await service
      .update('order-id', { status: 'CANCELLED' })
      .catch((error: unknown) => error);

    expect(error).toBeInstanceOf(RpcException);
    expect((error as RpcException).getError()).toMatchObject({
      statusCode: 409,
    });
    expect(update).not.toHaveBeenCalled();
  });

  it('leaves the order untouched when the replacement items include a missing product', async () => {
    const failure = { statusCode: 400, message: 'Products not found: 99' };
    send.mockReturnValue(throwError(() => failure));

    const error: unknown = await service
      .update('order-id', {
        status: 'CANCELLED',
        items: [{ productId: 99, quantity: 1 }],
      })
      .catch((error: unknown) => error);

    expect(error).toBeInstanceOf(RpcException);
    expect((error as RpcException).getError()).toEqual(failure);
    expect(update).not.toHaveBeenCalled();
    expect(transaction).not.toHaveBeenCalled();
  });
});
