// src/modules/products/dto/product-attributes.dto.ts
import { IsOptional, IsString } from 'class-validator';

export class ProductAttributesDto {
  @IsString()
  @IsOptional()
  color?: string;

  @IsString()
  @IsOptional()
  size?: string;

  @IsString()
  @IsOptional()
  material?: string;

  // Agrega aquí *todas* las otras propiedades que quieras permitir en 'attributes'
  // Por ejemplo:
  // @IsString()
  // @IsOptional()
  // style?: string;

  // @IsNumber()
  // @IsOptional()
  // warrantyYears?: number;
}