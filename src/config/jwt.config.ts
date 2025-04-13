// src/config/jwt.config.ts
import { registerAs } from '@nestjs/config';
import { IsNotEmpty, IsOptional, IsString, validateSync, IsNumber, Min } from 'class-validator'; // Importa IsNumber, Min
import { plainToClass } from 'class-transformer';

class JwtConfig {
    @IsString()
    @IsNotEmpty()
    JWT_SECRET: string;

    @IsString()
    @IsOptional()
    JWT_EXPIRES_IN?: string = '1h'; // Mantenemos string para jwt.sign

    @IsString()
    @IsNotEmpty()
    JWT_REFRESH_SECRET: string;

    // CAMBIO: Usar número para milisegundos
    @IsNumber()
    @Min(1) // Debe ser al menos 1 milisegundo
    @IsOptional()
    JWT_REFRESH_EXPIRES_IN_MS?: number = 7 * 24 * 60 * 60 * 1000; // 7 días en milisegundos por defecto

    @IsString()
    @IsNotEmpty()
    JWT_REMEMBER_DEVICE_SECRET: string;
}

export default registerAs('jwt', () => {
    const validatedConfig = plainToClass(JwtConfig, process.env, { enableImplicitConversion: true });
    const errors = validateSync(validatedConfig, { skipMissingProperties: false });

    if (errors.length > 0) {
        throw new Error(errors.toString());
    }
    // Asegurarse de que JWT_REFRESH_SECRET exista si se usan refresh tokens
    if (!validatedConfig.JWT_REFRESH_SECRET) {
        console.warn("WARN: JWT_REFRESH_SECRET is not set. Refresh token functionality might not work correctly.");
        // Podrías lanzar un error aquí si el refresh token es obligatorio
        // throw new Error("JWT_REFRESH_SECRET is required in environment variables.");
    }
    return validatedConfig;
});