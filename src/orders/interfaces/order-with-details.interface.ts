// src/modules/orders/interfaces/order-with-details.interface.ts
import { Order, User, Address, Payment } from '@prisma/client';
import { OrderItemWithProduct } from './order-item-with-product.interface';

// Define la estructura completa de un pedido para las respuestas de la API
export interface OrderWithDetails extends Order {
  orderItems: OrderItemWithProduct[]; // Usa la interfaz anidada
  user?: Pick<User, 'id' | 'email' | 'firstName' | 'lastName'>; // Datos relevantes del usuario (si no es invitado)
  shippingAddress: Address; // Incluye la dirección de envío completa
  billingAddress: Address; // Incluye la dirección de facturación completa
  payment?: Payment; // Incluye detalles del pago si existe
  // dropshippingOrders?: DropshippingOrder[]; // Podríamos incluir esto más tarde
}