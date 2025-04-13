// src/dropshipping/interfaces/dropshipping-provider.interface.ts
import { OrderItem, Product, Supplier, Order } from '@prisma/client';
import { OrderWithDetails } from '../../orders/interfaces/order-with-details.interface'; // Ajusta ruta

// Define la estructura de la respuesta al crear un pedido en el proveedor
export interface ProviderOrderResult {
    success: boolean;           // Indicador de éxito
    externalId?: string;        // ID del pedido en el sistema del proveedor
    providerStatus?: string;    // Estado inicial reportado por el proveedor
    trackingNumber?: string;    // Número de seguimiento si se obtiene de inmediato
    message?: string;           // Mensaje de éxito o error
    rawData?: any;              // Datos crudos de la respuesta del proveedor (opcional)
}

// Define la estructura de la respuesta al consultar el estado
export interface ProviderOrderStatus {
    success: boolean;
    providerStatus?: string;
    trackingNumber?: string;
    message?: string;
    rawData?: any;
}

// Podríamos añadir interfaces para Productos si implementamos sincronización
// export interface ProviderProduct { ... }

/**
 * Interfaz que deben implementar todos los proveedores de Dropshipping.
 */
export interface IDropshippingProvider {
    /**
     * Realiza un pedido al proveedor de dropshipping.
     * @param internalOrder - La orden interna completa de nuestro sistema.
     * @param supplier - El registro del proveedor desde nuestra BD.
     * @param itemsToShip - Array de OrderItems específicos para este proveedor.
     * @returns Promise<ProviderOrderResult> - Resultado de la operación.
     */
    placeOrder(
        internalOrder: OrderWithDetails, // Pasamos la orden completa con detalles
        supplier: Supplier,
        itemsToShip: OrderItem[] // Podría necesitar info del producto también
    ): Promise<ProviderOrderResult>;

    /**
     * Consulta el estado de un pedido en el sistema del proveedor.
     * @param externalOrderId - El ID del pedido EN EL SISTEMA DEL PROVEEDOR.
     * @param supplier - El registro del proveedor desde nuestra BD.
     * @returns Promise<ProviderOrderStatus> - Estado actual según el proveedor.
     */
    getOrderStatus(
        externalOrderId: string,
        supplier: Supplier
    ): Promise<ProviderOrderStatus>;

    /**
     * (Opcional) Cancela un pedido en el sistema del proveedor.
     * @param externalOrderId - El ID del pedido EN EL SISTEMA DEL PROVEEDOR.
     * @param supplier - El registro del proveedor desde nuestra BD.
     * @returns Promise<{ success: boolean; message?: string }>
     */
    // cancelOrder?(externalOrderId: string, supplier: Supplier): Promise<{ success: boolean; message?: string }>;

    /**
     * (Opcional) Sincroniza el stock/precio de un producto específico.
     * @param internalProductId - ID de nuestro producto.
     * @param supplierSku - SKU del producto en el sistema del proveedor.
     * @param supplier - El registro del proveedor desde nuestra BD.
     * @returns Promise<void> o datos actualizados.
     */
    // syncStockPrice?(internalProductId: string, supplierSku: string, supplier: Supplier): Promise<void>;

     /**
      * (Opcional) Obtiene productos del catálogo del proveedor.
      * @param criteria - Criterios de búsqueda/filtrado.
      * @param supplier - El registro del proveedor desde nuestra BD.
      * @returns Promise<ProviderProduct[]>
      */
    // getProducts?(criteria: any, supplier: Supplier): Promise<any[]>;
}