// src/modules/payments/payments.service.ts
import {
  Injectable,
  Logger,
  NotFoundException,
  BadRequestException,
  InternalServerErrorException,
  ForbiddenException, // Para control de acceso
} from '@nestjs/common';
import { PrismaService } from 'prisma.service'; // Ajusta ruta
import { ConfigService } from '@nestjs/config'; // Para configuraciones futuras
import { Order, Payment, Prisma, PaymentStatus, OrderStatus, User, Role } from '@prisma/client';
import { PaymentWebhookDto } from './dto/payment-webhook.dto';
import { NotFoundExceptionCustom } from 'src/common/exceptions/exceptions'; // Ajusta ruta
import { randomBytes } from 'crypto';
import { PaymentSucceededEvent } from 'src/common/events/payment-succeeded.event';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { PaymentFailedEvent } from 'src/common/events/payment-failed.event';
// Importa OrderWithDetails si necesitas devolver ese tipo desde aquí
// import { OrderWithDetails } from '../orders/interfaces/order-with-details.interface.ts';

@Injectable()
export class PaymentsService {
  private readonly logger = new Logger(PaymentsService.name);

  constructor(
    private prisma: PrismaService,
    private configService: ConfigService,
    private eventEmitter: EventEmitter2 // <-- Inyectar EventEmitter2

    // Podrías inyectar OrdersService si necesitas lógica compleja de pedidos,
    // pero por ahora actualizaremos directamente con Prisma dentro de transacciones.
  ) {}

  /**
   * Crea el registro inicial de pago para una orden.
   * Se espera que se llame DENTRO de la transacción de creación de la orden.
   * @param tx - Cliente Prisma transaccional.
   * @param orderId - ID de la orden recién creada.
   * @param amount - Monto total del pedido.
   * @param paymentMethod - Método de pago (aún no usado en simulación).
   * @returns El registro de pago creado.
   */
  async createInitialPaymentRecord(
    tx: Prisma.TransactionClient,
    orderId: string,
    amount: Prisma.Decimal,
    paymentMethod: string = 'SIMULATED', // Método por defecto para simulación
  ): Promise<Payment> {
    this.logger.log(`[TX] Creando registro de pago inicial para Orden ID: ${orderId}`);
    try {
      const payment = await tx.payment.create({
        data: {
          orderId: orderId,
          amount: amount,
          paymentMethod: paymentMethod,
          status: PaymentStatus.PENDING, // Estado inicial
        },
      });
      this.logger.log(`[TX] Registro de pago creado con ID: ${payment.id} para Orden ID: ${orderId}`);
      return payment;
    } catch (error) {
      this.logger.error(`[TX] Error creando registro de pago para Orden ID ${orderId}: ${error.message}`, error.stack);
      // Si falla la creación del pago, la transacción completa debería revertirse.
      throw new InternalServerErrorException('No se pudo crear el registro de pago.');
    }
  }

  /**
   * SIMULA el procesamiento de un pago (ej: después de que el usuario envía datos de tarjeta).
   * Actualiza el estado del Pago y de la Orden correspondiente.
   * @param orderId - El ID de la orden cuyo pago se procesará.
   * @returns El registro de pago actualizado.
   */
  async processPaymentSimulation(orderId: string): Promise<Payment> {
    this.logger.log(`Simulando procesamiento de pago para Orden ID: ${orderId}`);

    // Obtener el pago pendiente asociado a la orden
    const payment = await this.prisma.payment.findUnique({
      where: { orderId },
    });

    if (!payment) {
      throw new NotFoundExceptionCustom(`No se encontró registro de pago para la orden ID "${orderId}".`);
    }
    if (payment.status !== PaymentStatus.PENDING) {
      throw new BadRequestException(`El pago para la orden ID "${orderId}" no está pendiente (Estado actual: ${payment.status}).`);
    }

    // --- Simulación Simple: 50% éxito, 50% fallo ---
    const isSuccessful = Math.random() > 0.5;
    const newPaymentStatus = isSuccessful ? PaymentStatus.PAID : PaymentStatus.FAILED;
    const newOrderStatus = isSuccessful ? OrderStatus.PROCESSING : OrderStatus.PAYMENT_PENDING; // O CANCELED si falla
    const fakeTransactionId = isSuccessful ? `sim_txn_${randomBytes(12).toString('hex')}` : null;

    this.logger.log(`Simulación de pago para Orden ID ${orderId}: ${isSuccessful ? 'EXITOSO' : 'FALLIDO'}`);

    try {
      // Actualizar Pago y Orden en una transacción
      const updatedPayment = await this.prisma.$transaction(async (tx) => {
        // 1. Actualizar el Pago
        const paymentUpdate = await tx.payment.update({
          where: { id: payment.id },
          data: {
            status: newPaymentStatus,
            transactionId: fakeTransactionId,
          },
        });
        // 2. Actualizar la Orden
        await tx.order.update({
          where: { id: orderId },
          data: { status: newOrderStatus },
        });
        return paymentUpdate;
      });

      this.logger.log(`Pago ID ${payment.id} y Orden ID ${orderId} actualizados a estado: ${newPaymentStatus} / ${newOrderStatus}`);
      // TODO: Emitir evento 'payment.processed' o 'order.status.updated'
      if (isSuccessful) {
        this.eventEmitter.emit('payment.succeeded', new PaymentSucceededEvent(updatedPayment));
        this.logger.log(`Evento payment.succeeded emitido para Pago ID ${payment.id}`);
    } else {
        this.eventEmitter.emit('payment.failed', new PaymentFailedEvent(updatedPayment));
         this.logger.log(`Evento payment.failed emitido para Pago ID ${payment.id}`);
    }
      return updatedPayment;
    } catch (error) {
      this.logger.error(`Error procesando pago simulado para Orden ID ${orderId}: ${error.message}`, error.stack);
      throw new InternalServerErrorException('Error al procesar el pago simulado.');
    }
  }

