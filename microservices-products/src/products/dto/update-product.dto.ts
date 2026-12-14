import { IntersectionType, PartialType } from '@nestjs/mapped-types';
import { IsInt, Max, Min } from 'class-validator';
import { CreateProductDto } from './create-product.dto';

export class ProductIdDto {
  @IsInt()
  @Min(1)
  @Max(2147483647)
  id: number;
}

export class UpdateProductDto extends IntersectionType(
  ProductIdDto,
  PartialType(CreateProductDto, { skipNullProperties: false }),
) {}
