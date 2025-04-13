// src/payments/dto/initiate-payment.dto.ts
import { IsNotEmpty, IsUUID, IsEnum } from 'class-validator';
import { PaymentMethodEnum } from './payment-method.enum'; // Importa el Enum

/**
 * DTO para iniciar un proceso de pago para una orden específica,
 * indicando el método elegido por el usuario.
 */
export class InitiatePaymentDto {
  /**
   * ID de la orden para la cual se inicia el pago.
   * (Podría venir del path o del body, según diseño del controller)
   */
  @IsUUID('4')
  @IsNotEmpty()
  orderId: string;

  /**
   * Método de pago elegido.
   */
  @IsEnum(PaymentMethodEnum, { message: 'Método de pago inválido.'})
  @IsNotEmpty({ message: 'Se requiere un método de pago.'})
  paymentMethod: PaymentMethodEnum; // Usa el Enum

  // No se necesitan más datos aquí por ahora para MP o Yape manual
}