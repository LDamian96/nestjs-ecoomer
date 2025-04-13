// src/modules/orders/orders.service.ts
import {
  Injectable, Logger, NotFoundException, BadRequestException,
  InternalServerErrorException, ForbiddenException
} from '@nestjs/common';
import { PrismaService } from 'prisma.service'; // Ajusta ruta
import { CreateOrderDto } from './dto/create-order.dto';

import { Order, Prisma, User, Role, OrderStatus, Product } from '@prisma/client';
import { CartService } from '../cart/cart.service'; // Importa CartService
import { NotFoundExceptionCustom } from 'src/common/exceptions/exceptions'; // Ajusta ruta
import { OrderWithDetails } from './interfaces/order-with-details.interface';
import { PaymentsService } from 'src/payments/payments.service';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { OrderCreatedEvent } from 'src/common/events/order-created.event';
import { OrderStatusUpdatedEvent } from 'src/common/events/order-status-updated.event';
import { UpdateOrderShippingDto } from './dto/update-order-shipping.dto';
import { PromotionsService } from 'src/promotions/promotions.service';

@Injectable()
export class OrdersService {
  private readonly logger = new Logger(OrdersService.name);

  // Inyectamos Prisma, CartService (para obtener ítems y limpiar) y potencialmente ProductsService
  constructor(
      private prisma: PrismaService,
      private cartService: CartService,
      private eventEmitter: EventEmitter2, // <-- Inyecta EventEmitter2
      private promotionsService: PromotionsService, // <-- INYECCIÓN

      private paymentsService: PaymentsService // <-- INYECCIÓN

      // private productsService: ProductsService, // Podrías inyectar ProductsService si necesitas lógica compleja de productos
  ) { }

