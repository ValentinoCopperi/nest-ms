import {
  Controller,
  HttpStatus,
  UsePipes,
  ValidationPipe,
} from '@nestjs/common';
import { MessagePattern, Payload, RpcException } from '@nestjs/microservices';
import { ProductsService } from './products.service';
import { CreateProductDto } from './dto/create-product.dto';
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
  constructor(private readonly productsService: ProductsService) {}

  @MessagePattern('createProduct')
  create(@Payload() createProductDto: CreateProductDto) {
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
  validateProducts(@Payload() { ids }: ValidateProductsDto) {
    return this.productsService.validateProducts(ids);
  }
}
