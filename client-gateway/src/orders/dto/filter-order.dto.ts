import { PaginationDto } from "src/common/dtos/pagination.dto";
import { OrderStatus, OrderStatusList } from "../enum/order-status.enum";
import { IsEnum, IsOptional } from "class-validator";


export class FilterOrderDto extends PaginationDto {


    @IsOptional()
    @IsEnum(OrderStatusList, { message: 'Status must be a valid order status'})
    status: OrderStatus;
}