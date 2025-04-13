// src/config/payments.config.ts
import { registerAs } from '@nestjs/config';
import { IsNotEmpty, IsOptional, IsString, validateSync } from 'class-validator';
import { plainToClass } from 'class-transformer';

//Clase para validar los datos de pagos.
class PaymentsConfig {
    @IsString()
    @IsOptional() //  <- Cambiado a @IsOptional()
    STRIPE_SECRET_KEY?: string;

    @IsString()
    @IsOptional()//  <- Cambiado a @IsOptional()
    STRIPE_PUBLIC_KEY?: string;

    @IsString()
    @IsOptional()
    STRIPE_WEBHOOK_SECRET?: string;

    @IsString()
    @IsOptional() //  <- Cambiado a @IsOptional()
    PAYPAL_CLIENT_ID?: string;

    @IsString()
    @IsOptional() //  <- Cambiado a @IsOptional()
    PAYPAL_CLIENT_SECRET?: string;

    @IsString()
    @IsOptional()
    PAYPAL_MODE?: string = 'sandbox'; // Valor por defecto en desarrollo

}


export default registerAs('payments', () => {
    const validatedConfig = plainToClass(PaymentsConfig, process.env, { enableImplicitConversion: true });
    const errors = validateSync(validatedConfig, { skipMissingProperties: false });

    if (errors.length > 0) {
        throw new Error(errors.toString());
    }
    return { //Retornamos un objeto con la estructura deseada.
        stripe: {
            apiKey: validatedConfig.STRIPE_SECRET_KEY,
            publicKey: validatedConfig.STRIPE_PUBLIC_KEY,
            webhookSecret: validatedConfig.STRIPE_WEBHOOK_SECRET,
        },
        paypal: {
            clientId: validatedConfig.PAYPAL_CLIENT_ID,
            clientSecret: validatedConfig.PAYPAL_CLIENT_SECRET,
            mode: validatedConfig.PAYPAL_MODE,
        },
    }
});