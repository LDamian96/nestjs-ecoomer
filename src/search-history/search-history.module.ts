import { Module } from '@nestjs/common';
import { SearchHistoryService } from './search-history.service';
import { PrismaService } from 'prisma.service';

@Module({
  providers: [SearchHistoryService,PrismaService],
  exports: [SearchHistoryService] // Exporta el servicio para que otros módulos lo inyecten

})
export class SearchHistoryModule {}
