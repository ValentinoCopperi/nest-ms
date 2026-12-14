import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsEmail,
  IsString,
  Matches,
  Max,
  MaxLength,
  ValidateIf,
} from 'class-validator';
import { PaginationDto } from '../common/dtos/pagination.dto';

export class CreateCustomerDto {
  @ApiProperty({ example: 'Ada Lovelace', maxLength: 150 })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @Matches(/\S/)
  @MaxLength(150)
  name: string;

  @ApiProperty({ example: 'ada@example.com', format: 'email', maxLength: 254 })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsEmail()
  @MaxLength(254)
  email: string;
}

export class UpdateCustomerDto extends PartialType(CreateCustomerDto, {
  skipNullProperties: false,
}) {}

export class SetCustomerStatusDto {
  @ApiProperty({ example: false })
  @IsBoolean()
  active: boolean;
}

export class CustomerResponseDto extends CreateCustomerDto {
  @ApiProperty({ type: 'string', format: 'uuid' })
  id: string;

  @ApiProperty({ example: true })
  active: boolean;

  @ApiProperty({ type: 'string', format: 'date-time' })
  createdAt: string;

  @ApiProperty({ type: 'string', format: 'date-time' })
  updatedAt: string;
}

export class CustomerPaginationDto extends PaginationDto {
  @ApiPropertyOptional({
    type: 'integer',
    minimum: 1,
    maximum: 10000,
    default: 1,
  })
  @Max(10000)
  override page = 1;

  @ApiPropertyOptional({
    type: 'integer',
    minimum: 1,
    maximum: 100,
    default: 10,
  })
  @Max(100)
  override limit = 10;
}

export class ListCustomersDto extends CustomerPaginationDto {
  @ApiPropertyOptional({ description: 'Filtra por estado del cliente.' })
  @Transform(({ value }: { value: unknown }) => {
    if (value === 'true') return true;
    if (value === 'false') return false;
    return value;
  })
  @ValidateIf((_, value) => value !== undefined)
  @IsBoolean()
  active?: boolean;

  @ApiPropertyOptional({
    description: 'Busca por nombre o correo.',
    maxLength: 100,
  })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @ValidateIf((_, value) => value !== undefined)
  @IsString()
  @MaxLength(100)
  search?: string;
}

class PageDto {
  @ApiProperty({ type: 'integer' })
  page: number;

  @ApiProperty({ type: 'integer' })
  limit: number;

  @ApiProperty()
  hasMore: boolean;
}

export class CustomerPageDto extends PageDto {
  @ApiProperty({ type: [CustomerResponseDto] })
  items: CustomerResponseDto[];
}

export class CustomerStatsDto {
  @ApiProperty({ type: 'integer' })
  total: number;

  @ApiProperty({ type: 'integer' })
  active: number;

  @ApiProperty({ type: 'integer' })
  inactive: number;
}

export class CreateCustomerNoteDto {
  @ApiProperty({
    maxLength: 1000,
    example: 'Prefiere recibir avisos por correo.',
  })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @Matches(/\S/)
  @MaxLength(1000)
  body: string;
}

export class CustomerNoteDto extends CreateCustomerNoteDto {
  @ApiProperty({ type: 'string', format: 'uuid' })
  id: string;

  @ApiProperty({ type: 'string', format: 'uuid' })
  customerId: string;

  @ApiProperty({ type: 'string', format: 'date-time' })
  createdAt: string;
}

export class CustomerNotePageDto extends PageDto {
  @ApiProperty({ type: [CustomerNoteDto] })
  items: CustomerNoteDto[];
}
