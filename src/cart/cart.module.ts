import { Module } from '@nestjs/common';
import { CartService } from './cart.service';
import { CartController } from './cart.controller';
import { PrismaService } from 'prisma.service';
import { AuthModule } from 'src/auth/auth.module';
import { PromotionsService } from 'src/promotions/promotions.service';


@Module({ 
  imports:[AuthModule],
  controllers: [CartController],
  providers: [CartService,PrismaService],
  exports: [CartService] // <-- ¡AÑADE ESTA LÍNEA PARA EXPORTAR EL SERVICIO!

})
export class CartModule {}
