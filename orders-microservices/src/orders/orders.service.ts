import { HttpStatus, Inject, Injectable, Logger } from '@nestjs/common';
import {
  ClientProxy,
  NatsRecord,
  NatsRecordBuilder,
  RpcException,
} from '@nestjs/microservices';
import { headers } from 'nats';
import {
  firstValueFrom,
  Observable,
  retry,
  throwError,
  throwIfEmpty,
  timeout,
  TimeoutError,
  timer,
} from 'rxjs';
import { OrderStatus, Prisma } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { NATS_SERVERS } from '../config/services';
import { isNatsUnavailable } from '../nats/is-nats-unavailable';
import { CreateOrderDto } from './dto/create-order.dto';
import { UpdateOrderDto } from './dto/update-order.dto';
import { FilterOrderDto } from './dto/filter-order.dto';

interface CatalogProduct {
  id: number;
  slug: string;
  name?: string;
  price: number;
}

function orderResponse(
  order: Prisma.OrderGetPayload<{ include: { orderItem: true } }>,
) {
  return {
    ...order,
    totalAmount: order.totalAmount.toNumber(),
    orderItem: order.orderItem.map((item) => ({
      ...item,
      price: item.price.toNumber(),
    })),
  };
}

@Injectable()
export class OrdersService {
  private readonly logger = new Logger(OrdersService.name);

  constructor(
    private readonly prisma: PrismaService,
    @Inject(NATS_SERVERS) private readonly nats: ClientProxy,
  ) {}

  async create(createOrderDto: CreateOrderDto, requestId?: string) {
    const startedAt = performance.now();
    const { customerId } = createOrderDto;
    let stage = customerId === undefined ? 'priceItems' : 'validateOrder';
    let orderId: string | undefined;
    try {
      const [{ items, totalAmount, totalItems }, validatedCustomerId] =
        await Promise.all([
          this.priceItems(createOrderDto.items, requestId),
          customerId === undefined
            ? undefined
            : this.validateCustomer(customerId, requestId),
        ]);
      stage = 'persistOrder';
      const order = await this.prisma.order.create({
        data: {
          totalAmount,
          totalItems,
          customerId: validatedCustomerId,
          orderItem: { createMany: { data: items } },
        },
        include: { orderItem: true },
      });
      const result = orderResponse(order);
      orderId = result.id;
      return result;
    } catch (error: unknown) {
      this.handleWriteError(error);
    } finally {
      if (requestId) {
        this.logger.log({
          service: 'orders-ms',
          operation: 'createOrder',
          requestId,
          stage,
          orderId,
          outcome: orderId === undefined ? 'error' : 'success',
          durationMs: Math.round(performance.now() - startedAt),
        });
      }
    }
  }

  async findAll({
    limit = 10,
    page = 1,
    status,
    customerId,
    paid,
    createdFrom,
    createdTo,
    sortBy = 'createdAt',
    sortOrder = 'desc',
  }: FilterOrderDto) {
    if (createdFrom && createdTo && createdFrom > createdTo) {
      throw new RpcException({
        statusCode: HttpStatus.BAD_REQUEST,
        message: 'createdFrom must be earlier than or equal to createdTo',
      });
    }

    const orders = await this.prisma.order.findMany({
      skip: (page - 1) * limit,
      take: limit + 1,
      where: {
        status,
        customerId: customerId?.toLowerCase(),
        paid,
        createdAt: {
          gte: createdFrom
            ? new Date(`${createdFrom}T00:00:00.000Z`)
            : undefined,
          lte: createdTo ? new Date(`${createdTo}T23:59:59.999Z`) : undefined,
        },
      },
      orderBy: [{ [sortBy]: sortOrder }, { id: sortOrder }],
      include: { orderItem: true },
    });
    return {
      items: orders.slice(0, limit).map(orderResponse),
      page,
      limit,
      hasMore: orders.length > limit,
    };
  }

