// src/modules/notifications/notifications.service.ts
import { Injectable, Logger, InternalServerErrorException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as nodemailer from 'nodemailer'; // Importa nodemailer
import * as ejs from 'ejs'; // Importa ejs
import * as path from 'path'; // Para construir rutas de archivo
import * as fs from 'fs/promises'; // Para leer archivos de forma asíncrona
import { Transporter } from 'nodemailer'; // Importa el tipo Transporter
import { OrderStatus } from '@prisma/client'; // <-- AÑADE ESTA LÍNEA

// Importa las interfaces de datos que definimos
import { WelcomeEmailData } from './interfaces/welcome-email-data.interface';
import { OrderConfirmationEmailData } from './interfaces/order-confirmation-email-data.interface';
import { OrderStatusUpdateEmailData } from './interfaces/order-status-update-email-data.interface';
import { PaymentSuccessEmailData } from './interfaces/payment-success-email-data.interface';
import { PaymentFailedEmailData } from './interfaces/payment-failed-email-data.interface';

@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);
  private transporter: Transporter; // Instancia del transporter de nodemailer
  private mailerConfig: any; // Para almacenar la config
  private templateDir = path.join(process.cwd(), 'src', 'notifications', 'templates'); // Ruta a las plantillas

  constructor(private readonly configService: ConfigService) {
    // Obtiene la configuración del mailer definida en mailer.config.ts
    this.mailerConfig = this.configService.get('mailer_config');

    if (!this.mailerConfig || !this.mailerConfig.host) {
      this.logger.error('¡Configuración de Mailer (mailer_config) no encontrada o incompleta!');
      // Podrías lanzar un error aquí para detener el inicio si el mailer es crítico
      // throw new Error('Configuración de Mailer faltante o inválida.');
    } else {
      // Crea la instancia del transporter de nodemailer
      this.transporter = nodemailer.createTransport({
        host: this.mailerConfig.host,
        port: this.mailerConfig.port,
        secure: this.mailerConfig.secure, // true for 465, false for other ports (STARTTLS)
        auth: this.mailerConfig.auth?.user ? this.mailerConfig.auth : undefined, // Incluir auth solo si existe user/pass
        requireTLS: true, // Fuerza el uso de STARTTLS si secure es false

        // Podrías añadir opciones de TLS si son necesarias para tu proveedor
        // tls: {
        //   ciphers:'SSLv3'
        // }
      });

      this.logger.log('Transporter de Nodemailer inicializado correctamente.');
       // Verificar conexión (opcional)
       this.verifyConnection();
    }   
  }

   /**
   * Verifica la conexión con el servidor SMTP al iniciar.
   */
  private async verifyConnection(): Promise<void> {
    if (!this.transporter) return;
    try {
      await this.transporter.verify();
      this.logger.log('Conexión con servidor SMTP verificada exitosamente.');
    } catch (error) {
      this.logger.error(`Error al verificar conexión SMTP: ${error.message}`, error.stack);
    }
  }

  /**
   * Función genérica para renderizar plantillas EJS y enviar correos.
   */
  private async sendEmailWithTemplate(
    to: string,
    subject: string,
    templateName: string, // Nombre del archivo .ejs (sin extensión)
    context: any, // Datos para la plantilla
  ): Promise<void> {
    if (!this.transporter) {
      this.logger.error(`Intento de enviar correo "${subject}" a ${to} fallido: Transporter no inicializado.`);
      // Podrías lanzar una excepción o simplemente no hacer nada
      // throw new InternalServerErrorException('Servicio de correo no configurado.');
      return; // No envía si no hay transporter
    }

    const templatePath = path.join(this.templateDir, `${templateName}.ejs`);
    this.logger.debug(`Renderizando plantilla: ${templatePath}`);

    try {
      // Renderiza la plantilla EJS con los datos del contexto
      // ejs.renderFile es asíncrono y maneja la lectura del archivo
      const html = await ejs.renderFile(templatePath, {
        ...context, // Datos específicos del correo (userName, order, etc.)
        appName: this.mailerConfig.defaultFromName, // Nombre de la app para la plantilla
        appUrl: this.configService.get<string>('app.appUrl'), // URL base para enlaces
      });

      // Opciones del correo
      const mailOptions = {
        from: `"${this.mailerConfig.defaultFromName}" <${this.mailerConfig.defaultFromAddress}>`,
        to: to,
        subject: subject,
        html: html,
      };

      // Envía el correo
      const info = await this.transporter.sendMail(mailOptions);
      this.logger.log(`Correo "${subject}" enviado a ${to}. Message ID: ${info.messageId}`);

    } catch (error) {
      this.logger.error(`Error al renderizar o enviar correo "${subject}" a ${to}: ${error.message}`, error.stack);
      // Decide si relanzar el error o solo loggearlo
      // throw new InternalServerErrorException(`No se pudo enviar el correo: ${subject}`);
    }
  }

  // --- Métodos Públicos para Enviar Tipos Específicos de Correos ---

  async sendWelcomeEmail(data: WelcomeEmailData): Promise<void> {
    await this.sendEmailWithTemplate(
      data.userEmail,
      `¡Bienvenido/a a ${this.mailerConfig.defaultFromName}!`,
      'welcome', // Nombre de la plantilla (welcome.ejs)
      data // Datos para la plantilla (userName)
    );
  }

  async sendOrderConfirmation(data: OrderConfirmationEmailData): Promise<void> {
    await this.sendEmailWithTemplate(
      data.userEmail,
      `Confirmación de Pedido #${data.order.orderNumber}`,
      'order-confirmation', // Nombre de la plantilla (order-confirmation.ejs)
      data // Datos para la plantilla (userName, order)
    );
  }

  async sendOrderStatusUpdate(data: OrderStatusUpdateEmailData): Promise<void> {
    // Podrías personalizar el asunto según el estado
    let subject = `Actualización de tu Pedido #${data.orderNumber}`;
    if (data.newStatus === OrderStatus.SHIPPED) {
        subject = `¡Tu Pedido #${data.orderNumber} ha sido enviado!`;
    } else if (data.newStatus === OrderStatus.DELIVERED) {
        subject = `¡Tu Pedido #${data.orderNumber} ha sido entregado!`;
    }
    // Añadir más casos si es necesario...

    await this.sendEmailWithTemplate(
      data.userEmail,
      subject,
      'order-status-update', // Necesitarás crear order-status-update.ejs
      data
    );
  }

  async sendPaymentSuccessEmail(data: PaymentSuccessEmailData): Promise<void> {
    await this.sendEmailWithTemplate(
      data.userEmail,
      `Confirmación de Pago para Pedido #${data.orderNumber}`,
      'payment-succeeded', // Necesitarás crear payment-succeeded.ejs
      data
    );
  }

  async sendPaymentFailedEmail(data: PaymentFailedEmailData): Promise<void> {
     await this.sendEmailWithTemplate(
      data.userEmail,
      `Problema con el Pago para Pedido #${data.orderNumber}`,
      'payment-failed', // Necesitarás crear payment-failed.ejs
      data
    );
  }

  // Podrías añadir aquí métodos para otros correos (ej: password reset)
}