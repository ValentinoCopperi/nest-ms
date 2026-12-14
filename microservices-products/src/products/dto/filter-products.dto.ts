import { IsBoolean, ValidateIf } from 'class-validator';
import { PaginationDto } from '../../common/dtos/pagination.dto';

export class FilterProductsDto extends PaginationDto {
  @ValidateIf((_, value) => value !== undefined)
  @IsBoolean()
  active?: boolean;
}
