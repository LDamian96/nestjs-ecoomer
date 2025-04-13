import { Module } from '@nestjs/common';
import { SupportTicketsService } from './support-tickets.service';
import { SupportTicketsController } from './support-tickets.controller';
import { AuthModule } from 'src/auth/auth.module';
import { NotificationsModule } from 'src/notifications/notifications.module';
import { PrismaService } from 'prisma.service';

@Module({
  imports: [
    AuthModule, // Necesario para JwtAuthGuard y RolesGuard
    NotificationsModule // Necesario para que SupportTicketsService pueda inyectar NotificationsService
  ],
  controllers: [SupportTicketsController],
  providers: [SupportTicketsService,PrismaService],
   exports: [SupportTicketsService] 

})
export class SupportTicketsModule {}