  async findOne(id: string) {
    const order = await this.prisma.order.findUnique({
      where: { id },
      include: { orderItem: true },
    });
    if (!order) {
      throw this.orderNotFound(id);
    }
    return orderResponse(order);
  }

  async update(id: string, { status, items }: Omit<UpdateOrderDto, 'id'>) {
    if (status === undefined && items === undefined) {
      throw new RpcException({
        statusCode: HttpStatus.BAD_REQUEST,
        message: 'Provide at least one of status or items',
      });
    }

    try {
      const priced =
        items === undefined ? undefined : await this.priceItems(items);
      const updated = await this.prisma.$transaction(
        async (tx) => {
          const order = await this.lockOrder(tx, id);
          const isPaid = order.paid || order.status === OrderStatus.PAID;
          if (
            isPaid &&
            (priced ||
              status === OrderStatus.PENDING ||
              status === OrderStatus.CANCELLED)
          ) {
            throw new RpcException({
              statusCode: HttpStatus.CONFLICT,
              message: 'Paid orders cannot be repriced, reopened or cancelled',
            });
          }
          const markingPaid = status === OrderStatus.PAID;
          if (
            markingPaid &&
            order.status !== OrderStatus.PENDING &&
            order.status !== OrderStatus.PAID
          ) {
            throw new RpcException({
              statusCode: HttpStatus.CONFLICT,
              message: 'Only pending orders can be marked as paid',
            });
          }
          if (priced)
            await tx.orderItem.deleteMany({ where: { orderId: order.id } });

          return tx.order.update({
            where: { id: order.id },
            data: {
              status,
              paid: markingPaid ? true : undefined,
              paidAt: markingPaid ? (order.paidAt ?? new Date()) : undefined,
              totalAmount: priced?.totalAmount,
              totalItems: priced?.totalItems,
              orderItem: priced
                ? { createMany: { data: priced.items } }
                : undefined,
            },
            include: { orderItem: true },
          });
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted },
      );
      return orderResponse(updated);
    } catch (error: unknown) {
      this.handleWriteError(error, id);
    }
  }

  async remove(id: string) {
    try {
      return await this.prisma.$transaction(async (tx) => {
        const order = await this.lockOrder(tx, id);
        if (order.paid || order.status === OrderStatus.PAID) {
          throw new RpcException({
            statusCode: HttpStatus.CONFLICT,
            message: 'Paid orders cannot be deleted',
          });
        }
        return tx.order.delete({
          where: { id: order.id },
          select: { id: true },
        });
      });
    } catch (error: unknown) {
      this.handleWriteError(error, id);
    }
  }

  private async lockOrder(tx: Prisma.TransactionClient, id: string) {
    const [row] = await tx.$queryRaw<{ id: string }[]>`
      SELECT id FROM \`Order\` WHERE id = ${id} FOR UPDATE
    `;
    if (!row) throw this.orderNotFound(id);

    return tx.order.findUniqueOrThrow({
      where: { id: row.id },
      select: { id: true, status: true, paid: true, paidAt: true },
    });
  }

  private async priceItems(
    orderItems: CreateOrderDto['items'],
    requestId?: string,
  ) {
    const totalItems = orderItems.reduce(
      (total, item) => total + item.quantity,
      0,
    );
    if (totalItems > 2147483647) {
      throw new RpcException({
        statusCode: HttpStatus.BAD_REQUEST,
        message: 'Total item quantity exceeds 2147483647',
      });
    }

    const productIds = [...new Set(orderItems.map((item) => item.productId))];
    const products = await this.readDependency(
      this.nats.send<CatalogProduct[]>(
        'validateProducts',
        this.requestPayload({ ids: productIds }, requestId),
      ),
    );
    const productsById = new Map(
      products.map((product) => [product.id, product]),
    );
    const items = orderItems.map(({ productId, quantity }) => {
      const product = productsById.get(productId);
      if (!product) {
        throw new RpcException({
          statusCode: HttpStatus.BAD_REQUEST,
          message: `Product with ID: ${productId} not found`,
        });
      }
      return {
        productId,
        productSlug: product.slug,
        productName: product.name ?? product.slug,
        quantity,
        price: new Prisma.Decimal(product.price),
      };
    });
    const totalAmount = items.reduce(
      (total, item) => total.plus(item.price.times(item.quantity)),
      new Prisma.Decimal(0),
    );
    if (
      !totalAmount.isFinite() ||
      totalAmount.greaterThan('9999999999999.99')
    ) {
      throw new RpcException({
        statusCode: HttpStatus.BAD_REQUEST,
        message: 'Order total exceeds the supported range',
      });
    }
    return { items, totalItems, totalAmount };
  }

