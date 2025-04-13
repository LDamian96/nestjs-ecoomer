// src/modules/products/dto/update-product.dto.ts
import { PartialType } from '@nestjs/mapped-types';
import { CreateProductDto } from './create-product.dto';
import {
  IsString,
  IsOptional,
  IsNumber,
  Min,
  IsInt,
  IsBoolean,
  IsUUID,
  IsArray,
  ArrayMinSize,
  Matches, // Importa Matches
  IsPositive, // Importa IsPositive
  MinLength
} from 'class-validator';
import { Type } from 'class-transformer'; // Importa Type

/**
 * DTO para actualizar un producto existente.
 */
export class UpdateProductDto extends PartialType(CreateProductDto) {
  // Las validaciones específicas se heredan de CreateProductDto
  // y PartialType las hace opcionales automáticamente.
  // Solo necesitamos redefinir o agregar validaciones si son *diferentes* en la actualización.

  // Redefinimos las propiedades con IsOptional para claridad (aunque PartialType ya lo hace)
  @IsString({ message: 'El nombre debe ser una cadena de texto' })
  @IsOptional()
  @MinLength(3, { message: 'El nombre debe tener al menos 3 caracteres' })
  name?: string;

  @IsString({ message: 'La descripción debe ser una cadena de texto' })
  @IsOptional()
  description?: string;

  @IsNumber({ maxDecimalPlaces: 2 }, { message: 'El precio debe ser un número con máximo 2 decimales' })
  @IsPositive({ message: 'El precio debe ser un número positivo' })
  @IsOptional()
  @Type(() => Number) // Asegura la transformación a número
  price?: number;

  @IsString({ message: 'El SKU debe ser una cadena de texto' })
  @IsOptional()
  sku?: string;

  @IsInt({ message: 'El stock debe ser un número entero' })
  @Min(0, { message: 'El stock no puede ser negativo' })
  @IsOptional()
  stock?: number;

  @IsArray({ message: 'Las imágenes deben ser un array de URLs' })
  @IsString({ each: true, message: 'Cada URL de imagen debe ser una cadena de texto' })
  @IsOptional()
  images?: string[];

  @IsBoolean({ message: 'isActive debe ser un valor booleano' })
  @IsOptional()
  isActive?: boolean;

  @IsString({ message: 'La marca debe ser una cadena de texto' })
  @IsOptional()
  brand?: string;

  @IsNumber({}, { message: 'El peso debe ser un número' })
  @IsPositive({ message: 'El peso debe ser positivo' })
  @IsOptional()
  @Type(() => Number) // Asegura la transformación a número
  weight?: number;

  @IsString({ message: 'Las dimensiones deben ser una cadena de texto' })
  @IsOptional()
  dimensions?: string;

  @IsString({ message: 'El slug debe ser una cadena de texto' })
  @IsOptional()
  @Matches(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, {
    message: 'El slug solo puede contener letras minúsculas, números y guiones (-). No puede empezar ni terminar con guion, ni tener guiones consecutivos.'
  })
  slug?: string;

  // --- Campos de Dropshipping ---
  @IsUUID('4', { message: 'El ID del proveedor debe ser un UUID válido' })
  @IsOptional()
  supplierId?: string | null; // Permitir null para desconectar

  @IsString()
  @IsOptional()
  dropshippingSku?: string;

  @IsNumber({ maxDecimalPlaces: 2 }, { message: 'El precio de dropshipping debe ser un número con máximo 2 decimales' })
  @IsPositive({ message: 'El precio de dropshipping debe ser positivo' })
  @IsOptional()
  @Type(() => Number) // Asegura la transformación a número
  dropshippingPrice?: number;

  @IsInt({ message: 'El stock de dropshipping debe ser un número entero' })
  @Min(0, { message: 'El stock de dropshipping no puede ser negativo' })
  @IsOptional()
  dropshippingStock?: number;

  @IsNumber({}, { message: 'El peso de dropshipping debe ser un número' })
  @IsPositive({ message: 'El peso de dropshipping debe ser positivo' })
  @IsOptional()
  @Type(() => Number) // Asegura la transformación a número
  dropshippingWeight?: number;

  @IsString({ message: 'Las dimensiones de dropshipping deben ser una cadena de texto' })
  @IsOptional()
  dropshippingDimensions?: string;
  // --- Fin Campos de Dropshipping ---

  /**
   * Array de IDs (UUIDs) de las categorías a las que pertenece el producto.
   * Si se proporciona, reemplaza completamente las categorías existentes.
   * @example ["uuid-categoria-3"]
   */
  @IsArray({ message: 'Las categorías deben ser un array de IDs' })
  @IsUUID('4', { each: true, message: 'Cada ID de categoría debe ser un UUID válido' })
  @IsOptional()
  @ArrayMinSize(1, { message: 'Si actualiza categorías, debe proporcionar al menos una' })
  categories?: string[];

  /**
   * Array de IDs (UUIDs) de los valores de atributo a asociar con el producto.
   * Si se proporciona, reemplaza completamente los atributos existentes.
   * @example ["uuid-valor-atributo-3", "uuid-valor-atributo-4"]
   */
  @IsArray({ message: 'Los valores de atributo deben ser un array de IDs' })
  @IsUUID('4', { each: true, message: 'Cada ID de valor de atributo debe ser un UUID válido' })
  @IsOptional()
  attributeValueIds?: string[];
}