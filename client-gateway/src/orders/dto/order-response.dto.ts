import { ApiProperty } from '@nestjs/swagger';
import { PageResponseDto } from '../../common/dtos/page-response.dto';
import { OrderStatus } from '../enum/order-status.enum';

class OrderItemResponseDto {
  @ApiProperty({ type: 'string', format: 'uuid' })
  id: string;

  @ApiProperty({ type: 'integer', example: 1 })
  productId: number;

  @ApiProperty({ type: 'string', nullable: true, example: 'remera-nike' })
  productSlug: string | null;

  @ApiProperty({ type: 'string', nullable: true, example: 'Remera Nike' })
  productName: string | null;

  @ApiProperty({ type: 'integer', example: 2 })
  quantity: number;

  @ApiProperty({ multipleOf: 0.01, example: 150 })
  price: number;

  @ApiProperty({ type: 'string', format: 'uuid' })
  orderId: string;
}

export class OrderResponseDto {
  @ApiProperty({ type: 'string', format: 'uuid', nullable: true })
  customerId: string | null;

  @ApiProperty({ type: 'string', format: 'uuid' })
  id: string;

  @ApiProperty({ multipleOf: 0.01, example: 300 })
  totalAmount: number;

  @ApiProperty({ type: 'integer', example: 2 })
  totalItems: number;

  @ApiProperty({ enum: OrderStatus, enumName: 'OrderStatus' })
  status: OrderStatus;

  @ApiProperty({ example: false })
  paid: boolean;

  @ApiProperty({ type: 'string', format: 'date-time', nullable: true })
  paidAt: string | null;

  @ApiProperty({ type: 'string', format: 'date-time' })
  createdAt: string;

  @ApiProperty({ type: 'string', format: 'date-time' })
  updatedAt: string;

  @ApiProperty({ type: [OrderItemResponseDto] })
  orderItem: OrderItemResponseDto[];
}

export class OrderPageDto extends PageResponseDto {
  @ApiProperty({ type: [OrderResponseDto] })
  items: OrderResponseDto[];
}
