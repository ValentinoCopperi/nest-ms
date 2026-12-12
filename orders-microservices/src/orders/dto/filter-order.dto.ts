import { IsEnum, IsOptional } from 'class-validator';
import { OrderStatus } from '../../generated/prisma/enums';
import { OrderStatusList } from '../enum/order-status.enum';
import { PaginationDto } from '../../common/dtos/pagination.dto';

export class FilterOrderDto extends PaginationDto {
  @IsOptional()
  @IsEnum(OrderStatusList, { message: 'Status must be a valid order status' })
  status: OrderStatus;
}
