// src/orders/dto/update-order-shipping.dto.ts
import { IsString, IsNotEmpty, IsOptional, IsBoolean } from 'class-validator';

/**
 * DTO para actualizar la información de envío de un pedido (Admin).
 */
export class UpdateOrderShippingDto {
    /**
     * El número de seguimiento proporcionado por el transportista.
     * @example "ABC123XYZ789"
     */
    @IsString()
    @IsNotEmpty({ message: 'El número de seguimiento no puede estar vacío.' })
    trackingNumber: string;

    /**
     * Opcional: Indica si se debe marcar también el pedido como 'SHIPPED'.
     * Si es true, el servicio actualizará el estado del pedido.
     * @default false
     */
    @IsBoolean({ message: 'Marcar como enviado debe ser un valor booleano.' })
    @IsOptional()
    markAsShipped?: boolean = false;
}