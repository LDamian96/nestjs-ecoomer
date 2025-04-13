// src/config/cache.config.ts
import { registerAs } from '@nestjs/config';
import {IsInt, IsNotEmpty, IsOptional, IsString, Max, Min, validateSync} from 'class-validator';
import { plainToClass } from 'class-transformer';
class CacheConfig {
    @IsString()
    @IsNotEmpty()
    REDIS_HOST: string = 'localhost';

    @IsInt()
    @Min(0)
    @Max(65535)
    @IsOptional()
    REDIS_PORT: number = 6379;

    @IsString()
    @IsOptional()
    REDIS_PASSWORD?: string;

    @IsInt()
    @Min(0)
    @IsOptional()
    REDIS_DB?: number = 0;

    @IsInt()
    @Min(0)
    @IsOptional()
    REDIS_TTL?: number = 3600;
}
export default registerAs('cache', () => {
    const validatedConfig = plainToClass(CacheConfig, process.env, { enableImplicitConversion: true });
    const errors = validateSync(validatedConfig, { skipMissingProperties: false });
    if (errors.length > 0) {
        throw new Error(errors.toString());
    }
    return validatedConfig

});