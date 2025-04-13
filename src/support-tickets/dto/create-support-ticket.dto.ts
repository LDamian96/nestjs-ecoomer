// src/support-tickets/dto/create-ticket.dto.ts
import { IsString, IsNotEmpty, IsOptional, IsEmail, MaxLength, MinLength } from 'class-validator';

/**
 * DTO para crear un nuevo ticket de soporte.
 * Puede ser creado por un usuario autenticado o un invitado.
 */
export class CreateTicketDto {
    /**
     * Asunto principal del ticket.
     */
    @IsString()
    @IsNotEmpty()
    @MinLength(5, { message: 'El asunto debe tener al menos 5 caracteres' })
    @MaxLength(100, { message: 'El asunto no puede exceder los 100 caracteres' })
    subject: string;

    /**
     * Descripción detallada del problema o consulta.
     */
    @IsString()
    @IsNotEmpty()
    @MinLength(10, { message: 'La descripción debe tener al menos 10 caracteres' })
    @MaxLength(2000, { message: 'La descripción no puede exceder los 2000 caracteres' })
    description: string;

    // --- Campos para Invitados (Opcional, si el usuario no está autenticado) ---
    // El servicio verificará si hay un usuario autenticado; si no, requerirá estos.

    /**
     * Nombre del invitado (requerido si no está autenticado).
     */
    @IsOptional() // Es opcional en el DTO, pero el servicio lo requerirá si no hay usuario
    @IsString()
    @IsNotEmpty()
    guestName?: string;

    /**
     * Correo electrónico del invitado (requerido si no está autenticado).
     */
    @IsOptional() // Es opcional en el DTO, pero el servicio lo requerirá si no hay usuario
    @IsEmail({}, { message: 'El correo electrónico del invitado debe ser válido.'})
    @IsNotEmpty()
    guestEmail?: string;

    // userId se obtendrá de @CurrentUser() si el usuario está autenticado
}