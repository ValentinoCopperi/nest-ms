import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsBoolean, ValidateIf } from 'class-validator';
import { PaginationDto } from '../../common/dtos/pagination.dto';

export class FilterProductsDto extends PaginationDto {
  @ApiPropertyOptional({
    description: 'Filtra por disponibilidad para nuevas órdenes.',
  })
  @Transform(({ value }: { value: unknown }) => {
    if (value === 'true') return true;
    if (value === 'false') return false;
    return value;
  })
  @ValidateIf((_, value) => value !== undefined)
  @IsBoolean()
  active?: boolean;
}
