// src/modules/orders/dto/order-item.dto.ts
import { IsNotEmpty, IsUUID, IsInt, IsPositive } from 'class-validator';

/**
 * DTO para representar un ítem dentro de la solicitud de creación de pedido.
 */
export class OrderItemDto {
  /**
   * ID del producto (UUID).
   * @example "f1e1c5d6-1a2b-3c4d-5e6f-7a8b9c0d1234"
   */
  @IsUUID('4', { message: 'El ID del producto debe ser un UUID válido' })
  @IsNotEmpty({ message: 'El ID del producto es obligatorio' })
  productId: string;

  /**
   * Cantidad del producto. Debe ser un entero positivo.
   * @example 2
   */
  @IsInt({ message: 'La cantidad debe ser un número entero' })
  @IsPositive({ message: 'La cantidad debe ser mayor que cero' })
  @IsNotEmpty({ message: 'La cantidad es obligatoria' })
  quantity: number;
}