// src/wishlist/interfaces/wishlist-with-details.interface.ts
import { Wishlist, WishlistItem, Product } from '@prisma/client';

// Define un item de la wishlist con detalles del producto
interface WishlistItemWithProduct extends WishlistItem {
  product: Pick<Product, 'id' | 'name' | 'slug' | 'price' | 'images' | 'isActive'>; // Campos necesarios del producto
}

// Define la wishlist completa con sus items detallados
export interface WishlistWithDetails extends Wishlist {
  products: WishlistItemWithProduct[]; // Cambiado de 'items' a 'products' para claridad
}