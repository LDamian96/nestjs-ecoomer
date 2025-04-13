import { Module } from '@nestjs/common';
import { OrdersService } from './orders.service';
import { OrdersController } from './orders.controller';
import { PrismaService } from 'prisma.service';
import { AuthModule } from 'src/auth/auth.module';
import { CartModule } from 'src/cart/cart.module';
import { PaymentsModule } from 'src/payments/payments.module';
import { PromotionsModule } from 'src/promotions/promotions.module';

@Module({
  imports:[AuthModule,CartModule,PaymentsModule,PromotionsModule],
  controllers: [OrdersController],
  providers: [OrdersService,PrismaService],
})
export class OrdersModule {}
