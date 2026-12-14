import { IntersectionType, OmitType, PartialType } from '@nestjs/mapped-types';
import { IsEnum, IsUUID, ValidateIf } from 'class-validator';
import { OrderStatus } from '../../generated/prisma/enums';
import { CreateOrderDto } from './create-order.dto';

export class OrderIdDto {
  @IsUUID()
  id: string;
}

export class UpdateOrderDto extends IntersectionType(
  OrderIdDto,
  PartialType(OmitType(CreateOrderDto, ['customerId']), {
    skipNullProperties: false,
  }),
) {
  @ValidateIf((_, value) => value !== undefined)
  @IsEnum(OrderStatus)
  status?: OrderStatus;
}
