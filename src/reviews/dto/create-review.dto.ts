// src/reviews/dto/create-review.dto.ts
import { IsNotEmpty, IsUUID, IsInt, Min, Max, IsOptional, IsString, MaxLength } from 'class-validator';

export class CreateReviewDto {
  /**
   * ID (UUID) del producto que se está reseñando.
   */
  @IsUUID('4', { message: 'El ID del producto debe ser un UUID válido' })
  @IsNotEmpty({ message: 'El ID del producto es obligatorio' })
  productId: string;

  /**
   * Calificación numérica (ej: 1 a 5 estrellas).
   */
  @IsInt({ message: 'La calificación debe ser un número entero' })
  @Min(1, { message: 'La calificación mínima es 1' })
  @Max(5, { message: 'La calificación máxima es 5' })
  @IsNotEmpty({ message: 'La calificación es obligatoria' })
  rating: number;

  /**
   * Comentario de texto sobre el producto (opcional).
   */
  @IsOptional()
  @IsString({ message: 'El comentario debe ser una cadena de texto' })
  @MaxLength(1000, { message: 'El comentario no puede exceder los 1000 caracteres' }) // Límite de ejemplo
  comment?: string;

  // Nota: userId se obtendrá del usuario autenticado (@CurrentUser)
  // Nota: approved podría tener un valor por defecto en el schema/servicio
}