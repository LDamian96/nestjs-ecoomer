// src/payments/dto/mp-preference-response.dto.ts

/**
 * DTO para la respuesta al crear una preferencia de pago en Mercado Pago.
 * Contiene la información necesaria para que el frontend inicie el checkout.
 */
export class MercadoPagoPreferenceResponseDto {
    /**
     * ID de la preferencia generado por Mercado Pago.
     * El frontend puede usarlo con el SDK JS de MP.
     */
    preferenceId: string;

    /**
     * URL de inicialización del checkout (init_point).
     * El frontend puede redirigir al usuario a esta URL para el Checkout Pro.
     */
    initPoint: string;

     /**
     * URL de inicialización del checkout en el sandbox (para pruebas).
     */
    sandboxInitPoint: string;
}