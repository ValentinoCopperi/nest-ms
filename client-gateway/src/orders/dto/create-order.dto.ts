import {
  ArrayMinSize,
  IsArray,
  IsInt,
  IsNumber,
  IsOptional,
  IsPositive,
  IsUUID,
  ValidateIf,
  Max,
} from 'class-validator';
import { ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

class OrderItemDto {
  @ApiProperty({ type: 'integer', minimum: 1, maximum: 2147483647, example: 1 })
  @IsInt()
  @IsPositive()
  @Max(2147483647)
  productId: number;

  @ApiProperty({ type: 'integer', minimum: 1, maximum: 2147483647, example: 2 })
  @IsInt()
  @IsPositive()
  @Max(2147483647)
  quantity: number;

  @ApiPropertyOptional({
    minimum: 0,
    exclusiveMinimum: true,
    nullable: true,
    deprecated: true,
    description:
      'Campo de compatibilidad. La orden usa el precio del catálogo.',
  })
  @IsOptional()
  @IsNumber()
  @IsPositive()
  price?: number;
}

export class CreateOrderDto {
  @ApiPropertyOptional({ type: 'string', format: 'uuid' })
  @ValidateIf((_, value) => value !== undefined)
  @IsUUID('4')
  customerId?: string;

  @ApiProperty({ type: [OrderItemDto], minItems: 1 })
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => OrderItemDto)
  items: OrderItemDto[];
}
