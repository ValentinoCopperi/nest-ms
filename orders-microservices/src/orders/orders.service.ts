import { HttpStatus, Inject, Injectable, Logger } from '@nestjs/common';
import { ClientProxy, RpcException } from '@nestjs/microservices';
import { firstValueFrom, timeout, TimeoutError } from 'rxjs';
import { PrismaService } from '../prisma/prisma.service';
import { NATS_SERVERS } from '../config/services';
import { CreateOrderDto } from './dto/create-order.dto';
import { UpdateOrderDto } from './dto/update-order.dto';
import { FilterOrderDto } from './dto/filter-order.dto';

interface CatalogProduct {
  id: number;
  slug: string;
  price: number;
}

@Injectable()
export class OrdersService {
  private readonly logger = new Logger(OrdersService.name);

  constructor(
    private readonly prisma: PrismaService,
    @Inject(NATS_SERVERS) private readonly productsClient: ClientProxy,
  ) {}

  async create(createOrderDto: CreateOrderDto) {
    try {
      const productIds = [
        ...new Set(createOrderDto.items.map((item) => item.productId)),
      ];
      const products = await firstValueFrom(
        this.productsClient
          .send<CatalogProduct[]>('validateProducts', { ids: productIds })
          .pipe(timeout(5000)),
      );
      const productsById = new Map(
        products.map((product) => [product.id, product]),
      );
      const items = createOrderDto.items.map((item) => {
        const product = productsById.get(item.productId);
        if (!product) {
          throw new RpcException({
            statusCode: HttpStatus.BAD_REQUEST,
            message: `Product with ID: ${item.productId} not found`,
          });
        }
        return {
          productId: item.productId,
          quantity: item.quantity,
          price: product.price,
        };
      });

      const totalAmount = items.reduce(
        (total, item) => total + item.price * item.quantity,
        0,
      );
      const totalItems = items.reduce(
        (total, item) => total + item.quantity,
        0,
      );

      return await this.prisma.order.create({
        data: {
          totalAmount: Number(totalAmount.toFixed(2)),
          totalItems,
          orderItem: { createMany: { data: items } },
        },
        include: { orderItem: true },
      });
    } catch (error: unknown) {
      if (error instanceof RpcException) {
        throw error;
      }
      if (error instanceof TimeoutError) {
        throw new RpcException({
          statusCode: HttpStatus.GATEWAY_TIMEOUT,
          message: 'Products microservice is not responding',
        });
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

  findAll(filterOrderDto: FilterOrderDto) {
    const { limit = 10, page = 1, status } = filterOrderDto;
    return this.prisma.order.findMany({
      skip: (page - 1) * limit,
      take: limit,
      where: { status },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      include: { orderItem: true },
    });
  }

  async findOne(id: string) {
    const order = await this.prisma.order.findUnique({
      where: { id },
      include: { orderItem: true },
    });
    if (!order) {
      throw new RpcException({
        statusCode: HttpStatus.NOT_FOUND,
        message: `Order with UUID: ${id} not found`,
      });
    }
    return order;
  }

  update(id: string, updateOrderDto: UpdateOrderDto) {}

  remove(id: string) {}
}
