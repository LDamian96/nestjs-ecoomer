// src/audit/listeners/audit.listener.ts
import { Injectable, Logger } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { ProductUpdatedEvent } from '../../common/events/product-updated.event'; // Ajusta ruta
import { UserUpdatedEvent } from '../../common/events/user-updated.event';     // Ajusta ruta
import { OrderStatusUpdatedEvent } from '../../common/events/order-status-updated.event'; // Ajusta ruta
import { Prisma } from '@prisma/client'; // Para el tipo JsonValue
import { AuditLogService } from '../audit.service';

@Injectable()
export class AuditLogListener {
    private readonly logger = new Logger(AuditLogListener.name);

    // Inyecta el servicio que guardará en la BD (a crear)
    constructor(private auditLogService: AuditLogService) {}

    /**
     * Escucha el evento 'product.updated'.
     */
    @OnEvent('product.updated', { async: true }) // async: true si logAction es asíncrono
    async handleProductUpdate(payload: ProductUpdatedEvent) {
        this.logger.debug(`Audit Log: Producto actualizado ID: ${payload.productId} por Usuario ID: ${payload.performingUserId}`);
        try {
            await this.auditLogService.logAction({
                action: 'UPDATE',
                entity: 'Product',
                entityId: payload.productId,
                userId: payload.performingUserId,
                // Convertimos los cambios a un formato adecuado para el campo Json
                newValue: payload.changes as unknown as Prisma.JsonObject,
                // Obtener 'oldValue' requeriría más lógica en el servicio que emite
            });
        } catch (error) {
            this.logger.error(`Error registrando auditoría para product.updated: ${error.message}`, error.stack);
        }
    }

    /**
     * Escucha el evento 'order.status.updated'.
     */
    @OnEvent('order.status.updated', { async: true })
    async handleOrderStatusUpdate(payload: OrderStatusUpdatedEvent) {
         this.logger.debug(`Audit Log: Estado de Orden ID ${payload.order.id} actualizado a ${payload.order.status} por Usuario ID: ${payload.performingUserId || 'System'}`);
         try {
             await this.auditLogService.logAction({
                action: 'STATUS_UPDATE',
                entity: 'Order',
                entityId: payload.order.id,
                userId: payload.performingUserId, // Puede ser null si el sistema lo hizo
                newValue: { status: payload.order.status } as Prisma.JsonObject,
                // Podríamos guardar el estado anterior si el evento lo incluyera
             });
         } catch (error) {
            this.logger.error(`Error registrando auditoría para order.status.updated: ${error.message}`, error.stack);
        }
    }

    /**
     * Escucha el evento 'user.updated'.
     */
    @OnEvent('user.updated', { async: true })
    async handleUserUpdate(payload: UserUpdatedEvent) {
        this.logger.debug(`Audit Log: Usuario ID ${payload.targetUserId} actualizado por Usuario ID: ${payload.performingUserId}`);
         try {
             // Excluir contraseña de los logs de auditoría
             const changesToLog = { ...payload.changes };
             delete changesToLog.password;
             //delete changesToLog.confirmPassword; // Si existiera en el DTO

             await this.auditLogService.logAction({
                action: 'UPDATE',
                entity: 'User',
                entityId: payload.targetUserId,
                userId: payload.performingUserId,
                newValue: changesToLog as unknown as Prisma.JsonObject,
             });
         } catch (error) {
            this.logger.error(`Error registrando auditoría para user.updated: ${error.message}`, error.stack);
        }
    }

    // Aquí añadirías más handlers para otros eventos que quieras auditar
    // @OnEvent('category.created')
    // @OnEvent('product.deleted') // (o deactivated)
    // etc.

}