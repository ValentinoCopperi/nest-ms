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
  Res,
} from '@nestjs/common';
import { ClientProxy, NatsRecordBuilder } from '@nestjs/microservices';
import {
  ApiBadRequestResponse,
  ApiBody,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiGatewayTimeoutResponse,
  ApiInternalServerErrorResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiServiceUnavailableResponse,
  ApiTags,
} from '@nestjs/swagger';
import { headers } from 'nats';
import { GatewayErrorDto } from 'src/common/dtos/gateway-error.dto';
import { NATS_SERVERS } from 'src/config/services';
import { withRpcTimeout } from 'src/common/exceptions/with-rpc-timeout';
import { CreateOrderDto } from './dto/create-order.dto';
import { UpdateOrderDto } from './dto/update-order.dto';
import { FilterOrderDto } from './dto/filter-order.dto';
import { OrderPageDto, OrderResponseDto } from './dto/order-response.dto';
import { OrderStatus } from './enum/order-status.enum';
import {
  REQUEST_ID_HEADER,
  type OrderCreationResponse,
} from './create-order-request-id';

const orderUuid = {
  name: 'uuid',
  schema: { type: 'string', format: 'uuid' },
  example: '90e0f072-bf94-4b5f-9e74-2ef4eda5c636',
};

const requestIdResponseHeaders = {
  [REQUEST_ID_HEADER]: {
    description:
      'Identificador generado por el Gateway para seguir esta solicitud en los logs.',
    schema: { type: 'string', format: 'uuid' },
  },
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
  @ApiCreatedResponse({
    type: OrderResponseDto,
    headers: requestIdResponseHeaders,
  })
  @ApiBadRequestResponse({
    description: 'Datos inválidos, productos inexistentes o inactivos.',
    type: GatewayErrorDto,
    headers: requestIdResponseHeaders,
  })
  @ApiInternalServerErrorResponse({
    type: GatewayErrorDto,
    headers: requestIdResponseHeaders,
  })
  @ApiGatewayTimeoutResponse({
    type: GatewayErrorDto,
    headers: requestIdResponseHeaders,
  })
  @ApiServiceUnavailableResponse({
    type: GatewayErrorDto,
    headers: requestIdResponseHeaders,
  })
  createOrder(
    @Body() createOrderDto: CreateOrderDto,
    @Res({ passthrough: true }) response: OrderCreationResponse,
  ) {
    const messageHeaders = headers();
    messageHeaders.set(
      REQUEST_ID_HEADER.toLowerCase(),
      response.locals.requestId,
    );
    const message = new NatsRecordBuilder(createOrderDto)
      .setHeaders(messageHeaders)
      .build();

    return this.ordersClient
      .send('createOrder', message)
      .pipe(withRpcTimeout('Orders', { timeoutMs: 15000 }));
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
  @ApiGatewayTimeoutResponse({ type: GatewayErrorDto })
  @ApiServiceUnavailableResponse({ type: GatewayErrorDto })
  async getOrderById(@Param('uuid', ParseUUIDPipe) uuid: string) {
    return this.ordersClient
      .send('findOneOrder', { uuid })
      .pipe(withRpcTimeout('Orders', { retryRead: true }));
  }

  @Get()
  @ApiOperation({
    summary: 'Listar órdenes',
    description:
      'Por defecto ordena de la más reciente a la más antigua. Admite filtros de estado, cliente, pago y fecha.',
  })
  @ApiOkResponse({ type: OrderPageDto })
  @ApiBadRequestResponse({
    description: 'Paginación, filtros u ordenamiento inválidos.',
    type: GatewayErrorDto,
  })
  @ApiGatewayTimeoutResponse({ type: GatewayErrorDto })
  @ApiServiceUnavailableResponse({ type: GatewayErrorDto })
  async getOrders(@Query() filterOrderDto: FilterOrderDto) {
    return this.ordersClient
      .send<OrderPageDto>('findAllOrders', filterOrderDto)
      .pipe(withRpcTimeout('Orders', { retryRead: true }));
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
  @ApiServiceUnavailableResponse({ type: GatewayErrorDto })
  updateOrder(
    @Param('uuid', ParseUUIDPipe) id: string,
    @Body() changes: UpdateOrderDto,
  ) {
    // Replacing items can require a catalog lookup before the database write.
    return this.ordersClient
      .send('updateOrder', { ...changes, id })
      .pipe(withRpcTimeout('Orders', { timeoutMs: 15000 }));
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
  @ApiServiceUnavailableResponse({ type: GatewayErrorDto })
  removeOrder(@Param('uuid', ParseUUIDPipe) id: string) {
    return this.ordersClient
      .send('removeOrder', { id })
      .pipe(withRpcTimeout('Orders', { timeoutMs: 8000 }));
  }
}
