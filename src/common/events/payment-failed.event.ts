// src/common/events/payment-failed.event.ts
import { Payment, Order, User } from '@prisma/client';

export class PaymentFailedEvent {
     constructor(
        public readonly payment: Payment & { order?: Order & { user?: User } }
    ) {}
}