import { ApiProperty, PickType } from '@nestjs/swagger';
import { PageResponseDto } from '../../common/dtos/page-response.dto';
import { CreateProductDto } from './create-product.dto';

export class ProductResponseDto extends PickType(CreateProductDto, [
  'slug',
  'price',
] as const) {
  @ApiProperty({ type: 'integer', example: 1 })
  id: number;

  @ApiProperty({ example: 'Remera Nike' })
  name: string;

  @ApiProperty({
    type: 'string',
    nullable: true,
    example: 'Remera de algodón.',
  })
  description: string | null;

  @ApiProperty({ example: true })
  active: boolean;

  @ApiProperty({ type: 'string', format: 'date-time' })
  createdAt: string;

  @ApiProperty({ type: 'string', format: 'date-time' })
  updatedAt: string;
}

export class ProductsHealthResponseDto {
  @ApiProperty({ enum: ['ok'] })
  status: 'ok';

  @ApiProperty({ type: 'string', format: 'date-time' })
  timestap: string;
}

export class ProductPageDto extends PageResponseDto {
  @ApiProperty({ type: [ProductResponseDto] })
  items: ProductResponseDto[];
}
