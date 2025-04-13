// src/modules/notifications/listeners/order.listener.ts
import { Injectable, Logger } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { OrderCreatedEvent } from '../../common/events/order-created.event'; // Ajusta ruta
import { OrderStatusUpdatedEvent } from '../../common/events/order-status-updated.event'; // Ajusta ruta
import { NotificationsService } from '../notifications.service';
import { OrderConfirmationEmailData } from '../interfaces/order-confirmation-email-data.interface';
import { OrderStatusUpdateEmailData } from '../interfaces/order-status-update-email-data.interface';
import { ConfigService } from '@nestjs/config';
import { OrderStatus } from '@prisma/client'; // Importa OrderStatus

@Injectable()
export class OrderEventsListener {
    private readonly logger = new Logger(OrderEventsListener.name);
    private readonly appUrl: string;

    constructor(
        private notificationsService: NotificationsService,
        private configService: ConfigService,
    ) {
         this.appUrl = this.configService.get<string>('app.appUrl', ''); // Obtener URL base
    }

    /**
     * Maneja el evento 'order.created'.
     * @param payload - El payload del evento (instancia de OrderCreatedEvent).
     */
    @OnEvent('order.created')
    async handleOrderCreatedEvent(payload: OrderCreatedEvent) {
        this.logger.log(`Evento order.created recibido para Orden ID: ${payload.order.id}`);
        const user = payload.order.user;
         if (!user?.email) {
            this.logger.warn(`La orden ${payload.order.id} no tiene email de usuario asociado. No se enviará confirmación.`);
            return;
        }
        try {
            const emailData: OrderConfirmationEmailData = {
                userEmail: user.email,
                userName: user.firstName || 'Cliente',
                order: payload.order,
            };
            // Llama al servicio de notificación (a implementar)
            await this.notificationsService.sendOrderConfirmation(emailData);
            this.logger.log(`Correo de confirmación de orden ${payload.order.orderNumber} procesado para ${user.email}`);
        } catch (error) {
            this.logger.error(
                `Error al procesar evento order.created para Orden ID ${payload.order.id}: ${error.message}`,
                error.stack
            );
        }
    }

    /**
     * Maneja el evento 'order.status.updated'.
     * @param payload - El payload del evento (instancia de OrderStatusUpdatedEvent).
     */
    @OnEvent('order.status.updated')
    async handleOrderStatusUpdatedEvent(payload: OrderStatusUpdatedEvent) {
         this.logger.log(`Evento order.status.updated recibido para Orden ID: ${payload.order.id}, Nuevo Estado: ${payload.order.status}`);
         const user = payload.order.user;
         if (!user?.email) {
             this.logger.warn(`La orden ${payload.order.id} no tiene email de usuario asociado. No se enviará actualización de estado.`);
             return;
         }

         // Decide si enviar email para este estado específico
         const notifyStatus: OrderStatus[] = [OrderStatus.PROCESSING, OrderStatus.SHIPPED, OrderStatus.DELIVERED, OrderStatus.CANCELED, OrderStatus.REFUNDED];
         if (!notifyStatus.includes(payload.order.status)) {
             this.logger.log(`Estado ${payload.order.status} no requiere notificación por email. Omitiendo.`);
             return;
         }

        try {
             const orderUrl = `<span class="math-inline">\{this\.appUrl\}/account/orders/</span>{payload.order.id}`; // Asume esta ruta en el frontend
             const emailData: OrderStatusUpdateEmailData = {
                userEmail: user.email,
                userName: user.firstName || 'Cliente',
                orderNumber: payload.order.orderNumber,
                newStatus: payload.order.status,
                orderUrl: orderUrl,
                trackingNumber: payload.order.trackingNumber || undefined,
            };
            // Llama al servicio de notificación (a implementar)
            await this.notificationsService.sendOrderStatusUpdate(emailData);
             this.logger.log(`Correo de estado de orden <span class="math-inline">\{payload\.order\.orderNumber\} \(</span>{payload.order.status}) procesado para ${user.email}`);
        } catch (error) {
            this.logger.error(
                `Error al procesar evento order.status.updated para Orden ID ${payload.order.id}: ${error.message}`,
                error.stack
            );
        }
    }
}