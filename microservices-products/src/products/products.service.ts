import { HttpStatus, Injectable } from '@nestjs/common';
import { CreateProductDto } from './dto/create-product.dto';
import { UpdateProductDto } from './dto/update-product.dto';
import { FilterProductsDto } from './dto/filter-products.dto';
import { RpcException } from '@nestjs/microservices';
import { Prisma, type Product } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';

function productResponse(product: Product) {
  return {
    ...product,
    name: product.name ?? product.slug,
    price: product.price.toNumber(),
  };
}

@Injectable()
export class ProductsService {
  constructor(private readonly prisma: PrismaService) {}

  async create({ slug, name, description, price, active }: CreateProductDto) {
    try {
      const product = await this.prisma.product.create({
        data: {
          slug,
          name: name?.trim() ?? slug,
          description,
          price: this.decimalPrice(price),
          active,
        },
      });
      return productResponse(product);
    } catch (error: unknown) {
      this.handleWriteError(error, { slug });
    }
  }

  async findAll({
    limit = 10,
    page = 1,
    active,
    search,
    minPrice,
    maxPrice,
    sortBy = 'id',
    sortOrder = 'asc',
  }: FilterProductsDto) {
    if (
      minPrice !== undefined &&
      maxPrice !== undefined &&
      minPrice > maxPrice
    ) {
      throw new RpcException({
        statusCode: HttpStatus.BAD_REQUEST,
        message: 'minPrice must be less than or equal to maxPrice',
      });
    }

    // Prisma implements contains with LIKE. Escape its wildcard characters.
    const term = search?.replace(/[\\%_]/g, '\\$&');
    const products = await this.prisma.product.findMany({
      skip: (page - 1) * limit,
      take: limit + 1,
      where: {
        active,
        price: { gte: minPrice, lte: maxPrice },
        OR: term
          ? [{ slug: { contains: term } }, { name: { contains: term } }]
          : undefined,
      },
      orderBy:
        sortBy === 'id'
          ? { id: sortOrder }
          : [{ [sortBy]: sortOrder }, { id: sortOrder }],
    });
    return {
      items: products.slice(0, limit).map(productResponse),
      page,
      limit,
      hasMore: products.length > limit,
    };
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

    return productResponse(product);
  }

  async update(
    id: number,
    { slug, name, description, price, active }: Omit<UpdateProductDto, 'id'>,
  ) {
    const data = {
      slug,
      name: name?.trim(),
      description,
      price: price === undefined ? undefined : this.decimalPrice(price),
      active,
    };
    if (Object.values(data).every((value) => value === undefined)) {
      throw new RpcException({
        statusCode: HttpStatus.BAD_REQUEST,
        message: 'Provide at least one product field to update',
      });
    }

    try {
      const product = await this.prisma.product.update({
        where: { id },
        data,
      });
      return productResponse(product);
    } catch (error: unknown) {
      this.handleWriteError(error, { id, slug });
    }
  }

  async remove(id: number) {
    try {
      return await this.prisma.product.delete({
        where: { id },
        select: { id: true },
      });
    } catch (error: unknown) {
      this.handleWriteError(error, { id });
    }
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

    const inactiveIds = productsFound
      .filter(({ active }) => !active)
      .map(({ id }) => id);
    if (inactiveIds.length > 0) {
      throw new RpcException({
        statusCode: HttpStatus.BAD_REQUEST,
        message: `Products not active: ${inactiveIds.join(', ')}`,
      });
    }
    return productsFound.map(productResponse);
  }

  private decimalPrice(price: number) {
    const decimal = new Prisma.Decimal(price);
    if (decimal.decimalPlaces() > 2) {
      throw new RpcException({
        statusCode: HttpStatus.BAD_REQUEST,
        message: 'Price must have at most two decimal places',
      });
    }
    return decimal;
  }

  private handleWriteError(
    error: unknown,
    { id, slug }: { id?: number; slug?: string },
  ): never {
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === 'P2002' && slug !== undefined) {
        throw new RpcException({
          statusCode: HttpStatus.CONFLICT,
          message: `Product with slug ${slug} already exists`,
        });
      }
      if (error.code === 'P2025' && id !== undefined) {
        throw new RpcException({
          statusCode: HttpStatus.NOT_FOUND,
          message: `Product with ID: ${id} not found`,
        });
      }
    }
    throw error;
  }
}
