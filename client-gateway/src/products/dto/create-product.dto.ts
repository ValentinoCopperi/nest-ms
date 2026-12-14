import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateIf,
} from 'class-validator';

export class CreateProductDto {
  @ApiProperty({ minLength: 1, maxLength: 100, example: 'remera-nike' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  slug: string;

  @ApiPropertyOptional({ maxLength: 150, example: 'Remera Nike' })
  @ValidateIf((_, value) => value !== undefined)
  @IsString()
  @Matches(/\S/)
  @MaxLength(150)
  name?: string;

  @ApiPropertyOptional({
    type: 'string',
    nullable: true,
    maxLength: 1000,
    example: 'Remera de algodón.',
  })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  description?: string | null;

  @ApiProperty({
    minimum: 1,
    maximum: 9999999999999.99,
    multipleOf: 0.01,
    example: 150.25,
  })
  @IsNumber()
  @Min(1)
  @Max(9999999999999.99)
  price: number;

  @ApiPropertyOptional({
    description: 'Disponible para nuevas órdenes.',
    example: true,
  })
  @ValidateIf((_, value) => value !== undefined)
  @IsBoolean()
  active?: boolean;
}
