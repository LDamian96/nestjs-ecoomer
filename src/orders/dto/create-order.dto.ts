// src/modules/orders/dto/create-order.dto.ts
import { IsNotEmpty, IsUUID, IsArray, ArrayMinSize, ValidateNested, IsOptional, IsString } from 'class-validator';
import { Type } from 'class-transformer';
import { OrderItemDto } from './order-item.dto';

/**
 * DTO para crear un nuevo pedido.
 */
export class CreateOrderDto {
  /**
   * ID de la dirección de envío guardada por el usuario.
   * @example "a1b2c3d4-e5f6-7a8b-9c0d-1e2f3a4b5c6d"
   */
  @IsUUID('4', { message: 'El ID de la dirección de envío debe ser un UUID válido' })
  @IsNotEmpty({ message: 'El ID de la dirección de envío es obligatorio' })
  shippingAddressId: string;

  /**
   * ID de la dirección de facturación guardada por el usuario.
   * @example "b2c3d4e5-f6a7-8b9c-0d1e-2f3a4b5c6d7e"
   */
  @IsUUID('4', { message: 'El ID de la dirección de facturación debe ser un UUID válido' })
  @IsNotEmpty({ message: 'El ID de la dirección de facturación es obligatorio' })
  billingAddressId: string;

  /**
   * Array de ítems del pedido. Debe contener al menos un ítem.
   */

  /**
   * Notas adicionales para el pedido (opcional).
   * @example "Por favor, envolver para regalo."
   */
  @IsOptional()
  @IsString()
  notes?: string;

    /**
   * Código de promoción que el usuario desea aplicar (opcional).
   * @example "VERANO25"
   */
    @IsOptional()
    @IsString()
    @IsNotEmpty({ message: 'El código de promoción no puede ser vacío si se envía' }) // Evita enviar ""
    promotionCode?: string; // <-- AÑADIDO
  // NOTA: No se incluyen campos de guest (invitado) aquí.
  // La lógica inicial será solo para usuarios autenticados.
  // Se pueden añadir guestName, guestEmail si se implementa checkout de invitado.
}