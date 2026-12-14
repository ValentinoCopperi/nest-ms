import { ApiPropertyOptional } from '@nestjs/swagger';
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
  @ApiPropertyOptional({
    description: 'Filtra por disponibilidad para nuevas órdenes.',
  })
  @Transform(({ value }: { value: unknown }) => {
    if (value === 'true') return true;
    if (value === 'false') return false;
    return value;
  })
  @ValidateIf((_, value) => value !== undefined)
  @IsBoolean()
  active?: boolean;

  @ApiPropertyOptional({
    maxLength: 150,
    description: 'Busca por nombre o slug.',
  })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @ValidateIf((_, value) => value !== undefined)
  @IsString()
  @MaxLength(150)
  search?: string;

  @ApiPropertyOptional({ minimum: 0, maximum: 9999999999999.99 })
  @ValidateIf((_, value) => value !== undefined)
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @Max(9999999999999.99)
  minPrice?: number;

  @ApiPropertyOptional({ minimum: 0, maximum: 9999999999999.99 })
  @ValidateIf((_, value) => value !== undefined)
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @Max(9999999999999.99)
  maxPrice?: number;

  @ApiPropertyOptional({ enum: productSortFields, default: 'id' })
  @ValidateIf((_, value) => value !== undefined)
  @IsIn(productSortFields)
  sortBy?: (typeof productSortFields)[number];

  @ApiPropertyOptional({ enum: sortDirections, default: 'asc' })
  @ValidateIf((_, value) => value !== undefined)
  @IsIn(sortDirections)
  sortOrder?: (typeof sortDirections)[number];
}
