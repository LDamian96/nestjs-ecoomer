// src/modules/users/dto/update-user.dto.ts
import { PartialType } from '@nestjs/mapped-types'; //  Importa PartialType
import { CreateUserDto } from './create-user.dto';
import { IsArray, IsEnum, IsOptional } from 'class-validator';
import { Role } from '@prisma/client';

//  Extiende CreateUserDto y hace todos los campos opcionales
export class UpdateUserDto extends PartialType(CreateUserDto) {
    @IsOptional()
    @IsArray()
    @IsEnum(Role, { each: true })
    roles?: Role[];
}