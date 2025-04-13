// src/modules/categories/dto/create-category.dto.ts
import { IsNotEmpty, IsString, IsOptional, IsUUID, Matches, MinLength } from 'class-validator';
import { Transform } from 'class-transformer'; // Para generar el slug si no se proporciona

export class CreateCategoryDto {
  @IsString({ message: 'El nombre debe ser una cadena de texto' })
  @IsNotEmpty({ message: 'El nombre es obligatorio' })
  @MinLength(3, { message: 'El nombre debe tener al menos 3 caracteres' })
  name: string;

  @IsOptional()
  @IsString({ message: 'La descripción debe ser una cadena de texto' })
  description?: string;

  /**
   * Slug único para la URL (ej: ropa-hombre).
   * Si no se proporciona, se puede generar automáticamente a partir del nombre en el servicio.
   */
  @IsString({ message: 'El slug debe ser una cadena de texto' })
  @IsOptional() // Lo hacemos opcional aquí, el servicio lo generará si falta
  @Matches(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, {
    message: 'El slug solo puede contener letras minúsculas, números y guiones (-). No puede empezar ni terminar con guion, ni tener guiones consecutivos.'
  })
  slug?: string;

  /**
   * URL de la imagen de la categoría (opcional).
   */
  @IsOptional()
  @IsString({ message: 'La URL de la imagen debe ser una cadena de texto' })
  // Podrías añadir @IsUrl() si quieres validar que sea una URL válida
  image?: string;

  /**
   * ID de la categoría padre (si es una subcategoría).
   * Debe ser un UUID válido si se proporciona.
   */
  @IsOptional()
  @IsUUID('4', { message: 'El ID de la categoría padre debe ser un UUID válido' })
  parentId?: string;
}