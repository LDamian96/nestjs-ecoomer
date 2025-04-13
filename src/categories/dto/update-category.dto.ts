import { PartialType } from '@nestjs/mapped-types';
import { CreateCategoryDto } from './create-category.dto';
import { IsOptional, IsString, IsUUID, Matches } from 'class-validator';


export class UpdateCategoryDto extends PartialType(CreateCategoryDto) {
     // Las validaciones se heredan y se hacen opcionales.
    // Redefinimos 'parentId' para permitir explícitamente 'null' y desconectar.
    @IsOptional()
    @IsUUID('4', { message: 'El ID de la categoría padre debe ser un UUID válido' })
    parentId?: string | null; // Permitir null para quitar el padre
}
