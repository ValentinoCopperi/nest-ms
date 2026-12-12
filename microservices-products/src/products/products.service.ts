import { HttpStatus, Injectable } from '@nestjs/common';
import { CreateProductDto } from './dto/create-product.dto';
import { UpdateProductDto } from './dto/update-product.dto';
import { PaginationDto } from '../common/dtos/pagination.dto';
import { RpcException } from '@nestjs/microservices';
import { Prisma } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class ProductsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(createProductDto: CreateProductDto) {
    const { slug, price } = createProductDto;

    try {
      return await this.prisma.product.create({ data: { slug, price } });
    } catch (error: unknown) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new RpcException({
          statusCode: HttpStatus.CONFLICT,
          message: `Product with slug ${slug} already exists`,
        });
      }

      throw error;
    }
  }

  findAll(paginationDto: PaginationDto) {
    const { limit = 10, page = 1 } = paginationDto;

    return this.prisma.product.findMany({
      skip: (page - 1) * limit,
      take: limit,
      orderBy: { id: 'asc' },
    });
  }

  async findOne(q: string) {
    const isNumericId = /^\d+$/.test(q);
    const id = Number(q);
    const product =
      isNumericId && (!Number.isSafeInteger(id) || id > 2147483647)
        ? null
        : await this.prisma.product.findUnique({
            where: isNumericId ? { id } : { slug: q },
          });

    if (!product) {
      throw new RpcException({
        statusCode: HttpStatus.NOT_FOUND,
        message: `Product with ${isNumericId ? `ID: ${Number(q)}` : `SLUG: ${q}`} not found`,
      });
    }

    return product;
  }

  update(id: number, updateProductDto: UpdateProductDto) {
    const { id: __, ...data } = updateProductDto;

    return `This action updates a #${id} product`;
  }

  remove(id: number) {
    return `This action removes a #${id} product`;
  }

  async validateProducts(ids: number[]) {
    ids = Array.from(new Set(ids));

    const productsFound = await this.prisma.product.findMany({
      where: { id: { in: ids } },
      orderBy: { id: 'asc' },
    });

    if (productsFound.length !== ids.length) {
      const foundIds = new Set(productsFound.map((product) => product.id));
      throw new RpcException({
        statusCode: HttpStatus.BAD_REQUEST,
        message: `Products not found: ${ids.filter((id) => !foundIds.has(id)).join(', ')}`,
      });
    }

    return productsFound;
  }
}
