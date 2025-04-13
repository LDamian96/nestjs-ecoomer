import { Module } from '@nestjs/common';
import { AuditLogService } from './audit.service';
import { AuditLogListener } from './listeners/audit.listener';
import { PrismaService } from 'prisma.service';

@Module({
  imports: [],
  providers: [
    AuditLogService,
    AuditLogListener, // El listener que reacciona a eventos
    PrismaService,    // Provee PrismaService para AuditLogService
    ],
  exports: [AuditLogService], // Exportar si algún servicio necesita loggear directamente (poco común)
})
export class AuditModule {}
