import { Module } from '@nestjs/common';
import { AttributeValuesService } from './attribute-values.service';
import { AttributeValuesController } from './attribute-values.controller';
import { AuthModule } from 'src/auth/auth.module';
import { PrismaService } from 'prisma.service';

@Module({
  imports: [
    AuthModule, // Importa AuthModule para que RolesGuard pueda inyectar AuthService
  ],
  controllers: [AttributeValuesController],
  providers: [AttributeValuesService,PrismaService],
})
export class AttributeValuesModule {}
