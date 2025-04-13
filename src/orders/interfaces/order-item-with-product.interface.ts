// src/modules/orders/interfaces/order-item-with-product.interface.ts
import { OrderItem, Product } from '@prisma/client';

// Define la estructura de un OrderItem cuando incluye detalles del producto
export interface OrderItemWithProduct extends OrderItem {
  product: Pick<Product, 'id' | 'name' | 'slug' | 'images'>; // Selecciona campos específicos del producto
}