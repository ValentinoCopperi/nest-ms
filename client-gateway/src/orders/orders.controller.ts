import { Body, Controller, Get, HttpStatus, Inject, Param, ParseUUIDPipe, Post, Query } from '@nestjs/common';
import { ClientProxy, RpcException } from '@nestjs/microservices';
import { NATS_SERVERS, ORDERS_SERVICE } from 'src/config/services';
import { CreateOrderDto } from './dto/create-order.dto';
import { catchError, timeout, TimeoutError } from 'rxjs';
import { FilterOrderDto } from './dto/filter-order.dto';

@Controller('orders')
export class OrdersController {
  constructor(
    @Inject(NATS_SERVERS) private readonly ordersClient: ClientProxy,
  ) { }

  @Post()
  async createOrder(@Body() createOrderDto: CreateOrderDto) {
    return this.ordersClient.send('createOrder', createOrderDto)
      .pipe(
        catchError(error => {
          throw new RpcException(error);
        })
      )
  }

  @Get(':uuid')
  async getOrderById(@Param('uuid', ParseUUIDPipe) uuid: string) {
    return this.ordersClient.send('findOneOrder', { uuid })
      .pipe(
        catchError(error => {
          throw new RpcException(error);
        })
      )
  }

  @Get()
  async getOrders(@Query() filterOrderDto: FilterOrderDto) {
    return this.ordersClient.send('findAllOrders', filterOrderDto)
      .pipe(
        timeout({
          each: 5000,
        }),
        catchError(error => {
          if( error instanceof TimeoutError ) {
            throw new RpcException({
              statusCode: HttpStatus.REQUEST_TIMEOUT,
              message: 'Orders microservice is not responding',
            });
          }
          throw new RpcException(error);
        })
      )
  }
}
