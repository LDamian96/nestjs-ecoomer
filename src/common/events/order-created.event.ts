// src/common/events/order-created.event.ts
// Asegúrate que la ruta a la interfaz sea correcta

import { OrderWithDetails } from "src/orders/interfaces/order-with-details.interface";

export class OrderCreatedEvent {
    constructor(public readonly order: OrderWithDetails) {}
}