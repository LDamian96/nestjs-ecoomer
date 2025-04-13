// src/modules/users/dto/user-id.dto.ts
import { IsNotEmpty, IsString, IsUUID } from 'class-validator';

export class UserIdDto {
@IsString()
@IsNotEmpty()
@IsUUID() // Valida que sea un UUID válido
id: string;
}