  private async validateCustomer(customerId: string, requestId?: string) {
    const id = customerId.toLowerCase();
    let customer: { id: string; active: boolean };
    try {
      customer = await this.readDependency(
        this.nats.send<{ id: string; active: boolean }>(
          'customers.validate.v1',
          this.requestPayload({ customerId: id }, requestId),
        ),
      );
    } catch (error: unknown) {
      if (error instanceof TimeoutError) {
        throw new RpcException({
          statusCode: HttpStatus.GATEWAY_TIMEOUT,
          message: 'Customers microservice is not responding',
        });
      }
      if (isNatsUnavailable(error)) {
        throw new RpcException({
          statusCode: HttpStatus.SERVICE_UNAVAILABLE,
          message: 'Customers microservice is unavailable',
        });
      }
      if (
        typeof error === 'object' &&
        error !== null &&
        'statusCode' in error &&
        error.statusCode === HttpStatus.NOT_FOUND
      ) {
        throw new RpcException({
          statusCode: HttpStatus.BAD_REQUEST,
          message: 'Customer not found',
        });
      }
      throw error;
    }
    if (customer?.id !== id || typeof customer.active !== 'boolean') {
      throw new RpcException({
        statusCode: HttpStatus.BAD_GATEWAY,
        message: 'Invalid response from Customers microservice',
      });
    }
    if (!customer.active) {
      throw new RpcException({
        statusCode: HttpStatus.BAD_REQUEST,
        message: 'Customer is inactive',
      });
    }
    return id;
  }

  private requestPayload<T extends object>(
    payload: T,
    requestId?: string,
  ): T | NatsRecord {
    if (!requestId) return payload;
    const messageHeaders = headers();
    messageHeaders.set('x-request-id', requestId);
    return new NatsRecordBuilder(payload).setHeaders(messageHeaders).build();
  }

  private readDependency<T>(request: Observable<T>) {
    return firstValueFrom(
      request.pipe(
        timeout({ first: 2000 }),
        throwIfEmpty(),
        retry({
          count: 1,
          delay: (error: unknown) =>
            error instanceof TimeoutError || isNatsUnavailable(error)
              ? timer(200)
              : throwError(() => error),
        }),
      ),
    );
  }

  private orderNotFound(id: string) {
    return new RpcException({
      statusCode: HttpStatus.NOT_FOUND,
      message: `Order with UUID: ${id} not found`,
    });
  }

  private handleWriteError(error: unknown, id?: string): never {
    if (error instanceof RpcException) {
      throw error;
    }
    if (error instanceof TimeoutError) {
      throw new RpcException({
        statusCode: HttpStatus.GATEWAY_TIMEOUT,
        message: 'Products microservice is not responding',
      });
    }
    if (isNatsUnavailable(error)) {
      throw new RpcException({
        statusCode: HttpStatus.SERVICE_UNAVAILABLE,
        message: 'Products microservice is unavailable',
      });
    }
    if (
      id !== undefined &&
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === 'P2025'
    ) {
      throw this.orderNotFound(id);
    }
    if (
      typeof error === 'object' &&
      error !== null &&
      'statusCode' in error &&
      'message' in error
    ) {
      throw new RpcException(error);
    }
    this.logger.error(error);
    throw new RpcException({
      statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
      message: 'Internal server error',
    });
  }
}
