import { Module } from '@nestjs/common';
import { ProductsService } from './products.service';
import { ProductsController } from './products.controller';
import { PrismaService } from 'prisma.service';
import { ConfigService } from '@nestjs/config';
import { AuthModule } from 'src/auth/auth.module';
import { SearchHistoryModule } from 'src/search-history/search-history.module';

@Module({
  controllers: [ProductsController],
  providers: [ProductsService,PrismaService,ConfigService],
  imports: [AuthModule,SearchHistoryModule], //  ¡IMPORTANTE!  Importa AuthModule aquí

})
export class ProductsModule {}
