// src/config/providers.config.ts
import { registerAs } from '@nestjs/config';
import { IsNotEmpty, IsOptional, IsString, validateSync } from 'class-validator';
import { plainToClass } from 'class-transformer';

class ProviderConfig {
    @IsString()
    @IsNotEmpty()
    apiKey: string;

    @IsString()
    @IsOptional()
    apiSecret?: string;

    @IsString()
    @IsOptional()
    webhookSecret?: string;

    @IsString()
    @IsOptional()
    baseUrl?: string;

    @IsString()
    @IsOptional()
    clientId?: string;

    @IsString()
    @IsOptional()
     clientSecret?: string;

    @IsString()
    @IsOptional()
     callbackUrl?: string;

    @IsString()
    @IsOptional()
    mode?: string;
}
class ProvidersConfig {
    @IsOptional()
    stripe?: ProviderConfig; // Sin inicialización

    @IsOptional()
    paypal?: ProviderConfig;// Sin inicialización

    @IsOptional()
    aliexpress?: ProviderConfig; // Sin inicialización

    @IsOptional()
    correos?: ProviderConfig; // Sin inicialización

    @IsOptional()
    starken?: ProviderConfig; // Sin inicialización

    @IsOptional()
    google?: ProviderConfig;// Sin inicialización

    @IsOptional()
    facebook?: ProviderConfig;// Sin inicialización
}

export default registerAs('providers', () => {
    const validatedConfig = plainToClass(ProvidersConfig, process.env, { enableImplicitConversion: true });
    const errors = validateSync(validatedConfig, { skipMissingProperties: false });
    if (errors.length > 0) {
        throw new Error(errors.toString());
    }
    return validatedConfig
});