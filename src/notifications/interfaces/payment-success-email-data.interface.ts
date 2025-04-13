// src/modules/notifications/interfaces/payment-success-email-data.interface.ts
import { Prisma } from '@prisma/client';

/**
 * Datos necesarios para el correo de pago exitoso.
 */
export interface PaymentSuccessEmailData {
    userEmail: string;
    userName: string;
    orderNumber: string;
    amount: Prisma.Decimal | number; // Prisma usa Decimal, convertir si es necesario
    paymentMethod: string;
    transactionId?: string | null;
    orderUrl: string;
}