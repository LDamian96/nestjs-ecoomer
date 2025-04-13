import { Module } from '@nestjs/common';
import { NotificationsService } from './notifications.service';
import { NotificationsController } from './notifications.controller';
import { ConfigModule } from '@nestjs/config';
import { UserEventsListener } from './listeners/user.listener';
import { OrderEventsListener } from './listeners/order.listener';
import { PaymentEventsListener } from './listeners/payment.listener';
import { AuthModule } from 'src/auth/auth.module';
import { PrismaService } from 'prisma.service';

@Module({
  imports: [
    AuthModule,
    ConfigModule, // Necesario para que NotificationsService y Listeners puedan usar ConfigService
  ],
  controllers: [NotificationsController],
  providers: [NotificationsService,  
    UserEventsListener,
    OrderEventsListener,
    PaymentEventsListener,
  PrismaService],
  exports: [NotificationsService], // Exportamos el servicio para que pueda ser usado en otros módulos
})
export class NotificationsModule {}
