// src/search-history/search-history.service.ts
import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from 'prisma.service'; // Ajusta ruta
import { Prisma } from '@prisma/client';

@Injectable()
export class SearchHistoryService {
    private readonly logger = new Logger(SearchHistoryService.name);

    constructor(private prisma: PrismaService) {}

    /**
     * Registra una nueva entrada en el historial de búsqueda.
     * Captura errores silenciosamente para no interrumpir la búsqueda principal.
     * @param userId ID del usuario que realizó la búsqueda.
     * @param query Término de búsqueda.
     * @param resultCount Número de resultados encontrados para esa búsqueda.
     */
    async logSearch(userId: string, query: string, resultCount: number): Promise<void> {
        // Validar longitud mínima de query para no guardar búsquedas muy cortas? (Opcional)
        if (!query || query.trim().length < 2) { // Ejemplo: no guardar si tiene menos de 2 caracteres
            return;
        }

        const queryCleaned = query.trim();
        this.logger.debug(`Loggeando búsqueda para User ID ${userId}: "${queryCleaned}" (${resultCount} resultados)`);

        try {
            await this.prisma.searchHistory.create({
                data: {
                    userId: userId,
                    query: queryCleaned,
                    results: resultCount,
                },
            });
        } catch (error) {
            // Es importante que un error aquí NO detenga la búsqueda principal
            this.logger.error(
                `Error guardando historial de búsqueda para User ID ${userId}, Query "${queryCleaned}": ${error.message}`,
                error.stack
            );
        }
    }

    // Podrías añadir métodos aquí para que el admin consulte el historial si es necesario
    // async findHistoryByUser(userId: string) { ... }
}