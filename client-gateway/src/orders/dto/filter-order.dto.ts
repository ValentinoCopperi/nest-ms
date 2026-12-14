import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsOptional } from 'class-validator';
import { PaginationDto } from 'src/common/dtos/pagination.dto';
import { OrderStatus, OrderStatusList } from '../enum/order-status.enum';

export class FilterOrderDto extends PaginationDto {
  @ApiPropertyOptional({ enum: OrderStatus, enumName: 'OrderStatus' })
  @IsOptional()
  @IsEnum(OrderStatusList, { message: 'Status must be a valid order status' })
  status: OrderStatus;
}
