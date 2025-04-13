import { Module } from '@nestjs/common';
import { AddressesService } from './addresses.service';
import { AddressesController } from './addresses.controller';
import { PrismaService } from 'prisma.service';
import { AuthModule } from 'src/auth/auth.module';

@Module({
  imports: [
    AuthModule, // Necesario porque AddressesController usa JwtAuthGuard (y RolesGuard si se añadiera)
               // y estos guardias dependen de servicios/configuraciones exportados por AuthModule.
  ],
  controllers: [AddressesController],
  providers: [AddressesService,PrismaService],
})
export class AddressesModule {}
