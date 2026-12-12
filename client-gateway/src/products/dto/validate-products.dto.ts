import { ArrayMinSize, IsArray, IsInt, IsPositive, Max } from 'class-validator';

export class ValidateProductsDto {
  @IsArray()
  @ArrayMinSize(1)
  @IsInt({ each: true })
  @IsPositive({ each: true })
  @Max(2147483647, { each: true })
  ids: number[];
}