  /**
   * Crea un nuevo pedido para un usuario autenticado.
   * @param userId - ID del usuario que realiza el pedido.
   * @param createOrderDto - DTO con los IDs de dirección y notas.
   * @returns El pedido creado con todos sus detalles.
   */
  async create(userId: string, createOrderDto: CreateOrderDto): Promise<OrderWithDetails> {
    this.logger.log(`Usuario ID: ${userId} - Iniciando creación de pedido con DTO: ${JSON.stringify(createOrderDto)}`);
    // Desestructura incluyendo el nuevo promotionCode
    const { shippingAddressId, billingAddressId, notes, promotionCode } = createOrderDto;

    return this.prisma.$transaction(async (tx) => {
        this.logger.debug(`[Transacción] Iniciada para pedido de usuario ${userId}`);

        // 1. Obtener carrito y validar ítems/stock (como antes)
        const userCart = await this.cartService.getUserCart(userId);
        if (!userCart || userCart.items.length === 0) { throw new BadRequestException('Tu carrito está vacío.'); }
        this.logger.debug(`[Transacción] Carrito obtenido con ${userCart.items.length} tipos de ítems.`);

        // 2. Verificar direcciones (como antes)
        const [shippingAddress, billingAddress] = await Promise.all([
             tx.address.findUnique({ where: { id: shippingAddressId } }),
             tx.address.findUnique({ where: { id: billingAddressId } })
         ]);
         if (!shippingAddress || shippingAddress.userId !== userId) { throw new BadRequestException(`Dirección de envío inválida.`); }
         if (!billingAddress || billingAddress.userId !== userId) { throw new BadRequestException(`Dirección de facturación inválida.`); }
        this.logger.debug('[Transacción] Direcciones verificadas.');

        // 3. Verificar stock, obtener precios actuales y preparar datos de ítems
        let subtotal = new Prisma.Decimal(0);
        const orderItemsData: Prisma.OrderItemCreateManyOrderInput[] = [];
        const productStockUpdates: Prisma.PrismaPromise<any>[] = [];
        const itemsForValidationContext: any[] = []; // Para validación de promo

        this.logger.debug('[Transacción] Verificando stock y precios de productos...');
        for (const item of userCart.items) {
            const product = await tx.product.findUnique({
                where: { id: item.productId },
                 // Incluir categorías para validación de promoción
                include: { categories: { select: { id: true } } }
             });
             if (!product || !product.isActive || product.stock < item.quantity) { throw new BadRequestException(`Stock insuficiente o producto no disponible para "${item.product?.name ?? item.productId}".`); }
             const itemPrice = product.price; subtotal = subtotal.add(itemPrice.mul(item.quantity));
             orderItemsData.push({ productId: item.productId, quantity: item.quantity, price: itemPrice });
             productStockUpdates.push(tx.product.update({ where: { id: item.productId }, data: { stock: { decrement: item.quantity } } }));
             // Añadir al contexto para validar promo
             itemsForValidationContext.push({ productId: item.productId, categoryIds: product.categories.map(c => c.id), quantity: item.quantity });
        }
         this.logger.debug(`[Transacción] Stock verificado. Subtotal (antes de promo): ${subtotal}`);


        // --- 4. LÓGICA DE PROMOCIÓN ---
        let appliedPromotionId: string | null = null;
        let discountAmount = new Prisma.Decimal(0); // Usar Decimal para el descuento

        if (promotionCode) {
            this.logger.debug(`[Transacción] Intentando validar código: ${promotionCode}`);
            const validationContext = { userId, subtotal: subtotal.toNumber(), items: itemsForValidationContext };
            try {
                // Valida el código contra el contexto actual
                const promotion = await this.promotionsService.validatePromotion(promotionCode, validationContext);
                this.logger.debug(`[Transacción] Código "${promotionCode}" validado. Tipo: ${promotion.type}`);
                // Calcula el descuento
                const calculatedDiscount = this.promotionsService.calculateDiscount(promotion, validationContext);
                discountAmount = new Prisma.Decimal(calculatedDiscount); // Convertir a Decimal
                appliedPromotionId = promotion.id;
                this.logger.log(`[Transacción] Descuento calculado: ${discountAmount} para promoción ID: ${appliedPromotionId}`);
            } catch (error) {
                 // Si la validación falla (BadRequestException de PromotionsService), la transacción se revertirá
                 this.logger.warn(`[Transacción] Falló validación de código "${promotionCode}": ${error.message}`);
                 throw error; // Relanza el BadRequestException para que falle la transacción
             }
        }
        // --- FIN LÓGICA DE PROMOCIÓN ---

        // 5. Calcular otros costos y total FINAL
        const shippingCost = new Prisma.Decimal(5.00); // Ejemplo
        const tax = subtotal.mul(0.18); // Ejemplo (¿sobre subtotal o subtotal - descuento?) - Asumamos sobre subtotal
        // Resta el descuento calculado al total
        const total = subtotal.add(shippingCost).add(tax).sub(discountAmount);
         // Asegurarse que el total no sea negativo
        const finalTotal = total.lessThan(0) ? new Prisma.Decimal(0) : total;
         this.logger.debug(`[Transacción] Totales calculados. Envío: ${shippingCost}, Impuesto: ${tax}, Descuento: ${discountAmount}, Total Final: ${finalTotal}`);

        // 6. Generar número de pedido
        const orderNumber = `ORD-${Date.now()}-${Math.random().toString(36).substring(2, 7).toUpperCase()}`;
        this.logger.debug(`[Transacción] Número de pedido generado: ${orderNumber}`);

        // 7. Crear el registro de la Orden, incluyendo datos de promoción
        this.logger.debug('[Transacción] Creando registro de Order...');
        const order = await tx.order.create({
            data: {
                userId, shippingAddressId, billingAddressId, subtotal,
                shippingCost, tax,
                discountAmount: discountAmount, // Guarda el descuento
                appliedPromotionId: appliedPromotionId, // Guarda el ID de la promo
                total: finalTotal, // Guarda el total CON descuento
                status: OrderStatus.PAYMENT_PENDING,
                orderNumber, notes,
                orderItems: { createMany: { data: orderItemsData } },
            },
             include: { // Incluir para el evento
                 user: { select: { id: true, email: true, firstName: true, lastName: true } },
                 shippingAddress: true, billingAddress: true, payment: true,
                 orderItems: { include: { product: { select: { id: true, name: true, slug: true, images: true } } } },
                 appliedPromotion: true // Incluir la promoción aplicada
             }
        });
        this.logger.log(`[Transacción] Orden creada con ID: ${order.id}`);

        // 8. Crear registro de pago inicial (con el total final)
        this.logger.debug(`[Transacción] Creando registro de pago para Orden ID: ${order.id}`);
        await this.paymentsService.createInitialPaymentRecord(tx, order.id, finalTotal, 'PENDING_METHOD');
        this.logger.debug(`[Transacción] Registro de pago creado.`);

        // 9. Incrementar uso de promoción SI se aplicó una
        if (appliedPromotionId) {
            await this.promotionsService.incrementUsage(appliedPromotionId, tx);
        }

        // 10. Deducir el stock de los productos
        this.logger.debug('[Transacción] Deduciendo stock...');
        await Promise.all(productStockUpdates);
        this.logger.debug('[Transacción] Stock deducido.');

        // 11. Vaciar el carrito
        this.logger.debug(`[Transacción] Vaciando carrito ID: ${userCart.id}`);
        await tx.cartItem.deleteMany({ where: { cartId: userCart.id } });
        this.logger.debug('[Transacción] Carrito vaciado.');

        // 12. Emitir evento order.created
        try {
            this.eventEmitter.emit('order.created', new OrderCreatedEvent(order as OrderWithDetails));
            this.logger.log(`Evento order.created emitido para Orden ID: ${order.id}`);
        } catch (eventError) {
             this.logger.error(`Error emitiendo evento order.created: ${eventError.message}`, eventError.stack);
        }

        // 13. Devolver el pedido completo recién creado
        this.logger.debug(`[Transacción] Obteniendo detalles finales del pedido ${order.id}`);
        // No es necesario volver a buscar si ya tenemos 'order' con los includes necesarios
        return order as OrderWithDetails;

    }, { timeout: 20000 }); // Aumentar timeout por si las validaciones/cálculos toman tiempo
}


