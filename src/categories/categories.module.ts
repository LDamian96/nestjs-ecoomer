import { Module } from '@nestjs/common';
import { CategoriesService } from './categories.service';
import { CategoriesController } from './categories.controller';
import { AuthModule } from 'src/auth/auth.module';
import { PrismaService } from 'prisma.service';

@Module({
  imports: [
    AuthModule, // Importa AuthModule para que RolesGuard pueda inyectar AuthService
  ],
  controllers: [CategoriesController],
  providers: [CategoriesService,PrismaService],
})
export class CategoriesModule {}
