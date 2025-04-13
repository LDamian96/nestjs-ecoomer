// src/wishlist/dto/toggle-wishlist-item.dto.ts
import { IsNotEmpty, IsUUID } from 'class-validator';

/**
 * DTO para añadir o quitar un producto de la lista de deseos.
 */
export class ToggleWishlistItemDto {
  /**
   * ID (UUID) del producto a añadir o quitar.
   */
  @IsUUID('4', { message: 'El ID del producto debe ser un UUID válido' })
  @IsNotEmpty({ message: 'El ID del producto es obligatorio' })
  productId: string;
}