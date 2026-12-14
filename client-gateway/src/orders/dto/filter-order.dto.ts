import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsDateString,
  IsIn,
  IsUUID,
  Matches,
  ValidateIf,
} from 'class-validator';
import { PaginationDto } from '../../common/dtos/pagination.dto';
import { OrderStatus, OrderStatusList } from '../enum/order-status.enum';

const orderSortFields = [
  'createdAt',
  'updatedAt',
  'totalAmount',
  'totalItems',
] as const;
const sortDirections = ['asc', 'desc'] as const;
const calendarDate = /^[1-9]\d{3}-\d{2}-\d{2}$/;

export class FilterOrderDto extends PaginationDto {
  @ApiPropertyOptional({ enum: OrderStatus, enumName: 'OrderStatus' })
  @ValidateIf((_, value) => value !== undefined)
  @IsIn(OrderStatusList, { message: 'Status must be a valid order status' })
  status?: OrderStatus;

  @ApiPropertyOptional({ type: 'string', format: 'uuid' })
  @ValidateIf((_, value) => value !== undefined)
  @IsUUID('4')
  customerId?: string;

  @ApiPropertyOptional({
    type: 'boolean',
    description: 'Filtra por pago registrado.',
  })
  @Transform(({ value }: { value: unknown }) => {
    if (value === 'true') return true;
    if (value === 'false') return false;
    return value;
  })
  @ValidateIf((_, value) => value !== undefined)
  @IsBoolean()
  paid?: boolean;

  @ApiPropertyOptional({
    type: 'string',
    format: 'date',
    description: 'Día inicial de creación en UTC, inclusive.',
  })
  @ValidateIf((_, value) => value !== undefined)
  @Matches(calendarDate, { message: '$property must use YYYY-MM-DD' })
  @IsDateString({ strict: true })
  createdFrom?: string;

  @ApiPropertyOptional({
    type: 'string',
    format: 'date',
    description: 'Día final de creación en UTC, inclusive.',
  })
  @ValidateIf((_, value) => value !== undefined)
  @Matches(calendarDate, { message: '$property must use YYYY-MM-DD' })
  @IsDateString({ strict: true })
  createdTo?: string;

  @ApiPropertyOptional({ enum: orderSortFields, default: 'createdAt' })
  @ValidateIf((_, value) => value !== undefined)
  @IsIn(orderSortFields)
  sortBy?: (typeof orderSortFields)[number];

  @ApiPropertyOptional({ enum: sortDirections, default: 'desc' })
  @ValidateIf((_, value) => value !== undefined)
  @IsIn(sortDirections)
  sortOrder?: (typeof sortDirections)[number];
}
