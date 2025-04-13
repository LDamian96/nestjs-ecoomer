// src/modules/payments/dto/update-payment-status.dto.ts
import { IsEnum, IsNotEmpty } from 'class-validator';
import { PaymentStatus } from '@prisma/client'; // Importa el Enum de Prisma

/**
 * DTO para que un administrador actualice el estado de un pago.
 */
export class UpdatePaymentStatusDto {
  /**
   * El nuevo estado del pago.
   * @example PaymentStatus.PAID
   */
  @IsEnum(PaymentStatus, { message: `El estado debe ser uno de: ${Object.values(PaymentStatus).join(', ')}` })
  @IsNotEmpty({ message: 'El estado es obligatorio' })
  status: PaymentStatus;
}