// src/modules/notifications/listeners/payment.listener.ts
import { Injectable, Logger } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { PaymentSucceededEvent } from '../../common/events/payment-succeeded.event'; // Ajusta ruta
import { PaymentFailedEvent } from '../../common/events/payment-failed.event';     // Ajusta ruta
import { NotificationsService } from '../notifications.service';
import { PaymentSuccessEmailData } from '../interfaces/payment-success-email-data.interface'; // Ajusta ruta
import { PaymentFailedEmailData } from '../interfaces/payment-failed-email-data.interface';   // Ajusta ruta
import { ConfigService } from '@nestjs/config'; // Para la URL base

@Injectable()
export class PaymentEventsListener {
    private readonly logger = new Logger(PaymentEventsListener.name);
    private readonly appUrl: string;

    constructor(
        private notificationsService: NotificationsService,
        private configService: ConfigService,
    ) {
         this.appUrl = this.configService.get<string>('app.appUrl', '');
    }

    /**
     * Maneja el evento 'payment.succeeded'.
     * @param payload - Payload con el Pago (y la Orden/Usuario anidados).
     */
    @OnEvent('payment.succeeded')
    async handlePaymentSucceededEvent(payload: PaymentSucceededEvent) {
        this.logger.log(`Evento payment.succeeded recibido para Pago ID: ${payload.payment.id}, Orden ID: ${payload.payment.orderId}`);
        const user = payload.payment.order?.user;
        const order = payload.payment.order;

        if (!user?.email || !order) {
            this.logger.warn(`Pago ${payload.payment.id} no tiene email de usuario u orden asociada. No se enviará email.`);
            return;
        }
        try {
            const orderUrl = `<span class="math-inline">\{this\.appUrl\}/account/orders/</span>{order.id}`;
            const emailData: PaymentSuccessEmailData = {
                userEmail: user.email,
                userName: user.firstName || 'Cliente',
                orderNumber: order.orderNumber,
                amount: payload.payment.amount,
                paymentMethod: payload.payment.paymentMethod,
                transactionId: payload.payment.transactionId,
                orderUrl: orderUrl,
            };
            // Llama al servicio (a implementar)
            await this.notificationsService.sendPaymentSuccessEmail(emailData);
            this.logger.log(`Correo de pago exitoso procesado para Orden ID ${order.id}`);
        } catch (error) {
            this.logger.error(
                `Error al procesar evento payment.succeeded para Pago ID ${payload.payment.id}: ${error.message}`,
                error.stack
            );
        }
    }

    /**
     * Maneja el evento 'payment.failed'.
     * @param payload - Payload con el Pago (y la Orden/Usuario anidados).
     */
    @OnEvent('payment.failed')
    async handlePaymentFailedEvent(payload: PaymentFailedEvent) {
         this.logger.log(`Evento payment.failed recibido para Pago ID: ${payload.payment.id}, Orden ID: ${payload.payment.orderId}`);
         const user = payload.payment.order?.user;
         const order = payload.payment.order;

         if (!user?.email || !order) {
             this.logger.warn(`Pago ${payload.payment.id} no tiene email de usuario u orden asociada. No se enviará email.`);
            return;
        }
         try {
             const orderUrl = `<span class="math-inline">\{this\.appUrl\}/account/orders/</span>{order.id}`;
             const checkoutUrl = `<span class="math-inline">\{this\.appUrl\}/checkout/</span>{order.id}`; // Asume una ruta para reintentar pago
             const emailData: PaymentFailedEmailData = {
                userEmail: user.email,
                userName: user.firstName || 'Cliente',
                orderNumber: order.orderNumber,
                amount: payload.payment.amount,
                orderUrl: orderUrl,
                checkoutUrl: checkoutUrl,
                // Podrías añadir motivo del fallo si estuviera en payload.payment.originalData
            };
             // Llama al servicio (a implementar)
             await this.notificationsService.sendPaymentFailedEmail(emailData);
             this.logger.log(`Correo de pago fallido procesado para Orden ID ${order.id}`);
         } catch (error) {
             this.logger.error(
                `Error al procesar evento payment.failed para Pago ID ${payload.payment.id}: ${error.message}`,
                 error.stack
             );
        }
    }
}