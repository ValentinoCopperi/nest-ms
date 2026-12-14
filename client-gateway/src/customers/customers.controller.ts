import {
  Body,
  Controller,
  Get,
  Inject,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ClientProxy } from '@nestjs/microservices';
import {
  ApiBadRequestResponse,
  ApiCreatedResponse,
  ApiGatewayTimeoutResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiServiceUnavailableResponse,
  ApiTags,
} from '@nestjs/swagger';
import { GatewayErrorDto } from '../common/dtos/gateway-error.dto';
import { PaginationDto } from '../common/dtos/pagination.dto';
import { withRpcTimeout } from '../common/exceptions/with-rpc-timeout';
import { NATS_SERVERS } from '../config/services';
import {
  CreateCustomerDto,
  CreateCustomerNoteDto,
  CustomerNoteDto,
  CustomerNotePageDto,
  CustomerPageDto,
  CustomerResponseDto,
  CustomerStatsDto,
  ListCustomersDto,
  SetCustomerStatusDto,
  UpdateCustomerDto,
} from './customers.dto';

@ApiTags('Customers')
@ApiBadRequestResponse({ type: GatewayErrorDto })
@ApiServiceUnavailableResponse({ type: GatewayErrorDto })
@ApiGatewayTimeoutResponse({ type: GatewayErrorDto })
@Controller('customers')
export class CustomersController {
  constructor(@Inject(NATS_SERVERS) private readonly nats: ClientProxy) {}

  @Post()
  @ApiOperation({ summary: 'Crear un cliente activo' })
  @ApiCreatedResponse({ type: CustomerResponseDto })
  create(@Body() input: CreateCustomerDto) {
    return this.nats
      .send<CustomerResponseDto>('customers.profile.create.v1', input)
      .pipe(withRpcTimeout('Customers'));
  }

  @Get()
  @ApiOperation({ summary: 'Listar y buscar clientes' })
  @ApiOkResponse({ type: CustomerPageDto })
  list(@Query() filters: ListCustomersDto) {
    return this.nats
      .send<CustomerPageDto>('customers.profile.list.v1', filters)
      .pipe(withRpcTimeout('Customers', { retryRead: true }));
  }

  @Get('stats')
  @ApiOperation({ summary: 'Consultar cantidad de clientes por estado' })
  @ApiOkResponse({ type: CustomerStatsDto })
  stats() {
    return this.nats
      .send<CustomerStatsDto>('customers.stats.v1', {})
      .pipe(withRpcTimeout('Customers', { retryRead: true }));
  }

  @Get(':id')
  @ApiOperation({ summary: 'Consultar un cliente' })
  @ApiParam({ name: 'id', schema: { type: 'string', format: 'uuid' } })
  @ApiOkResponse({ type: CustomerResponseDto })
  @ApiNotFoundResponse({ type: GatewayErrorDto })
  get(@Param('id', new ParseUUIDPipe({ version: '4' })) customerId: string) {
    return this.nats
      .send<CustomerResponseDto>('customers.profile.get.v1', { customerId })
      .pipe(withRpcTimeout('Customers', { retryRead: true }));
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Actualizar el perfil de un cliente' })
  @ApiParam({ name: 'id', schema: { type: 'string', format: 'uuid' } })
  @ApiOkResponse({ type: CustomerResponseDto })
  @ApiNotFoundResponse({ type: GatewayErrorDto })
  update(
    @Param('id', new ParseUUIDPipe({ version: '4' })) customerId: string,
    @Body() input: UpdateCustomerDto,
  ) {
    return this.nats
      .send<CustomerResponseDto>('customers.profile.update.v1', {
        ...input,
        customerId,
      })
      .pipe(withRpcTimeout('Customers'));
  }

  @Patch(':id/status')
  @ApiOperation({ summary: 'Activar o desactivar un cliente' })
  @ApiParam({ name: 'id', schema: { type: 'string', format: 'uuid' } })
  @ApiOkResponse({ type: CustomerResponseDto })
  @ApiNotFoundResponse({ type: GatewayErrorDto })
  setStatus(
    @Param('id', new ParseUUIDPipe({ version: '4' })) customerId: string,
    @Body() { active }: SetCustomerStatusDto,
  ) {
    return this.nats
      .send<CustomerResponseDto>('customers.status.set.v1', {
        customerId,
        active,
      })
      .pipe(withRpcTimeout('Customers'));
  }

  @Get(':id/notes')
  @ApiOperation({ summary: 'Listar notas de un cliente' })
  @ApiParam({ name: 'id', schema: { type: 'string', format: 'uuid' } })
  @ApiOkResponse({ type: CustomerNotePageDto })
  @ApiNotFoundResponse({ type: GatewayErrorDto })
  notes(
    @Param('id', new ParseUUIDPipe({ version: '4' })) customerId: string,
    @Query() pagination: PaginationDto,
  ) {
    return this.nats
      .send<CustomerNotePageDto>('customers.notes.list.v1', {
        ...pagination,
        customerId,
      })
      .pipe(withRpcTimeout('Customers', { retryRead: true }));
  }

  @Post(':id/notes')
  @ApiOperation({ summary: 'Agregar una nota a un cliente' })
  @ApiParam({ name: 'id', schema: { type: 'string', format: 'uuid' } })
  @ApiCreatedResponse({ type: CustomerNoteDto })
  @ApiNotFoundResponse({ type: GatewayErrorDto })
  addNote(
    @Param('id', new ParseUUIDPipe({ version: '4' })) customerId: string,
    @Body() { body }: CreateCustomerNoteDto,
  ) {
    return this.nats
      .send<CustomerNoteDto>('customers.notes.add.v1', { customerId, body })
      .pipe(withRpcTimeout('Customers'));
  }
}
