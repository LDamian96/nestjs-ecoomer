import { Module } from '@nestjs/common';
import { PromotionsService } from './promotions.service';
import { PromotionsController } from './promotions.controller';
import { AuthModule } from 'src/auth/auth.module';
import { PrismaService } from 'prisma.service';
import { CartModule } from 'src/cart/cart.module';

@Module({
  imports: [AuthModule,
    CartModule, // <-- 2. AÑADE CartModule aquí (para poder inyectar CartService)

  ], // Necesario para los Guards en el controlador

  controllers: [PromotionsController],
  providers: [PromotionsService, PrismaService],
  exports: [PromotionsService] // Exporta el servicio para que CartService/OrdersService puedan usarlo

})
export class PromotionsModule {}
