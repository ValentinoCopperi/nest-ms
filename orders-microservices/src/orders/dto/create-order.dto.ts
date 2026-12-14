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

class OrderItemDto {
  @IsInt()
  @IsPositive()
  @Max(2147483647)
  productId: number;

  @IsInt()
  @IsPositive()
  @Max(2147483647)
  quantity: number;

  @IsOptional()
  @IsNumber()
  @IsPositive()
  price?: number;
}

export class CreateOrderDto {
  @ValidateIf((_, value) => value !== undefined)
  @IsUUID('4')
  customerId?: string;

  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => OrderItemDto)
  items: OrderItemDto[];
}
