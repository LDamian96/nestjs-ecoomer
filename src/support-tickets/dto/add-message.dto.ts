// src/support-tickets/dto/add-message.dto.ts
import { IsString, IsNotEmpty, MaxLength, MinLength } from 'class-validator';

/**
 * DTO para añadir un nuevo mensaje a un ticket existente.
 */
export class AddMessageDto {
    /**
     * Contenido del mensaje.
     */
    @IsString()
    @IsNotEmpty()
    @MinLength(1, { message: 'El mensaje no puede estar vacío' })
    @MaxLength(2000, { message: 'El mensaje no puede exceder los 2000 caracteres' })
    message: string;

    // ticketId se obtendrá del @Param() en la ruta del controlador
    // userId (del remitente) se obtendrá de @CurrentUser()
}