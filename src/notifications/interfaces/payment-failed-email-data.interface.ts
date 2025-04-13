// src/modules/notifications/interfaces/payment-failed-email-data.interface.ts
import { Prisma } from '@prisma/client';

/**
 * Datos necesarios para el correo de pago fallido.
 */
export interface PaymentFailedEmailData {
    userEmail: string;
    userName: string;
    orderNumber: string;
    amount: Prisma.Decimal | number;
    // Podrías añadir el motivo del fallo si la pasarela lo proporciona
    // failureReason?: string;
    orderUrl: string;
    checkoutUrl?: string; // Un enlace para reintentar el pago
}