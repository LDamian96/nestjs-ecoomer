import { Module } from '@nestjs/common';
import { WishlistService } from './wishlist.service';
import { WishlistController } from './wishlist.controller';
import { PrismaService } from 'prisma.service';
import { AuthModule } from 'src/auth/auth.module';

@Module({
  imports: [AuthModule], // Necesario para JwtAuthGuard

  controllers: [WishlistController],
  providers: [WishlistService,PrismaService],
})
export class WishlistModule {}
