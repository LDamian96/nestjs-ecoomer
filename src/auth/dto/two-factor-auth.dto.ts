// src/modules/auth/dto/two-factor-auth.dto.ts
import { IsNotEmpty, IsString, Length } from 'class-validator';

export class TwoFactorAuthDto {
  @IsString()
  @IsNotEmpty()
  @Length(6, 6) //  Asumiendo códigos de 6 dígitos
  code: string;
}