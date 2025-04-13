// src/modules/users/users.module.ts
import { Module } from '@nestjs/common';
import { UsersService } from './users.service';
import { UsersController } from './users.controller';
import { PrismaService } from 'prisma.service';
import { AuthModule } from '../auth/auth.module'; //  Importa AuthModule

@Module({
  controllers: [UsersController],
  providers: [UsersService, PrismaService], //  UsersService y PrismaService
  imports: [AuthModule],      //  Importa AuthModule para tener acceso a los exports.
  exports: [UsersService]   //  Exporta UsersService (si es necesario)
})
export class UsersModule {}