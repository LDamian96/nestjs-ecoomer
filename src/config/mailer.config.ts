// src/config/mailer.config.ts
import { registerAs } from '@nestjs/config';
import {
    IsString, IsNotEmpty, IsOptional, IsInt, Min, Max,
    IsBoolean, validateSync, IsEmail
} from 'class-validator';
import { plainToClass, Type } from 'class-transformer'; // Type puede que no sea necesario aquí

class MailerEnvValidation {
    @IsString() @IsNotEmpty() MAILER_HOST: string;
    @IsInt({ message: 'MAILER_PORT debe ser un número entero' })
    @Min(1) @Max(65535) @IsOptional()
    MAILER_PORT?: number = 465;
    @IsBoolean({ message: 'MAILER_SECURE debe ser un booleano' })
    @IsOptional()
    MAILER_SECURE?: boolean = true;
    @IsString() @IsOptional() MAILER_USER?: string;
    @IsString() @IsOptional() MAILER_PASSWORD?: string;
    @IsString() @IsNotEmpty() MAILER_DEFAULT_FROM_NAME: string;
    @IsEmail({}, { message: 'MAILER_DEFAULT_FROM_ADDRESS debe ser un email válido' })
    @IsNotEmpty()
    MAILER_DEFAULT_FROM_ADDRESS: string;
}

export default registerAs('mailer_config', () => {
    console.log('--- DEBUG MAILER CONFIG (ANTES DE plainToClass) ---');
    console.log('process.env.MAILER_HOST:', process.env.MAILER_HOST);
    console.log('process.env.MAILER_DEFAULT_FROM_NAME:', process.env.MAILER_DEFAULT_FROM_NAME);
    console.log('process.env.MAILER_DEFAULT_FROM_ADDRESS:', process.env.MAILER_DEFAULT_FROM_ADDRESS);
    console.log('--- FIN DEBUG (ANTES) ---');

    // CORRECCIÓN: Elimina 'excludeExtraneousValues: true'
    const validatedEnv = plainToClass(MailerEnvValidation, process.env, {
        enableImplicitConversion: true,
        // excludeExtraneousValues: true, // <-- ELIMINADO/COMENTADO
    });

    console.log('--- DEBUG MAILER CONFIG (DESPUÉS DE plainToClass) ---');
    console.log('Objeto validatedEnv:', validatedEnv);
    console.log('validatedEnv.MAILER_HOST:', validatedEnv.MAILER_HOST);
    console.log('validatedEnv.MAILER_DEFAULT_FROM_NAME:', validatedEnv.MAILER_DEFAULT_FROM_NAME);
    console.log('validatedEnv.MAILER_DEFAULT_FROM_ADDRESS:', validatedEnv.MAILER_DEFAULT_FROM_ADDRESS);
    console.log('--- FIN DEBUG (DESPUÉS) ---');


    const errors = validateSync(validatedEnv, { skipMissingProperties: false });

    if (errors.length > 0) {
        throw new Error(`Configuración de Mailer inválida [mailer.config.ts]: ${errors.toString()}`);
    }

    // Construir el objeto de configuración para nodemailer
    return {
        host: validatedEnv.MAILER_HOST,
        port: validatedEnv.MAILER_PORT,
        secure: validatedEnv.MAILER_SECURE,
        auth: (validatedEnv.MAILER_USER && validatedEnv.MAILER_PASSWORD)
            ? { user: validatedEnv.MAILER_USER, pass: validatedEnv.MAILER_PASSWORD }
            : undefined,
        defaultFromName: validatedEnv.MAILER_DEFAULT_FROM_NAME,
        defaultFromAddress: validatedEnv.MAILER_DEFAULT_FROM_ADDRESS,
    };
});