import { ApiPropertyOptional, OmitType, PartialType } from '@nestjs/swagger';
import { IsEnum, ValidateIf } from 'class-validator';
import { CreateOrderDto } from './create-order.dto';
import { OrderStatus } from '../enum/order-status.enum';

export class UpdateOrderDto extends PartialType(
  OmitType(CreateOrderDto, ['customerId']),
  {
    skipNullProperties: false,
  },
) {
  @ApiPropertyOptional({ enum: OrderStatus, enumName: 'OrderStatus' })
  @ValidateIf((_, value) => value !== undefined)
  @IsEnum(OrderStatus)
  status?: OrderStatus;
}
