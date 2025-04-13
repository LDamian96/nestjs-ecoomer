// src/modules/notifications/interfaces/order-status-update-email-data.interface.ts
import { OrderStatus } from '@prisma/client';
// Asegúrate de que la ruta a OrderWithDetails sea correcta


/**
 * Datos necesarios para el correo de actualización de estado del pedido.
 */
export interface OrderStatusUpdateEmailData {
    userEmail: string;
    userName: string;
    orderNumber: string;
    newStatus: OrderStatus; // El nuevo estado
    orderUrl: string; // Enlace para ver el pedido
    // Podrías añadir el trackingNumber si el estado es SHIPPED
    trackingNumber?: string;
}