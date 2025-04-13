import { Module } from '@nestjs/common';
import { ReviewsService } from './reviews.service';
import { ReviewsController } from './reviews.controller';
import { AuthModule } from 'src/auth/auth.module';
import { PrismaService } from 'prisma.service';

@Module({
  imports: [
    AuthModule, // Necesario para JwtAuthGuard y RolesGuard
    // OrdersModule, // No necesario si verifyPurchase usa Prisma directamente
  ],
  controllers: [ReviewsController],
  providers: [ReviewsService,PrismaService],
})
export class ReviewsModule {}
