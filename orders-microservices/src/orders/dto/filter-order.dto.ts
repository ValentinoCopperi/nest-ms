import {
  IsBoolean,
  IsDateString,
  IsIn,
  IsUUID,
  Matches,
  ValidateIf,
} from 'class-validator';
import { PaginationDto } from '../../common/dtos/pagination.dto';
import { OrderStatus } from '../../generated/prisma/enums';
import { OrderStatusList } from '../enum/order-status.enum';

const orderSortFields = [
  'createdAt',
  'updatedAt',
  'totalAmount',
  'totalItems',
] as const;
const sortDirections = ['asc', 'desc'] as const;
const calendarDate = /^[1-9]\d{3}-\d{2}-\d{2}$/;

export class FilterOrderDto extends PaginationDto {
  @ValidateIf((_, value) => value !== undefined)
  @IsIn(OrderStatusList, { message: 'Status must be a valid order status' })
  status?: OrderStatus;

  @ValidateIf((_, value) => value !== undefined)
  @IsUUID('4')
  customerId?: string;

  @ValidateIf((_, value) => value !== undefined)
  @IsBoolean()
  paid?: boolean;

  @ValidateIf((_, value) => value !== undefined)
  @Matches(calendarDate, { message: '$property must use YYYY-MM-DD' })
  @IsDateString({ strict: true })
  createdFrom?: string;

  @ValidateIf((_, value) => value !== undefined)
  @Matches(calendarDate, { message: '$property must use YYYY-MM-DD' })
  @IsDateString({ strict: true })
  createdTo?: string;

  @ValidateIf((_, value) => value !== undefined)
  @IsIn(orderSortFields)
  sortBy?: (typeof orderSortFields)[number];

  @ValidateIf((_, value) => value !== undefined)
  @IsIn(sortDirections)
  sortOrder?: (typeof sortDirections)[number];
}
