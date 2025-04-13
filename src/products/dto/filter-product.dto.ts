// src/modules/products/dto/filter-product.dto.ts
import {
  IsOptional, IsString, IsNumber, IsPositive, Min, Max, IsIn,
  IsArray, IsUUID, IsBoolean, IsInt
} from 'class-validator';
import { Transform, Type } from 'class-transformer';

/**
 * Helper function to transform query param strings ('true', 'false') to boolean.
 */
const transformBoolean = ({ value }: { value: string }): boolean | undefined => {
  if (value === 'true') return true;
  if (value === 'false') return false;
  return undefined; // Or keep original value for validator to catch error
};

/**
 * DTO para los parámetros de consulta de filtrado, búsqueda, ordenamiento y paginación de productos.
 * Incluye filtros comunes en e-commerce profesionales, todos opcionales.
 */
export class FilterProductDto {

  // --- Búsqueda y Paginación ---
  @IsOptional() @IsString() q?: string;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) page?: number = 1;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(100) per_page?: number = 10;

  // --- Ordenamiento ---
  @IsOptional() @IsString() @IsIn(['asc', 'desc']) order?: 'asc' | 'desc' = 'asc';
  @IsOptional() @IsString() orderBy?: string = 'createdAt'; // Ej: 'price', 'name', 'rating', 'createdAt'

  // --- Filtros Principales ---
  @IsOptional()
  @Transform(({ value }) => typeof value === 'string' ? value.split(',').map(id => id.trim()) : value)
  @IsArray() @IsUUID('4', { each: true }) categories?: string[]; // IDs de Categoría

  @IsOptional() @IsString() brand?: string; // Marca

  @IsOptional() @Type(() => Number) @IsNumber({ maxDecimalPlaces: 2 }) @Min(0) minPrice?: number; // Precio Mínimo
  @IsOptional() @Type(() => Number) @IsNumber({ maxDecimalPlaces: 2 }) @Min(0) maxPrice?: number; // Precio Máximo

  // --- Filtros de Atributos Específicos (Ejemplos Comunes) ---
  // Añadir lógica en el servicio para cada uno para consultar via relaciones
  @IsOptional() @IsString() attribute_color?: string; // Color (ej: "rojo", "azul")
  @IsOptional() @IsString() attribute_size?: string; // Talla (ej: "M", "L", "42")
  @IsOptional() @IsString() attribute_material?: string; // Material (ej: "algodon", "poliester")
  @IsOptional() @IsString() attribute_gender?: string; // Género (ej: "hombre", "mujer", "unisex")
  @IsOptional() @IsString() attribute_style?: string; // Estilo (ej: "casual", "deportivo", "formal")
  // Puedes añadir más atributos específicos aquí...
  // @IsOptional() @IsString() attribute_season?: string; // Temporada (ej: "verano")

  // --- Filtros de Estado/Etiquetas ---
  // La lógica en el servicio dependerá de si estos son campos directos en Product
  // o se calculan de otra forma (ej: comparando precio con precio_oferta)
  @IsOptional() @Transform(transformBoolean) @IsBoolean() isOnSale?: boolean; // ¿Está en oferta? (true/false)

  @IsOptional() @Transform(transformBoolean) @IsBoolean() isInStock?: boolean; // ¿Hay stock disponible? (true/false) - Podría requerir lógica > 0 en servicio

  @IsOptional() @Transform(transformBoolean) @IsBoolean() isNewArrival?: boolean; // ¿Es novedad? (true/false) - Podría requerir lógica de fechas en servicio

  @IsOptional() @Transform(transformBoolean) @IsBoolean() isFeatured?: boolean; // ¿Es producto destacado? (true/false)

  // --- Filtro por Valoración (Rating) ---
  @IsOptional() @Type(() => Number) @IsNumber() @Min(1) @Max(5) minRating?: number; // Valoración mínima (ej: 4 estrellas o más)

  // --- Otros Filtros Potenciales ---
  // @IsOptional() @IsString() collection?: string; // Filtrar por colección específica
  // @IsOptional() @IsDateString() dateAddedAfter?: string; // Productos añadidos después de una fecha
}