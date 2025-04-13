// src/modules/notifications/listeners/user.listener.ts
import { Injectable, Logger } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { UserRegisteredEvent } from '../../common/events/user-registered.event'; // Ajusta ruta
import { NotificationsService } from '../notifications.service';
import { WelcomeEmailData } from '../interfaces/welcome-email-data.interface';

@Injectable()
export class UserEventsListener {
    private readonly logger = new Logger(UserEventsListener.name);

    // Inyecta el NotificationsService que crearemos después
    constructor(private notificationsService: NotificationsService) {}

    /**
     * Maneja el evento 'user.registered'.
     * Recibe el payload directamente.
     * @param payload - El payload del evento (instancia de UserRegisteredEvent).
     */
    @OnEvent('user.registered') // <-- Decorador de @nestjs/event-emitter
    async handleUserRegisteredEvent(payload: UserRegisteredEvent) {
        this.logger.log(`Evento user.registered recibido para: ${payload.user.email}`);
        try {
            const emailData: WelcomeEmailData = {
                userEmail: payload.user.email,
                userName: payload.user.firstName || 'Usuario',
            };
            // Llama al servicio de notificación (a implementar)
            await this.notificationsService.sendWelcomeEmail(emailData);
            this.logger.log(`Correo de bienvenida procesado para ${payload.user.email}`);
        } catch (error) {
            this.logger.error(
                `Error al procesar evento user.registered para ${payload.user.email}: ${error.message}`,
                error.stack
            );
        }
    }
}