// src/modules/cart/dto/update-cart-item.dto.ts
import { IsNotEmpty, IsInt, IsPositive } from 'class-validator';

/**
 * DTO para actualizar la cantidad de un ítem en el carrito.
 * La eliminación se manejará con un endpoint DELETE separado.
 */
export class UpdateCartItemDto {
  /**
   * La nueva cantidad del producto en el carrito.
   * Debe ser un entero positivo.
   * @example 3
   */
  @IsInt({ message: 'La cantidad debe ser un número entero' })
  @IsPositive({ message: 'La cantidad debe ser un número positivo mayor que cero' })
  @IsNotEmpty({ message: 'La cantidad es obligatoria para actualizar' })
  quantity: number;
}