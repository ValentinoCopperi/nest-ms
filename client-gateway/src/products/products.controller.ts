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
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { ClientProxy } from '@nestjs/microservices';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ApiBadRequestResponse,
  ApiBody,
  ApiConflictResponse,
  ApiConsumes,
  ApiCreatedResponse,
  ApiGatewayTimeoutResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiPayloadTooLargeResponse,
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
  ProductWithImagesResponseDto,
} from './dto/product-response.dto';
import { ProductIdDto, UpdateProductDto } from './dto/update-product.dto';
import { ValidateProductsDto } from './dto/validate-products.dto';
import { ProductFormInterceptor } from './product-form.interceptor';

@ApiTags('Products')
@Controller('products')
export class ProductsController {
  constructor(
    @Inject(NATS_SERVERS) private readonly productsClient: ClientProxy,
  ) {}

  @Post()
  @UseInterceptors(
    FileInterceptor('image', { limits: { fileSize: 700 * 1024, fields: 5 } }),
    ProductFormInterceptor,
  )
  @ApiOperation({ summary: 'Crear un producto con una imagen opcional' })
  @ApiConsumes('application/json', 'multipart/form-data')
  @ApiCreatedResponse({ type: ProductWithImagesResponseDto })
  @ApiBadRequestResponse({
    description: 'Datos del producto inválidos.',
    type: GatewayErrorDto,
  })
  @ApiConflictResponse({
    description: 'El slug ya existe.',
    type: GatewayErrorDto,
  })
  @ApiPayloadTooLargeResponse({
    description: 'La imagen supera los 700 KiB.',
    type: GatewayErrorDto,
  })
  @ApiGatewayTimeoutResponse({ type: GatewayErrorDto })
  @ApiServiceUnavailableResponse({ type: GatewayErrorDto })
  createProduct(
    @Body() createProductDto: CreateProductDto,
    @UploadedFile() image?: { buffer: Buffer },
  ) {
    const payload = image
      ? { ...createProductDto, imageBase64: image.buffer.toString('base64') }
      : createProductDto;
    return this.productsClient
      .send<ProductWithImagesResponseDto>('createProduct', payload)
      .pipe(withRpcTimeout('Products', { timeoutMs: image ? 15_000 : 5_000 }));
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
  @ApiOkResponse({ type: ProductWithImagesResponseDto })
  @ApiNotFoundResponse({
    description: 'Producto inexistente.',
    type: GatewayErrorDto,
  })
  @ApiGatewayTimeoutResponse({ type: GatewayErrorDto })
  @ApiServiceUnavailableResponse({ type: GatewayErrorDto })
  async getProductById(@Param('id') q: string) {
    return this.productsClient
      .send<ProductWithImagesResponseDto>('findOneProduct', { q })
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
