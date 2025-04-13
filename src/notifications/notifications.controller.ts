// src/modules/notifications/notifications.controller.ts
import {
  Controller,
  Logger,
  Post,
  Body,
  UseGuards,
  UseInterceptors,
  BadRequestException, // Para validación manual si fuera necesaria
  InternalServerErrorException, // Para errores de envío
  HttpCode,
  HttpStatus
} from '@nestjs/common';
import { NotificationsService } from './notifications.service';

import { Role } from '@prisma/client'; // Asume enum Role de Prisma
import { WelcomeEmailData } from './interfaces/welcome-email-data.interface'; // Ajusta ruta
import { IsEmail, IsNotEmpty, IsString, IsOptional } from 'class-validator'; // Para DTO inline
import { JwtAuthGuard } from 'src/common/guards/jwt-auth.guard';
import { RolesGuard } from 'src/common/guards/roles.guard';
import { CsrfInterceptor } from 'src/common/interceptors/csrf.interceptor';
import { Roles } from 'src/common/decorators/roles.decorator';

// DTO simple para validar el cuerpo de la petición de prueba
class TestWelcomeEmailDto {
    @IsEmail({}, { message: 'El correo electrónico debe ser válido.'})
    @IsNotEmpty({ message: 'El correo electrónico es obligatorio.'})
    email: string;

    @IsString({ message: 'El nombre debe ser una cadena de texto.'})
    @IsOptional()
    name?: string;
}

/**
 * Controlador para el módulo de Notificaciones.
 * Incluye un endpoint de prueba para enviar correos (protegido para Admin).
 */
@Controller('notifications')
@UseGuards(JwtAuthGuard, RolesGuard) // Proteger por defecto con JWT y Roles
@UseInterceptors(CsrfInterceptor) // Proteger por defecto con CSRF (ignora GET)
export class NotificationsController {
  private readonly logger = new Logger(NotificationsController.name);

  // Inyecta el servicio
  constructor(private readonly notificationsService: NotificationsService) {}

  /**
   * POST /api/notifications/test/welcome
   * Endpoint protegido para que un ADMIN envíe un correo de bienvenida de prueba.
   * Requiere autenticación JWT (Admin) y token CSRF.
   * @param data Objeto con 'email' (destino) y 'name' (opcional).
   * @returns Mensaje de confirmación o error.
   */
  @Post('test/welcome') // Ruta específica para la prueba
  @Roles(Role.ADMIN) // Solo accesible por administradores
  @HttpCode(HttpStatus.OK) // Devolver 200 OK si el envío se inicia
  async sendTestWelcomeEmail(
    @Body() data: TestWelcomeEmailDto // Usa el DTO para validar entrada
  ) {
      this.logger.log(`ADMIN - Solicitando envío de email de bienvenida de prueba a: ${data.email}`);
      try {
            const emailData: WelcomeEmailData = {
                userEmail: data.email,
                userName: data.name || 'Usuario de Prueba' // Nombre por defecto si no se envía
            };
            // Llama al servicio para enviar el correo
            await this.notificationsService.sendWelcomeEmail(emailData);

            this.logger.log(`Correo de prueba de bienvenida enviado (o intento realizado) a ${data.email}`);
            // Devuelve un mensaje de éxito genérico (el envío real es asíncrono)
            return { message: `Intento de envío de correo de bienvenida de prueba a ${data.email}. Revisa la bandeja de entrada y los logs.` };
      } catch(error) {
           // Captura errores específicos del servicio si los hubiera, o errores generales
           this.logger.error(`Error enviando correo de prueba a ${data.email}: ${error.message}`, error.stack);
           // Lanza una excepción HTTP adecuada
           throw new InternalServerErrorException(`Fallo al intentar enviar correo de prueba: ${error.message}`);
      }
  }

  // Aquí no se necesitan otros endpoints para la funcionalidad principal
  // de notificaciones transaccionales basadas en eventos.
}