import {
  Controller,
  HttpStatus,
  Logger,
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
import { ProductsService } from './products.service';
import { CreateProductRequestDto } from './dto/create-product-request.dto';
import { ProductIdDto, UpdateProductDto } from './dto/update-product.dto';
import { FilterProductsDto } from './dto/filter-products.dto';
import { ValidateProductsDto } from './dto/validate-products.dto';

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
export class ProductsController {
  private readonly logger = new Logger(ProductsController.name);

  constructor(private readonly productsService: ProductsService) {}

  @MessagePattern('createProduct')
  create(@Payload() createProductDto: CreateProductRequestDto) {
    return this.productsService.create(createProductDto);
  }

  @MessagePattern('findAllProducts')
  findAll(@Payload() filters: FilterProductsDto) {
    return this.productsService.findAll(filters);
  }

  @MessagePattern('findOneProduct')
  findOne(@Payload('q') q: string) {
    return this.productsService.findOne(q);
  }

  @MessagePattern('updateProduct')
  update(@Payload() { id, ...changes }: UpdateProductDto) {
    return this.productsService.update(id, changes);
  }

  @MessagePattern('removeProduct')
  remove(@Payload() { id }: ProductIdDto) {
    return this.productsService.remove(id);
  }

  @MessagePattern('validateProducts')
  async validateProducts(
    @Payload() { ids }: ValidateProductsDto,
    @Ctx() context: NatsContext,
  ) {
    const headers = context.getHeaders() as MsgHdrs | undefined;
    const requestId = headers?.get('x-request-id');
    if (!requestId) {
      return this.productsService.validateProducts(ids);
    }

    const startedAt = performance.now();
    let outcome = 'error';
    try {
      const products = await this.productsService.validateProducts(ids);
      outcome = 'success';
      return products;
    } finally {
      this.logger.log({
        service: 'products-ms',
        operation: 'validateProducts',
        requestId,
        outcome,
        durationMs: Math.round(performance.now() - startedAt),
      });
    }
  }
}
