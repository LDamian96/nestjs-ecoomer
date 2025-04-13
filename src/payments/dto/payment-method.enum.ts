// src/payments/dto/payment-method.enum.ts
// Define los métodos de pago soportados
export enum PaymentMethodEnum {
    MERCADOPAGO = 'MERCADOPAGO', // Para Checkout Pro o API de MP
    YAPE = 'YAPE',             // Para pago manual con Yape QR
    TRANSFER = 'TRANSFER',       // Ejemplo: Transferencia bancaria manual
    // Añade otros como STRIPE, PAYPAL si los integras
}