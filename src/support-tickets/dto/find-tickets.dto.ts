// src/support-tickets/dto/find-tickets.dto.ts
import { IsOptional, IsEnum, IsInt, Min, Max, IsUUID, IsString, IsIn } from 'class-validator';
import { Type } from 'class-transformer';
import { TicketStatus, TicketPriority } from '@prisma/client';

export class FindTicketsDto {
    @IsOptional()
    @Type(() => Number)
    @IsInt() @Min(1)
    page?: number = 1;

    @IsOptional()
    @Type(() => Number)
    @IsInt() @Min(1) @Max(100)
    per_page?: number = 15;

    @IsOptional()
    @IsEnum(TicketStatus)
    status?: TicketStatus; // Filtrar por estado

    @IsOptional()
    @IsEnum(TicketPriority)
    priority?: TicketPriority; // Filtrar por prioridad

    // Solo para Admin: filtrar por usuario específico
    @IsOptional()
    @IsUUID('4')
    userId?: string;

    @IsOptional()
    @IsString()
    @IsIn(['asc', 'desc'])
    order?: 'asc' | 'desc' = 'desc'; // Por defecto, más recientes primero

    @IsOptional()
    @IsString()
    @IsIn(['createdAt', 'updatedAt', 'status', 'priority']) // Campos permitidos
    orderBy?: 'createdAt' | 'updatedAt' | 'status' | 'priority' = 'updatedAt'; // Ordenar por última actualización por defecto
}