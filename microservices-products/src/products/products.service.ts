import { HttpStatus, Injectable, Logger } from '@nestjs/common';
import { CreateProductRequestDto } from './dto/create-product-request.dto';
import { UpdateProductDto } from './dto/update-product.dto';
import { FilterProductsDto } from './dto/filter-products.dto';
import { RpcException } from '@nestjs/microservices';
import { Prisma, type Product } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { S3Service } from '../s3/s3.service';
import { prepareProductImage } from './product-image';

const productImages = {
  orderBy: [{ position: 'asc' }, { id: 'asc' }],
} satisfies Prisma.Product$imagesArgs;

type ProductWithImages = Prisma.ProductGetPayload<{
  include: { images: true };
}>;

function productResponse(product: Product) {
  return {
    ...product,
    name: product.name ?? product.slug,
    price: product.price.toNumber(),
  };
}

@Injectable()
export class ProductsService {
  private readonly logger = new Logger(ProductsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly s3: S3Service,
  ) {}

  async create({
    slug,
    name,
    description,
    price,
    active,
    imageBase64,
  }: CreateProductRequestDto) {
    const amount = this.decimalPrice(price);
    const image =
      imageBase64 === undefined ? undefined : prepareProductImage(imageBase64);
    if (image) {
      await this.s3.putObject(
        image.record.objectKey,
        image.body,
        image.record.contentType,
      );
    }

    let product: ProductWithImages;
    try {
      product = await this.prisma.product.create({
        data: {
          slug,
          name: name?.trim() ?? slug,
          description,
          price: amount,
          active,
          images: image ? { create: image.record } : undefined,
        },
        include: { images: productImages },
      });
    } catch (error: unknown) {
      if (image) {
        await this.cleanUnattachedImage(
          image.record.id,
          image.record.objectKey,
        );
      }
      this.handleWriteError(error, { slug });
    }
    return this.productWithImagesResponse(product);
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
      include: { images: productImages },
    });
    return {
      items: await Promise.all(
        products
          .slice(0, limit)
          .map((product) =>
            this.productWithImagesResponse(product, {
              includeThumbnails: true,
            }),
          ),
      ),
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
            include: { images: productImages },
          });

    if (!product) {
      throw new RpcException({
        statusCode: HttpStatus.NOT_FOUND,
        message: `Product with ${isNumericId ? `ID: ${Number(q)}` : `SLUG: ${q}`} not found`,
      });
    }

    return this.productWithImagesResponse(product, { includeThumbnails: true });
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
      const [images, product] = await this.prisma.$transaction([
        this.prisma.productImage.findMany({
          where: { productId: id },
          select: { objectKey: true },
        }),
        this.prisma.product.delete({
          where: { id },
          select: { id: true },
        }),
      ]);
      await Promise.all(
        images.map(({ objectKey }) => this.deleteImage(objectKey)),
      );
      return product;
    } catch (error: unknown) {
      this.handleWriteError(error, { id });
    }
  }

  private async productWithImagesResponse(
    { images, ...product }: ProductWithImages,
    { includeThumbnails = false } = {},
  ) {
    return {
      ...productResponse(product),
      images: await Promise.all(
        images.map(
          async ({ id, objectKey, contentType, sizeBytes, position }) => {
            const [url, thumbnailUrl] = await Promise.all([
              this.s3.downloadUrl(objectKey),
              includeThumbnails
                ? this.s3.thumbnailDownloadUrl(`productos/${id}/thumb-320.webp`)
                : undefined,
            ]);
            return {
              id,
              contentType,
              sizeBytes,
              position,
              url,
              ...(thumbnailUrl ? { thumbnailUrl } : {}),
            };
          },
        ),
      ),
    };
  }

  private async cleanUnattachedImage(id: string, objectKey: string) {
    try {
      const persisted = await this.prisma.productImage.findUnique({
        where: { id },
        select: { id: true },
      });
      if (!persisted) {
        await this.deleteImage(objectKey);
      }
    } catch {
      this.logger.warn(`Could not verify whether image ${id} was saved`);
    }
  }

  private async deleteImage(objectKey: string) {
    try {
      await this.s3.deleteObject(objectKey);
    } catch {
      this.logger.warn(`Could not delete product image ${objectKey}`);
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
