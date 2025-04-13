import { Module } from '@nestjs/common';
import { PaymentsService } from './payments.service';
import { PaymentsController } from './payments.controller';
import { AuthModule } from 'src/auth/auth.module';
import { ConfigModule } from '@nestjs/config';
import { PrismaService } from 'prisma.service';

@Module({
  exports:[PaymentsService],
  imports: [
    AuthModule, // Para JwtAuthGuard y RolesGuard
    ConfigModule, // Para ConfigService en PaymentsService
  ],
  controllers: [PaymentsController],
  providers: [PaymentsService,PrismaService],
})
export class PaymentsModule {}
