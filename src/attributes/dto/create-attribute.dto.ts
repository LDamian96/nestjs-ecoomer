// src/modules/attributes/dto/create-attribute.dto.ts
import { IsNotEmpty, IsString, MinLength } from 'class-validator';

export class CreateAttributeDto {
  @IsString({ message: 'El nombre debe ser una cadena de texto' })
  @IsNotEmpty({ message: 'El nombre no puede estar vacío' })
  @MinLength(3, { message: 'El nombre debe tener al menos 3 caracteres' })
  name: string;
}