  /**
   * Obtiene el historial de pedidos de un usuario específico.
   * @param userId - ID del usuario autenticado.
   * @returns Un array con los pedidos del usuario y sus detalles.
   */
  async findAllByUser(userId: string): Promise<OrderWithDetails[]> {
      this.logger.debug(`Obteniendo historial de pedidos para usuario ID: ${userId}`);
      try {
          const orders = await this.prisma.order.findMany({
              where: { userId },
              orderBy: { createdAt: 'desc' }, // Más recientes primero
              include: { // Incluir detalles para la interfaz OrderWithDetails
                  orderItems: {
                      include: { product: { select: { id: true, name: true, slug: true, images: true } } }
                  },
                  shippingAddress: { select: { city: true, country: true } }, // Solo algunos detalles
                  billingAddress: { select: { city: true, country: true } },
                  payment: { select: { status: true, paymentMethod: true } }
              }
          });
          this.logger.log(`Se encontraron ${orders.length} pedidos para usuario ID: ${userId}`);
          return orders as OrderWithDetails[]; // Type assertion si la selección es parcial
      } catch (error) {
           this.logger.error(`Error obteniendo historial de pedidos para usuario ID ${userId}: ${error.message}`, error.stack);
           throw new InternalServerErrorException('No se pudo obtener el historial de pedidos.');
      }
  }

