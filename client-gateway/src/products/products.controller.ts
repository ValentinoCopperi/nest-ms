import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { ClientProxy } from '@nestjs/microservices';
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
  ApiServiceUnavailableResponse,
  ApiTags,
} from '@nestjs/swagger';
import { GatewayErrorDto } from 'src/common/dtos/gateway-error.dto';
import { withRpcTimeout } from 'src/common/exceptions/with-rpc-timeout';
import { NATS_SERVERS } from 'src/config/services';
import { CreateProductDto } from './dto/create-product.dto';
import { FilterProductsDto } from './dto/filter-products.dto';
import {
  ProductPageDto,
  ProductResponseDto,
  ProductsHealthResponseDto,
} from './dto/product-response.dto';
import { ProductIdDto, UpdateProductDto } from './dto/update-product.dto';
import { ValidateProductsDto } from './dto/validate-products.dto';

@ApiTags('Products')
@Controller('products')
export class ProductsController {
  constructor(
    @Inject(NATS_SERVERS) private readonly productsClient: ClientProxy,
  ) {}

  @Post()
  @ApiOperation({ summary: 'Crear un producto' })
  @ApiCreatedResponse({ type: ProductResponseDto })
  @ApiBadRequestResponse({
    description: 'Datos del producto inválidos.',
    type: GatewayErrorDto,
  })
  @ApiConflictResponse({
    description: 'El slug ya existe.',
    type: GatewayErrorDto,
  })
  @ApiGatewayTimeoutResponse({ type: GatewayErrorDto })
  @ApiServiceUnavailableResponse({ type: GatewayErrorDto })
  createProduct(@Body() createProductDto: CreateProductDto) {
    return this.productsClient
      .send('createProduct', createProductDto)
      .pipe(withRpcTimeout('Products'));
  }

  @Get('health')
  @ApiOperation({
    summary: 'Verificar que el gateway responde',
    description: 'La respuesta se genera en el gateway.',
  })
  @ApiOkResponse({ type: ProductsHealthResponseDto })
  productsHealth() {
    return {
      status: 'ok',
      timestap: new Date(),
    };
  }

  @Get()
  @ApiOperation({
    summary: 'Listar productos',
    description:
      'Por defecto ordena por ID ascendente. Admite búsqueda y filtros de disponibilidad y precio.',
  })
  @ApiOkResponse({ type: ProductPageDto })
  @ApiBadRequestResponse({
    description: 'Paginación, filtros u ordenamiento inválidos.',
    type: GatewayErrorDto,
  })
  @ApiGatewayTimeoutResponse({ type: GatewayErrorDto })
  @ApiServiceUnavailableResponse({ type: GatewayErrorDto })
  getProducts(@Query() filters: FilterProductsDto) {
    return this.productsClient
      .send<ProductPageDto>('findAllProducts', filters)
      .pipe(withRpcTimeout('Products', { retryRead: true }));
  }

  @Post('validate')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Validar una lista de productos',
    description:
      'Devuelve un producto activo por ID. Si falta alguno o está inactivo, se rechaza la solicitud completa.',
  })
  @ApiOkResponse({ type: [ProductResponseDto] })
  @ApiBadRequestResponse({
    description: 'IDs inválidos, productos inexistentes o inactivos.',
    type: GatewayErrorDto,
  })
  @ApiGatewayTimeoutResponse({ type: GatewayErrorDto })
  @ApiServiceUnavailableResponse({ type: GatewayErrorDto })
  validateProducts(@Body() validateProductsDto: ValidateProductsDto) {
    return this.productsClient
      .send('validateProducts', validateProductsDto)
      .pipe(withRpcTimeout('Products', { retryRead: true }));
  }

  @Get(':id')
  @ApiOperation({ summary: 'Consultar un producto por ID o slug' })
  @ApiParam({
    name: 'id',
    type: String,
    description:
      'ID o slug del producto. Un valor compuesto solo por dígitos se interpreta como ID.',
    example: 'remera-nike',
  })
  @ApiOkResponse({ type: ProductResponseDto })
  @ApiNotFoundResponse({
    description: 'Producto inexistente.',
    type: GatewayErrorDto,
  })
  @ApiGatewayTimeoutResponse({ type: GatewayErrorDto })
  @ApiServiceUnavailableResponse({ type: GatewayErrorDto })
  async getProductById(@Param('id') q: string) {
    return this.productsClient
      .send('findOneProduct', { q })
      .pipe(withRpcTimeout('Products', { retryRead: true }));
  }

  @Put(':id')
  @ApiOperation({
    summary: 'Actualizar un producto',
    description:
      'Actualiza el slug, nombre, descripción, precio o disponibilidad. Envía null en la descripción para quitarla.',
  })
  @ApiBody({
    type: UpdateProductDto,
    examples: {
      price: { summary: 'Cambiar el precio', value: { price: 175 } },
      deactivate: {
        summary: 'Desactivar un producto',
        value: { active: false },
      },
      slug: {
        summary: 'Cambiar el slug',
        value: { slug: 'remera-nike-negra' },
      },
    },
  })
  @ApiOkResponse({ type: ProductResponseDto })
  @ApiBadRequestResponse({
    description: 'ID o cambios inválidos.',
    type: GatewayErrorDto,
  })
  @ApiNotFoundResponse({
    description: 'Producto inexistente.',
    type: GatewayErrorDto,
  })
  @ApiConflictResponse({
    description: 'El slug ya existe.',
    type: GatewayErrorDto,
  })
  @ApiGatewayTimeoutResponse({ type: GatewayErrorDto })
  @ApiServiceUnavailableResponse({ type: GatewayErrorDto })
  updateProductById(
    @Param() { id }: ProductIdDto,
    @Body() changes: UpdateProductDto,
  ) {
    return this.productsClient
      .send('updateProduct', { ...changes, id })
      .pipe(withRpcTimeout('Products'));
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Eliminar un producto' })
  @ApiNoContentResponse({ description: 'Producto eliminado.' })
  @ApiBadRequestResponse({ description: 'ID inválido.', type: GatewayErrorDto })
  @ApiNotFoundResponse({
    description: 'Producto inexistente.',
    type: GatewayErrorDto,
  })
  @ApiGatewayTimeoutResponse({ type: GatewayErrorDto })
  @ApiServiceUnavailableResponse({ type: GatewayErrorDto })
  deleteProductById(@Param() { id }: ProductIdDto) {
    return this.productsClient
      .send('removeProduct', { id })
      .pipe(withRpcTimeout('Products'));
  }
}
