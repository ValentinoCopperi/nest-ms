import { ApiProperty } from '@nestjs/swagger';
import { ArrayMinSize, IsArray, IsInt, IsPositive, Max } from 'class-validator';

export class ValidateProductsDto {
  @ApiProperty({
    type: 'array',
    minItems: 1,
    items: { type: 'integer', minimum: 1, maximum: 2147483647 },
    example: [1, 2, 1],
  })
  @IsArray()
  @ArrayMinSize(1)
  @IsInt({ each: true })
  @IsPositive({ each: true })
  @Max(2147483647, { each: true })
  ids: number[];
}
