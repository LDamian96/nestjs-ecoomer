// src/modules/notifications/interfaces/welcome-email-data.interface.ts
/**
 * Datos necesarios para el correo de bienvenida.
 */
export interface WelcomeEmailData {
    userEmail: string;
    userName: string; // O usar firstName
    // Podrías añadir un enlace de verificación si lo implementas
    // verificationLink?: string;
  }