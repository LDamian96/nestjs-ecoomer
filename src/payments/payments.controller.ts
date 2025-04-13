// src/modules/payments/payments.controller.ts
import {
  Controller, Get, Post, Body, Patch, Param, Query,
  UseGuards, UseInterceptors, ParseUUIDPipe, Logger,
  HttpCode, HttpStatus, BadRequestException
} from '@nestjs/common';
import { PaymentsService } from './payments.service';
import { PaymentWebhookDto } from './dto/payment-webhook.dto';
import { UpdatePaymentStatusDto } from './dto/update-payment-status.dto';
import { Role, User, Payment, PaymentStatus } from '@prisma/client';
import { CsrfInterceptor } from 'src/common/interceptors/csrf.interceptor';
import { JwtAuthGuard } from 'src/common/guards/jwt-auth.guard';
import { CurrentUser } from 'src/common/decorators/current-user.decorator';
import { RolesGuard } from 'src/common/guards/roles.guard';
import { Roles } from 'src/common/decorators/roles.decorator';
import { Public } from 'src/common/decorators/public.decorator';

/**
* Controlador para gestionar pagos y notificaciones de pasarelas.
*/
@Controller('payments')
// Aplicamos CSRF a nivel de controlador, se omitirá para GET y @Public
@UseInterceptors(CsrfInterceptor)
export class PaymentsController {
  private readonly logger = new Logger(PaymentsController.name);

  constructor(private readonly paymentsService: PaymentsService) {}

  /**
   * GET /api/payments/order/:orderId
   * Obtiene el estado del pago asociado a una orden específica.
   * Requiere autenticación. El servicio verifica si el usuario es dueño o admin.
   */
  @Get('order/:orderId')
  @UseGuards(JwtAuthGuard) // Requiere que el usuario esté logueado
  async getPaymentByOrderId(
      @Param('orderId', ParseUUIDPipe) orderId: string,
      @CurrentUser() user: User,
  ): Promise<Payment | null> {
      this.logger.log(`Usuario [${user.email}] buscando pago para Orden ID: ${orderId}`);
      return this.paymentsService.getPaymentByOrderId(orderId, user);
  }

  /**
   * POST /api/payments/process/simulate/:orderId (Ejemplo Opcional)
   * Endpoint para *simular* manualmente el procesamiento de un pago pendiente.
   * Útil para desarrollo/pruebas. Requiere rol ADMIN.
   */
  @Post('process/simulate/:orderId')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN)
  async simulatePaymentProcessing(
      @Param('orderId', ParseUUIDPipe) orderId: string,
  ): Promise<Payment> {
      this.logger.log(`ADMIN - Iniciando simulación de procesamiento para Orden ID: ${orderId}`);
      return this.paymentsService.processPaymentSimulation(orderId);
  }

  /**
   * POST /api/payments/webhook/simulate
   * Endpoint para *simular* la recepción de un webhook de una pasarela de pago.
   * En producción, esta ruta debería ser pública PERO con verificación de firma del webhook.
   * Aquí la dejamos pública para facilitar pruebas, ¡NO HACER ESTO EN PRODUCCIÓN SIN VERIFICACIÓN!
   */
  @Public() // ¡CUIDADO! En producción, necesita verificación de firma
  @Post('webhook/simulate')
  @HttpCode(HttpStatus.OK) // Responder 200 OK incluso si hay errores internos (práctica común para webhooks)
  async handleWebhookSimulation(@Body() webhookData: PaymentWebhookDto): Promise<{ received: boolean; message?: string }> {
      this.logger.log(`Webhook simulado recibido: ${webhookData.eventType} para Orden ID: ${webhookData.orderId}`);
      try {
          await this.paymentsService.handleWebhookSimulation(webhookData);
          return { received: true };
      } catch (error) {
          this.logger.error(`Error procesando webhook simulado: ${error.message}`, error.stack);
          // Devolvemos OK a la 'pasarela', pero logueamos el error
          return { received: true, message: `Error interno procesando webhook: ${error.message}` };
      }
  }

  /**
   * PATCH /api/payments/:paymentId/status
   * Actualiza manualmente el estado de un pago (Solo ADMIN).
   * Útil para marcar pagos recibidos por transferencia, etc.
   */
  @Patch(':paymentId/status')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN)
  async updatePaymentStatusAdmin(
      @Param('paymentId', ParseUUIDPipe) paymentId: string,
      @Body() updatePaymentStatusDto: UpdatePaymentStatusDto,
  ): Promise<Payment> {
      this.logger.log(`ADMIN - Actualizando estado del pago ID: ${paymentId} a ${updatePaymentStatusDto.status}`);
      return this.paymentsService.updatePaymentStatusAdmin(paymentId, updatePaymentStatusDto.status);
  }
}