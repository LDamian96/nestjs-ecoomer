// src/common/events/product-updated.event.ts
import { Product } from '@prisma/client';
import { UpdateProductDto } from 'src/products/dto/update-product.dto';

/**
 * Evento emitido cuando un producto es actualizado.
 */
export class ProductUpdatedEvent {
  constructor(
    public readonly performingUserId: string, // ID del usuario (Admin) que hizo el cambio
    public readonly productId: string,        // ID del producto afectado
    public readonly changes: UpdateProductDto, // Los datos que se intentaron actualizar (DTO)
    public readonly updatedProduct: Product,   // El estado final del producto
  ) {}
}