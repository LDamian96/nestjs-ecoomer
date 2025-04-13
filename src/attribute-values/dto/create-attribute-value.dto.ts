// src/modules/attribute-values/dto/create-attribute-value.dto.ts
import { IsNotEmpty, IsString, IsUUID } from 'class-validator';

/**
 * DTO para crear un nuevo valor de atributo.
 */
export class CreateAttributeValueDto {
  /**
   * El valor específico del atributo (ej: "Rojo", "M").
   * @example "Rojo"
   */
  @IsString({ message: 'El valor debe ser una cadena de texto' })
  @IsNotEmpty({ message: 'El valor no puede estar vacío' })
  value: string;

  /**
   * El ID del atributo al que pertenece este valor.
   * Debe ser un UUID válido.
   * @example "a1b2c3d4-e5f6-7a8b-9c0d-1e2f3a4b5c6d"
   */
  @IsString({ message: 'El ID del atributo debe ser una cadena de texto' })
  @IsNotEmpty({ message: 'El ID del atributo es obligatorio' })
  @IsUUID('4', { message: 'El ID del atributo debe ser un UUID válido' })
  attributeId: string;
}