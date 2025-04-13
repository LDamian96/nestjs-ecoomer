// src/modules/cart/dto/add-to-cart.dto.ts
import { IsNotEmpty, IsUUID, IsInt, IsPositive, IsOptional } from 'class-validator';

/**
 * DTO para añadir un producto al carrito de compras.
 */
export class AddToCartDto {
  /**
   * El ID (UUID) del producto que se va a añadir.
   * @example "f1e1c5d6-1a2b-3c4d-5e6f-7a8b9c0d1234"
   */
  @IsUUID('4', { message: 'El ID del producto debe ser un UUID válido' })
  @IsNotEmpty({ message: 'El ID del producto es obligatorio' })
  productId: string;

  /**
   * La cantidad del producto a añadir. Debe ser un entero positivo.
   * @example 2
   * @default 1
   */
  @IsInt({ message: 'La cantidad debe ser un número entero' })
  @IsPositive({ message: 'La cantidad debe ser un número positivo mayor que cero' })
  @IsOptional() // Hacemos opcional para que pueda tomar un valor por defecto
  quantity?: number = 1; // Valor por defecto 1 si no se especifica
}