// src/modules/payments/dto/payment-webhook.dto.ts
import { IsNotEmpty, IsString, IsOptional, IsObject, IsEnum, IsUUID } from 'class-validator';
import { PaymentStatus } from '@prisma/client'; // Importa el enum si es necesario

/**
 * DTO para simular la recepción de datos desde un webhook de pasarela de pago.
 * La estructura real dependerá de la pasarela (Stripe, PayPal, etc.).
 */
export class PaymentWebhookDto {
  /**
   * Tipo de evento recibido del webhook (ej: 'charge.succeeded', 'payment_intent.payment_failed').
   */
  @IsString()
  @IsNotEmpty()
  eventType: string;

  /**
   * ID de la transacción o evento en el sistema de la pasarela de pago.
   */
  @IsString()
  @IsNotEmpty()
  transactionId: string;

  /**
   * ID de nuestra orden, que usualmente se envía a la pasarela y se recibe de vuelta.
   */
  @IsUUID('4')
  @IsNotEmpty()
  orderId: string; // O podría estar dentro de un objeto 'data' o 'metadata'

  /**
   * Nuevo estado del pago según la pasarela.
   * Podría necesitar mapeo a nuestro enum PaymentStatus.
   */
  @IsString() // O @IsEnum(AlgúnEnumExterno)
  @IsNotEmpty()
  status: string; // ej: 'succeeded', 'failed', 'paid', 'requires_action'

  /**
   * Datos adicionales o metadata enviados por la pasarela (opcional).
   */
  @IsOptional()
  @IsObject()
  data?: Record<string, any>;
}