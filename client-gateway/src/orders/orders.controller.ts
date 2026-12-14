import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { ClientProxy, RpcException } from '@nestjs/microservices';
import {
  ApiBadRequestResponse,
  ApiBody,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiGatewayTimeoutResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiRequestTimeoutResponse,
  ApiTags,
} from '@nestjs/swagger';
import { GatewayErrorDto } from 'src/common/dtos/gateway-error.dto';
import { NATS_SERVERS } from 'src/config/services';
import { withRpcTimeout } from 'src/common/exceptions/with-rpc-timeout';
import { CreateOrderDto } from './dto/create-order.dto';
import { UpdateOrderDto } from './dto/update-order.dto';
import { catchError, timeout, TimeoutError } from 'rxjs';
import { FilterOrderDto } from './dto/filter-order.dto';
import { OrderResponseDto } from './dto/order-response.dto';
import { OrderStatus } from './enum/order-status.enum';

const orderUuid = {
  name: 'uuid',
  schema: { type: 'string', format: 'uuid' },
  example: '90e0f072-bf94-4b5f-9e74-2ef4eda5c636',
};

@ApiTags('Orders')
@Controller('orders')
export class OrdersController {
  constructor(
    @Inject(NATS_SERVERS) private readonly ordersClient: ClientProxy,
  ) {}

  @Post()
  @ApiOperation({
    summary: 'Crear una orden',
    description:
      'Valida los productos activos, calcula el total y guarda sus nombres, slugs y precios en los ítems.',
  })
  @ApiCreatedResponse({ type: OrderResponseDto })
  @ApiBadRequestResponse({
    description: 'Datos inválidos, productos inexistentes o inactivos.',
    type: GatewayErrorDto,
  })
  @ApiGatewayTimeoutResponse({ type: GatewayErrorDto })
  async createOrder(@Body() createOrderDto: CreateOrderDto) {
    return this.ordersClient.send('createOrder', createOrderDto).pipe(
      catchError((error) => {
        throw new RpcException(error);
      }),
    );
  }

  @Get(':uuid')
  @ApiOperation({ summary: 'Consultar una orden por UUID' })
  @ApiParam(orderUuid)
  @ApiOkResponse({ type: OrderResponseDto })
  @ApiBadRequestResponse({
    description: 'UUID inválido.',
    type: GatewayErrorDto,
  })
  @ApiNotFoundResponse({
    description: 'Orden inexistente.',
    type: GatewayErrorDto,
  })
  async getOrderById(@Param('uuid', ParseUUIDPipe) uuid: string) {
    return this.ordersClient.send('findOneOrder', { uuid }).pipe(
      catchError((error) => {
        throw new RpcException(error);
      }),
    );
  }

  @Get()
  @ApiOperation({
    summary: 'Listar órdenes',
    description:
      'Devuelve una página ordenada de la más reciente a la más antigua.',
  })
  @ApiOkResponse({ type: [OrderResponseDto] })
  @ApiBadRequestResponse({
    description: 'Paginación o estado inválidos.',
    type: GatewayErrorDto,
  })
  @ApiRequestTimeoutResponse({ type: GatewayErrorDto })
  async getOrders(@Query() filterOrderDto: FilterOrderDto) {
    return this.ordersClient.send('findAllOrders', filterOrderDto).pipe(
      timeout({
        each: 5000,
      }),
      catchError((error) => {
        if (error instanceof TimeoutError) {
          throw new RpcException({
            statusCode: HttpStatus.REQUEST_TIMEOUT,
            message: 'Orders microservice is not responding',
          });
        }
        throw new RpcException(error);
      }),
    );
  }

  @Put(':uuid')
  @ApiOperation({
    summary: 'Actualizar una orden',
    description:
      'Envía el estado, los ítems o ambos. El reemplazo de ítems recalcula los totales. PAID registra el pago de una orden pendiente.',
  })
  @ApiParam(orderUuid)
  @ApiBody({
    type: UpdateOrderDto,
    examples: {
      status: {
        summary: 'Cambiar el estado',
        value: { status: OrderStatus.DELIVERED },
      },
      payment: {
        summary: 'Registrar el pago',
        value: { status: OrderStatus.PAID },
      },
      items: {
        summary: 'Reemplazar los ítems',
        value: { items: [{ productId: 1, quantity: 2 }] },
      },
    },
  })
  @ApiOkResponse({ type: OrderResponseDto })
  @ApiBadRequestResponse({
    description:
      'UUID o cambios inválidos, o productos inexistentes o inactivos.',
    type: GatewayErrorDto,
  })
  @ApiNotFoundResponse({
    description: 'Orden inexistente.',
    type: GatewayErrorDto,
  })
  @ApiConflictResponse({
    description: 'El estado o el pago impiden aplicar el cambio.',
    type: GatewayErrorDto,
  })
  @ApiGatewayTimeoutResponse({ type: GatewayErrorDto })
  updateOrder(
    @Param('uuid', ParseUUIDPipe) id: string,
    @Body() changes: UpdateOrderDto,
  ) {
    // Replacing items can require a catalog lookup before the database write.
    return this.ordersClient
      .send('updateOrder', { ...changes, id })
      .pipe(withRpcTimeout('Orders', 15000));
  }

  @Delete(':uuid')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Eliminar una orden sin pago y sus ítems' })
  @ApiParam(orderUuid)
  @ApiNoContentResponse({ description: 'Orden eliminada.' })
  @ApiBadRequestResponse({
    description: 'UUID inválido.',
    type: GatewayErrorDto,
  })
  @ApiNotFoundResponse({
    description: 'Orden inexistente.',
    type: GatewayErrorDto,
  })
  @ApiConflictResponse({
    description: 'La orden está pagada.',
    type: GatewayErrorDto,
  })
  @ApiGatewayTimeoutResponse({ type: GatewayErrorDto })
  removeOrder(@Param('uuid', ParseUUIDPipe) id: string) {
    return this.ordersClient
      .send('removeOrder', { id })
      .pipe(withRpcTimeout('Orders'));
  }
}
