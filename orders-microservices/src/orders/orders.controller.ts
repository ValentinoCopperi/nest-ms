import {
  Controller,
  HttpStatus,
  ParseUUIDPipe,
  UsePipes,
  ValidationPipe,
} from '@nestjs/common';
import {
  Ctx,
  MessagePattern,
  NatsContext,
  Payload,
  RpcException,
} from '@nestjs/microservices';
import type { MsgHdrs } from 'nats';
import { OrdersService } from './orders.service';
import { CreateOrderDto } from './dto/create-order.dto';
import { OrderIdDto, UpdateOrderDto } from './dto/update-order.dto';
import { FilterOrderDto } from './dto/filter-order.dto';

@Controller()
@UsePipes(
  new ValidationPipe({
    transform: true,
    whitelist: true,
    forbidNonWhitelisted: true,
    exceptionFactory: (errors) =>
      new RpcException({
        statusCode: HttpStatus.BAD_REQUEST,
        message:
          errors
            .flatMap((error) => Object.values(error.constraints ?? {}))
            .join('; ') || 'Invalid request payload',
      }),
  }),
)
export class OrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  @MessagePattern('createOrder')
  create(
    @Payload() createOrderDto: CreateOrderDto,
    @Ctx() context: NatsContext,
  ) {
    const headers = context.getHeaders() as MsgHdrs | undefined;
    const requestId = headers?.get('x-request-id') || undefined;
    return this.ordersService.create(createOrderDto, requestId);
  }

  @MessagePattern('findAllOrders')
  findAll(@Payload() filterOrderDto: FilterOrderDto) {
    return this.ordersService.findAll(filterOrderDto);
  }

  @MessagePattern('findOneOrder')
  findOne(@Payload('uuid', ParseUUIDPipe) uuid: string) {
    return this.ordersService.findOne(uuid);
  }

  @MessagePattern('updateOrder')
  update(@Payload() { id, ...changes }: UpdateOrderDto) {
    return this.ordersService.update(id, changes);
  }

  @MessagePattern('removeOrder')
  remove(@Payload() { id }: OrderIdDto) {
    return this.ordersService.remove(id);
  }
}
