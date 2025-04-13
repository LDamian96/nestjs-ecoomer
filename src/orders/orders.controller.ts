// src/modules/orders/orders.controller.ts
import {
  Controller, Get, Post, Body, Patch, Param,
  UseGuards, UseInterceptors, ParseUUIDPipe, Logger,
  Query, ForbiddenException, HttpCode, HttpStatus
} from '@nestjs/common';
import { OrdersService } from './orders.service';

import { Role, User, Order, OrderStatus } from '@prisma/client'; // Importa tipos Prisma
import { JwtAuthGuard } from 'src/common/guards/jwt-auth.guard';
import { CsrfInterceptor } from 'src/common/interceptors/csrf.interceptor';
import { CurrentUser } from 'src/common/decorators/current-user.decorator';
import { CreateOrderDto } from './dto/create-order.dto';
import { OrderWithDetails } from './interfaces/order-with-details.interface';
import { Roles } from 'src/common/decorators/roles.decorator';
import { RolesGuard } from 'src/common/guards/roles.guard';
import { UpdateOrderDto } from './dto/update-order.dto';
import { UpdateOrderShippingDto } from './dto/update-order-shipping.dto';

/**
 * Controlador para gestionar los pedidos.
 */
@Controller('orders')
@UseGuards(JwtAuthGuard) // Todas las rutas requieren autenticación por defecto
@UseInterceptors(CsrfInterceptor) // Protección CSRF para POST, PATCH, PUT, DELETE
export class OrdersController {
  private readonly logger = new Logger(OrdersController.name);

  constructor(private readonly ordersService: OrdersService) {}

  /**
   * POST /api/orders
   * Crea un nuevo pedido para el usuario autenticado.
   * @param user El usuario autenticado.
   * @param createOrderDto DTO con la información del pedido.
   * @returns El pedido recién creado con todos sus detalles.
   */
  @Post()
  @HttpCode(HttpStatus.CREATED)
  async create(
    @CurrentUser() user: User,
    @Body() createOrderDto: CreateOrderDto
  ): Promise<OrderWithDetails> { // Devuelve el tipo detallado
    this.logger.log(`[${user.email}] Creando nuevo pedido`);
    // Pasamos el ID del usuario al servicio
    return this.ordersService.create(user.id, createOrderDto);
  }

  /**
   * GET /api/orders
   * Obtiene el historial de pedidos del usuario autenticado.
   * @param user El usuario autenticado.
   * @returns Un array con los pedidos del usuario.
   */
  @Get()
  async findAllByUser(@CurrentUser() user: User): Promise<OrderWithDetails[]> { // Devuelve array del tipo detallado
    this.logger.log(`[${user.email}] Obteniendo historial de pedidos`);
    return this.ordersService.findAllByUser(user.id);
  }

  /**
   * GET /api/orders/:id
   * Obtiene los detalles de un pedido específico.
   * Accesible por el dueño del pedido o por un administrador.
   * @param user El usuario autenticado.
   * @param id El ID (UUID) del pedido.
   * @returns Los detalles del pedido.
   */
  @Get(':id')
  async findOne(
    @CurrentUser() user: User,
    @Param('id', ParseUUIDPipe) id: string
  ): Promise<OrderWithDetails> { // Devuelve el tipo detallado
    this.logger.log(`[${user.email}] Obteniendo pedido ID: ${id}`);
    // El servicio se encargará de verificar si el usuario es dueño o admin
    return this.ordersService.findOne(id, user);
  }

  /**
   * PATCH /api/orders/:id/status
   * Actualiza el estado de un pedido (Solo ADMIN).
   * @param id El ID (UUID) del pedido.
   * @param updateOrderStatusDto DTO con el nuevo estado.
   * @returns El pedido actualizado.
   */
  @Patch(':id/status')
  @Roles(Role.ADMIN)
  @UseGuards(RolesGuard) // Guardia de Roles aplicado
  async updateStatus(
      @Param('id', ParseUUIDPipe) id: string,
      @Body() updateOrderStatusDto: UpdateOrderDto,
      @CurrentUser() performingUser: User // <-- AÑADIDO: Obtener usuario Admin
  ): Promise<OrderWithDetails> {
      this.logger.log(`ADMIN [${performingUser.email}] - Actualizando estado del pedido ID: ${id} a ${updateOrderStatusDto.status}`);
      // CORREGIDO: Pasar el usuario (Admin) al servicio
      return this.ordersService.updateStatus(id, updateOrderStatusDto.status, performingUser);
  }

  // --- Futuros Endpoints Potenciales ---
  // @Post(':id/cancel') // Para que un usuario cancele su propio pedido (con restricciones)
  // @UseGuards(JwtAuthGuard)
  // async cancelOrder(@CurrentUser() user: User, @Param('id', ParseUUIDPipe) id: string) {
  //   // Lógica en el servicio para cancelar si el estado lo permite y pertenece al usuario
  // }

 
  @Get('/admin/all') // Nueva ruta específica para admin
  @Roles(Role.ADMIN) // Solo ADMIN puede acceder
  // El @UseGuards(RolesGuard) ya está a nivel de controlador, @Roles especifica el rol
  async findAllByAdmin(
    // Recibe query params directamente o a través de un DTO específico para admin
    @Query('page') page?: string,
    @Query('per_page') per_page?: string,
    @Query('status') status?: OrderStatus,
    @Query('userId', new ParseUUIDPipe({ optional: true })) userId?: string // Valida UUID si se proporciona
  ): Promise<{ data: OrderWithDetails[]; total: number }> {
    this.logger.log(`ADMIN - Obteniendo todos los pedidos con filtros: page=${page}, per_page=${per_page}, status=${status}, userId=${userId}`);
    // Convierte page y per_page a números si existen
    const pageNum = page ? parseInt(page, 10) : undefined;
    const perPageNum = per_page ? parseInt(per_page, 10) : undefined;
    // Pasa los filtros al servicio
    return this.ordersService.findAllByAdmin({ page: pageNum, per_page: perPageNum, status, userId });
  }


    /**
     * PATCH /api/orders/:id/shipping
     * Actualiza la información de envío (número de seguimiento) de un pedido.
     * Opcionalmente, marca el pedido como enviado (SHIPPED). (Solo ADMIN)
     * @param id El ID (UUID) del pedido.
     * @param updateOrderShippingDto DTO con trackingNumber y markAsShipped.
     * @returns El pedido actualizado con detalles.
     */
    @Patch(':id/shipping')
      @Roles(Role.ADMIN)
      @UseGuards(RolesGuard)
      async updateShippingInfo(
          @Param('id', ParseUUIDPipe) id: string,
          @Body() updateOrderShippingDto: UpdateOrderShippingDto,
          @CurrentUser() performingUser: User // <-- AÑADIDO: Obtener usuario Admin
      ): Promise<OrderWithDetails> {
          this.logger.log(`ADMIN [${performingUser.email}] - Actualizando info de envío para Pedido ID: ${id} - Tracking: ${updateOrderShippingDto.trackingNumber}`);
          // CORREGIDO: Pasar el usuario (Admin) al servicio
          return this.ordersService.updateShippingInfo(id, updateOrderShippingDto, performingUser);
      }
}