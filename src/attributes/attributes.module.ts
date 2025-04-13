import { Module } from '@nestjs/common';
import { AttributesService } from './attributes.service';
import { AttributesController } from './attributes.controller';
import { PrismaService } from 'prisma.service';
import { JwtModule } from '@nestjs/jwt';

@Module({
  imports: [
    JwtModule,    // <--- 2. Añade JwtModule al array de imports
    // Otros módulos que puedas necesitar...
  ],
  controllers: [AttributesController],
  providers: [AttributesService,PrismaService],
})
export class AttributesModule {}
