// src/config/app.config.ts
import { registerAs } from '@nestjs/config';
import { IsInt, IsNotEmpty, IsOptional, IsString, Max, Min } from 'class-validator';
import { plainToClass } from 'class-transformer';
import { validateSync } from 'class-validator';

// Clase para validación con class-validator
class AppConfig {
  @IsString()
  @IsNotEmpty()
  NODE_ENV: string = 'development';

  @IsInt()
  @Min(0)
  @Max(65535)
  @IsOptional()
  PORT: number = 3000;

  @IsString()
  @IsNotEmpty()
  HOST: string = 'localhost';

  @IsString()
  @IsOptional()
  APP_URL?: string;

  @IsString()
  @IsOptional()
  GLOBAL_PREFIX?: string = 'api';

  @IsString()
  @IsNotEmpty()
  TWO_FACTOR_APP_NAME: string = 'MiEcommerce'; // Nombre para la app de autenticación 2FA
}

export default registerAs('app', () => {
    const validatedConfig = plainToClass(AppConfig, process.env, { enableImplicitConversion: true });
    const errors = validateSync(validatedConfig, { skipMissingProperties: false });
    if (errors.length > 0) {
        throw new Error(errors.toString());
    }
    return validatedConfig;
});