  /**
   * SIMULA la gestión de un webhook recibido de una pasarela de pago.
   * Actualiza el estado del Pago y de la Orden según el evento.
   * @param webhookData - Datos simulados del webhook.
   * @returns El registro de pago actualizado.
   */
  async handleWebhookSimulation(webhookData: PaymentWebhookDto): Promise<Payment> {
    this.logger.log(`Simulando manejo de webhook: ${JSON.stringify(webhookData)}`);
    const { eventType, transactionId, orderId, status: webhookStatus } = webhookData;

    // Encuentra el pago asociado (podría ser por orderId o transactionId si ya lo tuviéramos)
    const payment = await this.prisma.payment.findUnique({
      where: { orderId }, // Asumimos que orderId viene en el webhook
    });

    if (!payment) {
      this.logger.error(`Webhook recibido para orden ID "${orderId}" pero no se encontró el pago asociado.`);
      // Es importante NO lanzar un error 4xx aquí, porque la pasarela podría reintentar.
      // Deberíamos loggear y devolver una respuesta 200 OK para indicar que recibimos el webhook.
      // Para la simulación, podemos lanzar NotFound para saber que algo falló en nuestro flujo.
      throw new NotFoundException(`Pago no encontrado para orden ID "${orderId}" referenciada en webhook.`);
    }

    // Mapear estado del webhook a nuestro PaymentStatus
    let newPaymentStatus: PaymentStatus;
    let newOrderStatus: OrderStatus;

    // Lógica de mapeo simple (ajustar según eventos reales de la pasarela)
    switch (eventType) {
      case 'charge.succeeded': // Ejemplo Stripe
      case 'payment_intent.succeeded': // Ejemplo Stripe
      case 'checkout.session.completed': // Ejemplo Stripe/PayPal
      case 'PAYMENT.CAPTURE.COMPLETED': // Ejemplo PayPal
        newPaymentStatus = PaymentStatus.PAID;
        newOrderStatus = OrderStatus.PROCESSING; // O SHIPPED si aplica
        break;
      case 'charge.failed':
      case 'payment_intent.payment_failed':
        newPaymentStatus = PaymentStatus.FAILED;
        newOrderStatus = OrderStatus.PAYMENT_PENDING; // O CANCELED
        break;
      // Añadir más casos según sea necesario (refunds, disputes, etc.)
      default:
        this.logger.warn(`Tipo de evento webhook no manejado: ${eventType} para pago ID ${payment.id}`);
        return payment; // No hacer nada si no reconocemos el evento
    }

    // Evitar actualizar si ya está en el estado final deseado
    if (payment.status === newPaymentStatus) {
       this.logger.log(`Pago ID ${payment.id} ya está en estado ${newPaymentStatus}. Webhook ignorado.`);
       return payment;
    }

    try {
      const updatedPayment = await this.prisma.$transaction(async (tx) => {
        const paymentUpdate = await tx.payment.update({
          where: { id: payment.id },
          data: {
            status: newPaymentStatus,
            // Actualizar transactionId si no lo teníamos o si es diferente
            ...(transactionId && payment.transactionId !== transactionId && { transactionId }),
          },
        });
        await tx.order.update({
          where: { id: orderId },
          data: { status: newOrderStatus },
        });
        return paymentUpdate;
      });

      this.logger.log(`Webhook procesado. Pago ID ${payment.id} y Orden ID ${orderId} actualizados a estado: ${newPaymentStatus} / ${newOrderStatus}`);
      // TODO: Emitir evento 'payment.webhook.processed' o 'order.status.updated'
      return updatedPayment;
    } catch (error) {
        this.logger.error(`Error manejando webhook para Orden ID ${orderId}: ${error.message}`, error.stack);
        // Devolver error 500 a la pasarela puede causar reintentos.
        // En producción, podrías querer devolver 200 OK incluso con error interno
        // para evitar reintentos infinitos, y manejar el error internamente.
        throw new InternalServerErrorException('Error al procesar notificación de pago.');
    }
  }

