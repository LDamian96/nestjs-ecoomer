// src/promotions/dto/apply-promotion.dto.ts
import { IsNotEmpty, IsString } from "class-validator";

export class ApplyPromotionDto {
    /**
     * El código de promoción que el usuario intenta aplicar.
     * @example "VERANO25"
     */
    @IsString()
    @IsNotEmpty()
    code: string;

    // Podríamos añadir el ID del carrito aquí si la lógica lo requiere,
    // pero por ahora asumiremos que el servicio obtiene el carrito del usuario actual.
    // @IsUUID('4') @IsOptional() cartId?: string;
}