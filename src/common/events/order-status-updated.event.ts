// src/common/events/order-status-updated.event.ts
// Asegúrate que la ruta a la interfaz sea correcta

import { OrderWithDetails } from "src/orders/interfaces/order-with-details.interface";

export class OrderStatusUpdatedEvent {
    constructor(
        public readonly order: OrderWithDetails,
        public readonly performingUserId: string | null
    ) {}
}