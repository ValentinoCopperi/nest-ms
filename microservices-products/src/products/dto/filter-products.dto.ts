import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsIn,
  IsNumber,
  IsString,
  Max,
  MaxLength,
  Min,
  ValidateIf,
} from 'class-validator';
import { PaginationDto } from '../../common/dtos/pagination.dto';

const productSortFields = ['id', 'slug', 'price', 'createdAt'] as const;
const sortDirections = ['asc', 'desc'] as const;

export class FilterProductsDto extends PaginationDto {
  @ValidateIf((_, value) => value !== undefined)
  @IsBoolean()
  active?: boolean;

  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @ValidateIf((_, value) => value !== undefined)
  @IsString()
  @MaxLength(150)
  search?: string;

  @ValidateIf((_, value) => value !== undefined)
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @Max(9999999999999.99)
  minPrice?: number;

  @ValidateIf((_, value) => value !== undefined)
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @Max(9999999999999.99)
  maxPrice?: number;

  @ValidateIf((_, value) => value !== undefined)
  @IsIn(productSortFields)
  sortBy?: (typeof productSortFields)[number];

  @ValidateIf((_, value) => value !== undefined)
  @IsIn(sortDirections)
  sortOrder?: (typeof sortDirections)[number];
}
