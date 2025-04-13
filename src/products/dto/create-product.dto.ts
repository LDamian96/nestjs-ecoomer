// src/modules/products/dto/create-product.dto.ts
import {
  IsString,
  IsNotEmpty,
  IsNumber,
  IsPositive,
  IsOptional,
  IsBoolean,
  IsArray,
  IsUUID,
  ArrayNotEmpty,
  ArrayMinSize,
  Min,
  Matches,
  MinLength,
  IsInt, // Importa Matches
} from 'class-validator';
import { Transform, Type } from 'class-transformer';

/**
 * DTO para crear un nuevo producto.
 */
export class CreateProductDto {
  @IsString({ message: 'El nombre debe ser una cadena de texto' })
  @IsNotEmpty({ message: 'El nombre no puede estar vacío' })
  @MinLength(3, { message: 'El nombre debe tener al menos 3 caracteres' }) // Añadida validación de longitud mínima
  name: string;

  @IsString({ message: 'La descripción debe ser una cadena de texto' })
  @IsOptional() // La descripción puede ser opcional
  description?: string;

  @IsNumber({ maxDecimalPlaces: 2 }, { message: 'El precio debe ser un número con máximo 2 decimales' })
  @IsPositive({ message: 'El precio debe ser un número positivo' })
  @IsNotEmpty({ message: 'El precio es obligatorio' })
  @Type(() => Number) // Asegura la transformación a número
  price: number;

  @IsString({ message: 'El SKU debe ser una cadena de texto' })
  @IsNotEmpty({ message: 'El SKU es obligatorio' })
  sku: string; // Código de referencia único

  @IsInt({ message: 'El stock debe ser un número entero' })
  @Min(0, { message: 'El stock no puede ser negativo' })
  @IsOptional()
  stock?: number = 0; // Valor por defecto: 0

  @IsArray({ message: 'Las imágenes deben ser un array de URLs' })
  @IsString({ each: true, message: 'Cada URL de imagen debe ser una cadena de texto' })
  @IsOptional()
  images?: string[] = [];

  @IsBoolean({ message: 'isActive debe ser un valor booleano' })
  @IsOptional()
  isActive?: boolean = true; // Por defecto, el producto está activo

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
  @IsNotEmpty({ message: 'El slug es obligatorio' })
  @Matches(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, {
    message: 'El slug solo puede contener letras minúsculas, números y guiones (-). No puede empezar ni terminar con guion, ni tener guiones consecutivos.'
  })
  slug: string; // Identificador único legible para URL

  // --- Campos de Dropshipping (Opcionales) ---
  @IsUUID('4', { message: 'El ID del proveedor debe ser un UUID válido' })
  @IsOptional()
  supplierId?: string;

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
   * @example ["uuid-categoria-1", "uuid-categoria-2"]
   */
  @IsArray({ message: 'Las categorías deben ser un array de IDs' })
  @IsUUID('4', { each: true, message: 'Cada ID de categoría debe ser un UUID válido' })
  @ArrayNotEmpty({ message: 'Debe proporcionar al menos una categoría' })
  @ArrayMinSize(1, { message: 'Debe proporcionar al menos una categoría' })
  categories: string[];

  /**
   * Array de IDs (UUIDs) de los valores de atributo a asociar con el producto.
   * @example ["uuid-valor-atributo-1", "uuid-valor-atributo-2"]
   */
  @IsArray({ message: 'Los valores de atributo deben ser un array de IDs' })
  @IsUUID('4', { each: true, message: 'Cada ID de valor de atributo debe ser un UUID válido' })
  @IsOptional()
  attributeValueIds?: string[];
}