  /**
   * Obtiene los detalles de un pedido específico.
   * Verifica si el usuario autenticado es el dueño del pedido o un administrador.
   * @param id - ID del pedido.
   * @param user - Usuario autenticado (contiene id y roles).
   * @returns Los detalles completos del pedido.
   * @throws NotFoundExceptionCustom si el pedido no existe.
   * @throws ForbiddenException si el usuario no es dueño ni administrador.
   */
  async findOne(id: string, user: User): Promise<OrderWithDetails> {
      this.logger.debug(`Usuario ID: ${user.id} - Obteniendo detalles del pedido ID: ${id}`);
      try {
          const order = await this.prisma.order.findUnique({
              where: { id },
              include: { // Incluir todos los detalles
                  orderItems: { include: { product: { select: { id: true, name: true, slug: true, images: true } } } },
                  user: { select: { id: true, email: true, firstName: true, lastName: true } },
                  shippingAddress: true,
                  billingAddress: true,
                  payment: true,
                  dropshippingOrders: true // Incluir si es relevante
              }
          });

          if (!order) {
              this.logger.warn(`Pedido con ID ${id} no encontrado.`);
              throw new NotFoundExceptionCustom(`Pedido con ID "${id}" no encontrado.`);
          }

          // Verificar permisos: El usuario es dueño O es ADMIN
          const isAdmin = user.roles.includes(Role.ADMIN);
          if (order.userId !== user.id && !isAdmin) {
              this.logger.warn(`Usuario ID ${user.id} intentó acceder al pedido ID ${id} sin permisos.`);
              throw new ForbiddenException('No tienes permiso para ver este pedido.');
          }

          this.logger.log(`Detalles del pedido ID ${id} obtenidos exitosamente.`);
          return order as OrderWithDetails;

      } catch (error) {
           if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2023') {
              this.logger.warn(`ID de pedido inválido proporcionado: ${id}`);
              throw new BadRequestException(`El ID de pedido "${id}" no es un UUID válido.`);
          }
           if (error instanceof NotFoundExceptionCustom || error instanceof ForbiddenException) {
              throw error; // Relanza excepciones conocidas
          }
           this.logger.error(`Error buscando pedido con ID ${id}: ${error.message}`, error.stack);
          throw new InternalServerErrorException('No se pudo obtener el pedido.');
      }
  }

  // Asegúrate de tener estas importaciones al principio del archivo

  /**
   * Actualiza el estado de un pedido (Solo ADMIN).
   * @param id - ID del pedido.
   * @param status - Nuevo estado del pedido.
   * @param performingUser - El usuario (Admin) que realiza la actualización.
   * @returns El pedido actualizado con detalles.
   */
  async updateStatus(id: string, status: OrderStatus, performingUser: User): Promise<OrderWithDetails> {
    this.logger.log(`ADMIN [${performingUser.email}] - Intentando actualizar estado del pedido ID: ${id} a ${status}`);
    // TODO: Validar transición de estado si es necesario

    try {
        const updatedOrder = await this.prisma.order.update({
            where: { id },
            data: { status },
            include: { // Incluir detalles para el evento y la respuesta
                orderItems: { include: { product: { select: { id: true, name: true, slug: true, images: true } } } },
                user: { select: { id: true, email: true, firstName: true, lastName: true } },
                shippingAddress: true,
                billingAddress: true,
                payment: true,
                // dropshippingOrders: true // Descomenta si lo necesitas
            }
        });
        this.logger.log(`Estado del pedido ID ${id} actualizado a ${status}`);

        // --- EMITIR EVENTO order.status.updated (CORREGIDO) ---
         try {
            // CORREGIDO: Pasar el ID del usuario como SEGUNDO argumento
            this.eventEmitter.emit(
                'order.status.updated',
                new OrderStatusUpdatedEvent(updatedOrder as OrderWithDetails, performingUser.id) // <-- Pasar performingUser.id
            );
            this.logger.log(`Evento order.status.updated emitido para Orden ID: ${id}`);
        } catch (eventError) {
            this.logger.error(`Error emitiendo evento order.status.updated: ${eventError.message}`);
        }
        // --- FIN EMITIR EVENTO ---

        return updatedOrder as OrderWithDetails;

    } catch (error) {
         this.logger.error(`ADMIN - Error actualizando estado del pedido ID ${id}: ${error.message}`, error.stack);
         if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025') {
             throw new NotFoundExceptionCustom(`Pedido con ID "${id}" no encontrado durante la actualización de estado.`);
         }
          if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2023') {
              this.logger.warn(`ID de pedido inválido proporcionado al actualizar estado: ${id}`);
              throw new BadRequestException(`El ID de pedido "${id}" no es un UUID válido.`);
          }
        throw new InternalServerErrorException('No se pudo actualizar el estado del pedido.');
    }
}


/**
     * Obtiene TODOS los pedidos (para administradores), con paginación y filtros básicos.
     * @param filterDto - DTO con filtros y paginación (ejemplo básico).
     * @returns Lista paginada de pedidos con detalles.
     */