  /**
   * Obtiene la información de pago para una orden específica.
   * Verifica permisos (dueño de la orden o admin).
   * @param orderId - ID de la orden.
   * @param user - Usuario autenticado.
   * @returns El objeto Payment o null si no existe.
   */
  async getPaymentByOrderId(orderId: string, user: User): Promise<Payment | null> {
    this.logger.debug(`Usuario ID: ${user.id} - Obteniendo pago para Orden ID: ${orderId}`);
    try {
      const payment = await this.prisma.payment.findUnique({
        where: { orderId },
        include: { // Incluir la orden para verificar el dueño
          order: { select: { userId: true }}
        }
      });

      if (!payment) {
        this.logger.log(`No se encontró pago para Orden ID ${orderId}`);
        return null; // Es válido que un pedido aún no tenga registro de pago
      }

      // Verificar permisos
      const isAdmin = user.roles.includes(Role.ADMIN);
      if (payment.order.userId !== user.id && !isAdmin) {
        this.logger.warn(`Usuario ID ${user.id} intentó acceder al pago de la orden ID ${orderId} sin permisos.`);
        throw new ForbiddenException('No tienes permiso para ver este pago.');
      }

      return payment;
    } catch (error) {
      if (error instanceof ForbiddenException) throw error;
      this.logger.error(`Error buscando pago para Orden ID ${orderId}: ${error.message}`, error.stack);
      throw new InternalServerErrorException('No se pudo obtener la información del pago.');
    }
  }

   /**
    * Actualiza el estado de un pago manualmente (Solo ADMIN).
    * @param paymentId - ID del Pago.
    * @param status - Nuevo estado del pago.
    * @returns El pago actualizado.
    */
    async updatePaymentStatusAdmin(paymentId: string, status: PaymentStatus): Promise<Payment> {
        this.logger.log(`ADMIN - Intentando actualizar estado del pago ID: ${paymentId} a ${status}`);

        // 1. Verificar que el pago exista
        const payment = await this.prisma.payment.findUnique({
            where: { id: paymentId },
        });
        if (!payment) {
            throw new NotFoundExceptionCustom(`Pago con ID "${paymentId}" no encontrado.`);
        }

        // TODO: Añadir validación de transición de estados si es necesario

        try {
             // Determinar el nuevo estado de la orden basado en el estado del pago
             let newOrderStatus: OrderStatus | undefined = undefined;
             if(status === PaymentStatus.PAID && payment.status !== PaymentStatus.PAID) {
                 newOrderStatus = OrderStatus.PROCESSING;
             } else if (status === PaymentStatus.FAILED && payment.status !== PaymentStatus.FAILED) {
                 newOrderStatus = OrderStatus.PAYMENT_PENDING; // O CANCELED
             } else if (status === PaymentStatus.REFUNDED && payment.status !== PaymentStatus.REFUNDED) {
                 newOrderStatus = OrderStatus.REFUNDED;
             }
             // Añadir más lógica si es necesario

            const updatedPayment = await this.prisma.$transaction(async (tx) => {
                // 1. Actualizar el Pago
                const paymentUpdate = await tx.payment.update({
                    where: { id: paymentId },
                    data: { status },
                });

                // 2. Actualizar la Orden (si el estado debe cambiar)
                if (newOrderStatus !== undefined) {
                     await tx.order.update({
                        where: { id: payment.orderId },
                        data: { status: newOrderStatus },
                     });
                     this.logger.log(`ADMIN - Estado de Orden ID ${payment.orderId} actualizado a ${newOrderStatus} debido a cambio de pago.`);
                }
                return paymentUpdate;
            });

            this.logger.log(`ADMIN - Estado del pago ID ${paymentId} actualizado a ${status}`);
            // TODO: Emitir evento 'payment.status.updated' o 'order.status.updated'
            return updatedPayment;

        } catch (error) {
             this.logger.error(`ADMIN - Error actualizando estado del pago ID ${paymentId}: ${error.message}`, error.stack);
              if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025') {
                 throw new NotFoundExceptionCustom(`Pago con ID "${paymentId}" no encontrado durante la actualización.`);
             }
             throw new InternalServerErrorException('No se pudo actualizar el estado del pago.');
        }
    }

}