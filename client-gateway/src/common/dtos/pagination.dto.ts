import { IsInt, IsOptional, IsPositive } from 'class-validator';
import { Type } from 'class-transformer';

export class PaginationDto {
  @IsOptional()
  @IsPositive()
  @Type(() => Number)
  @IsInt()
  page?: number = 1;

  @IsOptional()
  @IsPositive()
  @Type(() => Number)
  @IsInt()
  limit?: number = 10;
}
