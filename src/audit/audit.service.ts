// src/audit/audit.service.ts
import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from 'prisma.service'; // Ajusta ruta
import { Prisma } from '@prisma/client';

@Injectable()
export class AuditLogService {
    private readonly logger = new Logger(AuditLogService.name);

    constructor(private prisma: PrismaService) {}

    /**
     * Registra una acción en la tabla de auditoría.
     * @param logData - Datos del log a crear.
     */
    async logAction(logData: Prisma.AuditLogCreateInput): Promise<void> {
        // Asegurarse de que los valores JSON no sean demasiado grandes o complejos
        // Podrías añadir truncamiento o validación aquí si es necesario.
        this.logger.debug(`Registrando acción de auditoría: ${logData.action} en ${logData.entity} [${logData.entityId}] por Usuario ID: ${logData.userId || 'System'}`);
        try {
            await this.prisma.auditLog.create({
                data: logData,
            });
        } catch (error) {
            this.logger.error(`Error al guardar registro de auditoría: ${error.message}`, error.stack);
            // Decide si relanzar el error o solo loggearlo para no detener el flujo principal
        }
    }
}