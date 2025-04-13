// src/common/events/order-paid.event.ts
import { Order } from '@prisma/client';

export class OrderPaidEvent {
    constructor(public readonly order: Order) {}
}