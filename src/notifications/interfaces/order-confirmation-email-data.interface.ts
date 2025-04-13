// src/modules/notifications/interfaces/order-confirmation-email-data.interface.ts
// Asegúrate de que la ruta a OrderWithDetails sea correcta
import { OrderWithDetails } from '../../orders/interfaces/order-with-details.interface';

/**
 * Datos necesarios para el correo de confirmación de pedido.
 */
export interface OrderConfirmationEmailData {
  userEmail: string;
  userName: string; // O usar firstName
  order: OrderWithDetails; // Objeto completo del pedido con detalles
}