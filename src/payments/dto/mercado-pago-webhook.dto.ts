// src/payments/dto/mercado-pago-webhook.dto.ts
import { Type } from 'class-transformer';
import { IsString, IsNotEmpty, IsOptional, IsObject, ValidateNested, IsNumber, IsIn } from 'class-validator';

// Clases anidadas para simular estructura de MP
class MercadoPagoWebhookData {
    @IsString()
    @IsNotEmpty()
    id: string; // ID del pago o merchant_order en MP
}

/**
 * DTO simplificado para manejar notificaciones (webhooks/IPN) de Mercado Pago.
 * Adaptar según los eventos que necesites escuchar (ej: 'payment', 'merchant_order').
 * ¡VERIFICAR SIEMPRE LA FIRMA DEL WEBHOOK EN PRODUCCIÓN!
 */
export class MercadoPagoWebhookDto {
    /**
     * Tipo de notificación/evento (ej: 'payment').
     */
    @IsIn(['payment', 'merchant_order']) // Especifica tipos esperados
    @IsString()
    @IsNotEmpty()
    type: string;

    /**
     * Acción del evento (ej: 'payment.updated', 'payment.created').
     */
    @IsString()
    @IsNotEmpty()
    action: string;

    /**
     * Objeto que contiene el ID del recurso afectado (ej: el ID del pago).
     */
    @IsObject()
    @IsNotEmpty()
    @ValidateNested()
    @Type(() => MercadoPagoWebhookData)
    data: MercadoPagoWebhookData;

    // MP envía más campos como user_id, version, date_created, etc.
    // Añádelos aquí si los necesitas validar.
}