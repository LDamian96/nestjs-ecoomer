// src/common/events/payment-succeeded.event.ts
import { Payment, Order, User } from '@prisma/client';

// Incluimos datos del pago, pedido y usuario para el email
export class PaymentSucceededEvent {
  constructor(
      public readonly payment: Payment & { order?: Order & { user?: User } } // Anidamos para tener datos de usuario/pedido
  ) {}
}