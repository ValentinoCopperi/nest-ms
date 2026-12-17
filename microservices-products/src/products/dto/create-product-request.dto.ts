import { IsBase64, MaxLength, ValidateIf } from 'class-validator';
import { maxProductImageBase64Length } from '../product-image';
import { CreateProductDto } from './create-product.dto';

export class CreateProductRequestDto extends CreateProductDto {
  @ValidateIf((_, value) => value !== undefined)
  @IsBase64()
  @MaxLength(maxProductImageBase64Length)
  imageBase64?: string;
}
