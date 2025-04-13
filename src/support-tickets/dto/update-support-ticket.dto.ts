// src/support-tickets/dto/update-ticket.dto.ts
import { IsOptional, IsEnum } from 'class-validator';
import { TicketStatus, TicketPriority } from '@prisma/client'; // Importa Enums

/**
 * DTO para actualizar el estado o prioridad de un ticket (Admin).
 */
export class UpdateTicketDto {
    /**
     * Nuevo estado del ticket (opcional).
     */
    @IsOptional()
    @IsEnum(TicketStatus, { message: `El estado debe ser uno de: ${Object.values(TicketStatus).join(', ')}` })
    status?: TicketStatus;

    /**
     * Nueva prioridad del ticket (opcional).
     */
    @IsOptional()
    @IsEnum(TicketPriority, { message: `La prioridad debe ser una de: ${Object.values(TicketPriority).join(', ')}` })
    priority?: TicketPriority;

    // Podrían añadirse otros campos como agentId para asignar el ticket
}