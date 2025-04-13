// src/config/security.config.ts
import { registerAs } from '@nestjs/config';
import {IsInt, IsNotEmpty, IsOptional, IsString, Max, Min, validateSync, IsBoolean} from 'class-validator';
import { plainToClass } from 'class-transformer';

class CorsConfig {
    @IsString()
    @IsNotEmpty()
    origin: string | string[] | boolean; // string, array de strings, o booleano

    @IsString()
    @IsOptional()
    methods?: string = 'GET,HEAD,PUT,PATCH,POST,DELETE';

    @IsString()
    @IsOptional()
    allowedHeaders?: string;

    @IsBoolean()
    @IsOptional()
    credentials?: boolean = true;
}

class HelmetConfig {
    @IsBoolean()
    @IsOptional()
    contentSecurityPolicy?: boolean = true;
  // ... otras opciones de Helmet ...
}

class RateLimitConfig{
    @IsInt()
    @Min(1)
    @IsOptional()
    ttl?:number = 60;

    @IsInt()
    @Min(1)
    @IsOptional()
    limit?: number = 100;
}

class SecurityConfig {
    @IsOptional()
    cors?: CorsConfig; //  Sin inicialización

    @IsOptional()
    helmet?: HelmetConfig; //  Sin inicialización

    @IsOptional()
    rateLimit?: RateLimitConfig; // Sin inicialización
}
export default registerAs('security', () => {
    const validatedConfig = plainToClass(SecurityConfig, process.env, { enableImplicitConversion: true });
    const errors = validateSync(validatedConfig, { skipMissingProperties: false });
    if (errors.length > 0) {
        throw new Error(errors.toString());
    }
    return validatedConfig
});