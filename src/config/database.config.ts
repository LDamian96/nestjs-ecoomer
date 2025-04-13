// src/config/database.config.ts
import { registerAs } from '@nestjs/config';
import { IsNotEmpty, IsString, validateSync } from 'class-validator';
import { plainToClass } from 'class-transformer';

class DatabaseConfig {
  @IsString()
  @IsNotEmpty()
  DATABASE_URL: string;
}

export default registerAs('database', () => {
    const validatedConfig = plainToClass(DatabaseConfig, process.env, { enableImplicitConversion: true});
    const errors = validateSync(validatedConfig, { skipMissingProperties: false });
    if (errors.length > 0) {
        throw new Error(errors.toString());
    }
    return validatedConfig
});