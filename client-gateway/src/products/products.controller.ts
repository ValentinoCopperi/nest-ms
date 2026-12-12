import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  NotFoundException,
  Param,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { ClientProxy, RpcException } from '@nestjs/microservices';
import { catchError, firstValueFrom, timeout } from 'rxjs';
import { PaginationDto } from 'src/common/dtos/pagination.dto';
import { NATS_SERVERS } from 'src/config/services';
import { CreateProductDto } from './dto/create-product.dto';
import { ValidateProductsDto } from './dto/validate-products.dto';

@Controller('products')
export class ProductsController {
  constructor(
    @Inject(NATS_SERVERS) private readonly productsClient: ClientProxy,
  ) {}

  @Post()
  createProduct(@Body() createProductDto: CreateProductDto) {
    return this.productsClient.send('createProduct', createProductDto).pipe(
      timeout(5000),
      catchError((error) => {
        throw new RpcException(error);
      }),
    );
  }

  @Get('health')
  productsHealth(){
    return {
      status : 'ok',
      timestap : new Date()
    }
  }

  @Get()
  getProducts(@Query() paginationDto: PaginationDto) {
    return this.productsClient.send('findAllProducts', paginationDto).pipe(
      catchError((error) => {
        throw new RpcException(error);
      }),
    );
  }

  @Post('validate')
  @HttpCode(HttpStatus.OK)
  validateProducts(@Body() validateProductsDto: ValidateProductsDto) {
    return this.productsClient
      .send('validateProducts', validateProductsDto)
      .pipe(
        catchError((error) => {
          throw new RpcException(error);
        }),
      );
  }

  @Get(':q')
  async getProductById(@Param('q') q: string) {
    return this.productsClient.send('findOneProduct', { q }).pipe(
      catchError((error) => {
        throw new RpcException(error);
      }),
    );
  }

  @Put(':id')
  updateProductById(@Param('id') id: string) {
    return `Product ${id} updated`;
  }

  @Delete(':id')
  deleteProductById(@Param('id') id: string) {
    return `Product ${id} deleted`;
  }
}
