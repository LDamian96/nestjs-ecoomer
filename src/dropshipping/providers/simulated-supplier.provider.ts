// src/dropshipping/providers/simulated-supplier.provider.ts
import { Injectable, Logger } from '@nestjs/common';
import { IDropshippingProvider, ProviderOrderResult, ProviderOrderStatus } from '../interfaces/dropshipping-provider.interface';
import { OrderItem, Supplier, Order } from '@prisma/client';
import { OrderWithDetails } from '../../orders/interfaces/order-with-details.interface'; // Ajusta ruta
import { randomBytes } from 'crypto';

/**
 * Implementación SIMULADA de un proveedor de Dropshipping.
 * No se conecta a ninguna API real, solo simula respuestas.
 */
@Injectable() // Hacemos que sea inyectable por si necesita dependencias
export class SimulatedSupplierProvider implements IDropshippingProvider {
    private readonly logger = new Logger(SimulatedSupplierProvider.name);

    async placeOrder(
        internalOrder: OrderWithDetails,
        supplier: Supplier,
        itemsToShip: OrderItem[]
    ): Promise<ProviderOrderResult> {
        this.logger.log(`[SIMULACIÓN] Recibida orden ${internalOrder.orderNumber} para proveedor ${supplier.name}`);
        this.logger.debug(`[SIMULACIÓN] Ítems: ${itemsToShip.map(i => `${i.quantity}x${i.productId}`).join(', ')}`);
        this.logger.debug(`[SIMULACIÓN] Enviar a: ${internalOrder.shippingAddress.street}, ${internalOrder.shippingAddress.city}`);

        // Simular un pequeño retraso
        await new Promise(resolve => setTimeout(resolve, 50));

        // Simular creación exitosa
        const fakeExternalId = `SIM-${supplier.name.substring(0,3).toUpperCase()}-${Date.now()}`;
        const fakeStatus = 'Processing'; // Estado inicial simulado

        this.logger.log(`[SIMULACIÓN] Orden ${internalOrder.orderNumber} creada en ${supplier.name}. ID Externo: ${fakeExternalId}, Estado: ${fakeStatus}`);

        return {
            success: true,
            externalId: fakeExternalId,
            providerStatus: fakeStatus,
            message: `Pedido simulado creado exitosamente en ${supplier.name}.`
        };
        // Para simular fallo: return { success: false, message: 'Error simulado de conexión.' };
    }

    async getOrderStatus(
        externalOrderId: string,
        supplier: Supplier
    ): Promise<ProviderOrderStatus> {
        this.logger.log(`[SIMULACIÓN] Consultando estado para ID Externo ${externalOrderId} en ${supplier.name}`);

        // Simular un pequeño retraso
        await new Promise(resolve => setTimeout(resolve, 30));

        // Simular diferentes estados basados en el ID o aleatoriamente
        let status = 'Processing';
        let tracking: string | undefined = undefined;
        const chance = Math.random();

        if (chance > 0.7) { // 30% de probabilidad de estar enviado
            status = 'Shipped';
            tracking = `SIMTRACK${randomBytes(8).toString('hex').toUpperCase()}`;
            this.logger.log(`[SIMULACIÓN] ID Externo ${externalOrderId} ahora está ENVIADO. Tracking: ${tracking}`);
        } else if (chance < 0.1) { // 10% de probabilidad de fallo
             this.logger.warn(`[SIMULACIÓN] ID Externo ${externalOrderId} simulando FALLO.`);
             return { success: false, message: 'Error simulado al obtener estado.' };
        } else { // 60% sigue procesando
             this.logger.log(`[SIMULACIÓN] ID Externo ${externalOrderId} sigue PROCESANDO.`);
        }


        return {
            success: true,
            providerStatus: status,
            trackingNumber: tracking,
        };
    }

    // Implementaciones opcionales (no necesarias ahora)
    // async cancelOrder(...) { ... }
    // async syncStockPrice(...) { ... }
    // async getProducts(...) { ... }
}