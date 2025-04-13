
// src/reviews/dto/update-review.dto.ts
import { PartialType } from '@nestjs/mapped-types';
import { CreateReviewDto } from './create-review.dto';
import { IsBoolean, IsOptional, IsInt, Min, Max, IsString, MaxLength } from 'class-validator';

export class UpdateReviewDto { // No extiende PartialType para control más fino
  /**
   * Nueva calificación (opcional).
   */
  @IsOptional()
  @IsInt({ message: 'La calificación debe ser un número entero' })
  @Min(1, { message: 'La calificación mínima es 1' })
  @Max(5, { message: 'La calificación máxima es 5' })
  rating?: number;

  /**
   * Nuevo comentario (opcional).
   */
  @IsOptional()
  @IsString({ message: 'El comentario debe ser una cadena de texto' })
  @MaxLength(1000, { message: 'El comentario no puede exceder los 1000 caracteres' })
  comment?: string;

  /**
   * Estado de aprobación de la reseña (opcional).
   */
  @IsOptional()
  @IsBoolean({ message: 'El estado de aprobación debe ser booleano' })
  approved?: boolean;
}