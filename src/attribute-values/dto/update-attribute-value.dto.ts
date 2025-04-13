// src/modules/attribute-values/dto/update-attribute-value.dto.ts
import { PartialType } from '@nestjs/mapped-types'; // Usa PartialType de @nestjs/mapped-types
import { CreateAttributeValueDto } from './create-attribute-value.dto';
import { IsOptional, IsString, IsUUID } from 'class-validator';

/**
 * DTO para actualizar un valor de atributo existente.
 * Todas las propiedades son opcionales.
 */
export class UpdateAttributeValueDto extends PartialType(CreateAttributeValueDto) {
  /**
   * El nuevo valor específico del atributo (opcional).
   * @example "Azul"
   */
  @IsString({ message: 'El valor debe ser una cadena de texto' })
  @IsOptional()
  value?: string;

  /**
   * El nuevo ID del atributo al que pertenece este valor (opcional).
   * Debe ser un UUID válido.
   * @example "b2c3d4e5-f6a7-8b9c-0d1e-2f3a4b5c6d7e"
   */
  @IsString({ message: 'El ID del atributo debe ser una cadena de texto' })
  @IsOptional()
  @IsUUID('4', { message: 'El ID del atributo debe ser un UUID válido' })
  attributeId?: string;
}