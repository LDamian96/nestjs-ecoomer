// src/reviews/dto/find-reviews.dto.ts
import { IsOptional, IsInt, Min, Max, IsIn, IsUUID, IsString } from 'class-validator';
import { Type } from 'class-transformer';

export class FindReviewsDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'La página debe ser un número entero' })
  @Min(1, { message: 'La página debe ser al menos 1' })
  page?: number = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'La cantidad por página debe ser un número entero' })
  @Min(1)
  @Max(50) // Límite para reseñas
  per_page?: number = 10;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(5)
  rating?: number; // Filtrar por una calificación específica

  @IsOptional()
  @IsString()
  @IsIn(['asc', 'desc'])
  order?: 'asc' | 'desc' = 'desc'; // Por defecto, más recientes primero

  @IsOptional()
  @IsString()
  @IsIn(['createdAt', 'rating']) // Campos permitidos para ordenar
  orderBy?: 'createdAt' | 'rating' = 'createdAt';

  // No solemos necesitar filtrar reviews por usuario directamente aquí,
  // sino obtener las de un producto específico (se pasa productId como Param)
  // @IsOptional()
  // @IsUUID('4')
  // userId?: string;
}