async findAllByAdmin(filterDto?: { page?: number; per_page?: number; status?: OrderStatus; userId?: string }): Promise<{ data: OrderWithDetails[]; total: number }> {
  const { page = 1, per_page = 10, status, userId } = filterDto || {};
  const skip = (page - 1) * per_page;
  const take = per_page;

  const where: Prisma.OrderWhereInput = {};
  if (status) {
      where.status = status;
  }
  if (userId) {
      where.userId = userId;
  }

  this.logger.debug(`ADMIN - Buscando todos los pedidos con filtros: ${JSON.stringify(where)} - Pagina: ${page}, PorPagina: ${take}`);

  try {
      const [orders, total] = await this.prisma.$transaction([
          this.prisma.order.findMany({
              where,
              skip,
              take,
              orderBy: { createdAt: 'desc' },
              include: { // <-- INCLUYE CORREGIDO PARA COINCIDIR CON OrderWithDetails
                  orderItems: {
                      include: {
                          product: {
                              select: { // <-- Selecciona campos para OrderItemWithProduct
                                  id: true,
                                  name: true,
                                  slug: true,
                                  images: true
                              }
                          }
                      }
                  },
                  user: { // <-- Selecciona campos para OrderWithDetails.user
                      select: {
                          id: true,
                          email: true,
                          firstName: true,
                          lastName: true
                      }
                  },
                  shippingAddress: true, // <-- Incluye objeto completo Address
                  billingAddress: true,  // <-- Incluye objeto completo Address
                  payment: true          // <-- Incluye objeto completo Payment (o null)
                  // dropshippingOrders: true // Podrías añadir esto si es parte de OrderWithDetails
              }
          }),
          this.prisma.order.count({ where })
      ]);

      this.logger.log(`ADMIN - Encontrados ${orders.length} pedidos (Total: ${total})`);
      // El aserto de tipo ahora debería funcionar porque la estructura coincide
      return { data: orders as OrderWithDetails[], total };

  } catch (error) {
      this.logger.error(`ADMIN - Error buscando todos los pedidos: ${error.message}`, error.stack);
      throw new InternalServerErrorException('No se pudieron obtener los pedidos.');
  }
}


async updateShippingInfo(id: string, dto: UpdateOrderShippingDto, performingUser: User): Promise<OrderWithDetails> { // <-- PARÁMETRO AÑADIDO
    this.logger.log(`ADMIN [${performingUser.email}] - Actualizando info de envío para Pedido ID: ${id}`); // Log actualizado
    const { trackingNumber, markAsShipped } = dto;

    const orderExists = await this.prisma.order.findUnique({ where: { id } });
    if (!orderExists) {
        throw new NotFoundExceptionCustom(`Pedido con ID "${id}" no encontrado.`);
    }

    const updateData: Prisma.OrderUpdateInput = { trackingNumber: trackingNumber };

    if (markAsShipped === true) {
        if (orderExists.status !== OrderStatus.PROCESSING && orderExists.status !== OrderStatus.PAYMENT_PENDING) {
             this.logger.warn(`Intento de marcar como SHIPPED un pedido ID ${id} con estado ${orderExists.status}`);
        } else {
             updateData.status = OrderStatus.SHIPPED;
             this.logger.log(`Marcando pedido ID ${id} como SHIPPED.`);
        }
    }

    try {
        const updatedOrder = await this.prisma.order.update({
            where: { id },
            data: updateData,
            include: { /* ... includes completos ... */ } // Mantener los includes que tenías
        });

        // Emitir evento SI el estado cambió a SHIPPED
        if (updatedOrder.status === OrderStatus.SHIPPED && orderExists.status !== OrderStatus.SHIPPED) {
            try {
                // CORREGIDO: Pasar performingUser.id como segundo argumento
                this.eventEmitter.emit(
                    'order.status.updated',
                    new OrderStatusUpdatedEvent(updatedOrder as OrderWithDetails, performingUser.id) // <-- Pasar ID
                );
                this.logger.log(`Evento order.status.updated (SHIPPED) emitido para Orden ID: ${id}`);
            } catch (eventError) {
                this.logger.error(`Error emitiendo evento order.status.updated (SHIPPED): ${eventError.message}`, eventError.stack);
            }
        }

        this.logger.log(`Información de envío actualizada para Pedido ID ${id}`);
        return updatedOrder as OrderWithDetails;

    } catch (error) {
        // ... (manejo de errores existente) ...
        this.logger.error(`Error actualizando envío para Pedido ID ${id}: ${error.message}`, error.stack);
        if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025') {
            throw new NotFoundExceptionCustom(`Pedido con ID "${id}" no encontrado durante la actualización de envío.`);
        }
        throw new InternalServerErrorException('No se pudo actualizar la información de envío.');
    }
}


}