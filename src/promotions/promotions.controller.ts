// src/promotions/promotions.controller.ts
import {
  Controller, Get, Post, Body, Patch, Param, Delete, Query,
  UseGuards, UseInterceptors, ParseUUIDPipe, Logger, HttpCode, HttpStatus,
  BadRequestException,
} from '@nestjs/common';
import { PromotionsService } from './promotions.service';
import { CreatePromotionDto } from './dto/create-promotion.dto';
import { UpdatePromotionDto } from './dto/update-promotion.dto';
import { FindPromotionsDto } from './dto/find-promotions.dto';
import { ApplyPromotionDto } from './dto/apply-promotion.dto'; // Importa DTO para aplicar
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard'; // Ajusta ruta
import { RolesGuard } from '../common/guards/roles.guard';     // Ajusta ruta
import { Roles } from '../common/decorators/roles.decorator'; // Ajusta ruta
import { Role, User, Promotion } from '@prisma/client';           // Importa tipos
import { CsrfInterceptor } from '../common/interceptors/csrf.interceptor'; // Ajusta ruta
import { CurrentUser } from '../common/decorators/current-user.decorator'; // Ajusta ruta
import { CartService } from '../cart/cart.service'; // Importar CartService
import { NotFoundExceptionCustom } from 'src/common/exceptions/exceptions'; // Ajusta ruta


/**
 * Controlador para gestionar Promociones (Admin) y validar códigos (Usuario).
 */
@Controller('promotions')
@UseInterceptors(CsrfInterceptor) // Aplica CSRF a POST, PATCH, DELETE
export class PromotionsController {
  private readonly logger = new Logger(PromotionsController.name);

  constructor(
      private readonly promotionsService: PromotionsService,
      private readonly cartService: CartService // Inyectar CartService para obtener contexto
    ) {}

  /**
   * POST /api/promotions - Crear una nueva promoción (Admin)
   */
  @Post()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN)
  @HttpCode(HttpStatus.CREATED)
  async create(@Body() createPromotionDto: CreatePromotionDto): Promise<{ message: string; data: Promotion }> {
    this.logger.log(`ADMIN - Creando promoción con código: ${createPromotionDto.code}`);
    const promotion = await this.promotionsService.create(createPromotionDto);
    return { message: 'Promotion created successfully.', data: promotion };
  }

  /**
   * GET /api/promotions - Obtener todas las promociones (Admin)
   */
  @Get()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN)
  async findAll(@Query() findPromotionsDto: FindPromotionsDto): Promise<{ data: Promotion[], total: number }> {
    this.logger.log(`ADMIN - Obteniendo promociones con filtros: ${JSON.stringify(findPromotionsDto)}`);
    return this.promotionsService.findAll(findPromotionsDto);
  }

  /**
   * GET /api/promotions/:id - Obtener una promoción por ID (Admin)
   */
  @Get(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN)
  async findOne(@Param('id', ParseUUIDPipe) id: string): Promise<Promotion> {
    this.logger.log(`ADMIN - Obteniendo promoción ID: ${id}`);
    return this.promotionsService.findOne(id);
  }

  /**
   * PATCH /api/promotions/:id - Actualizar una promoción (Admin)
   */
  @Patch(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN)
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() updatePromotionDto: UpdatePromotionDto
  ): Promise<{ message: string; data: Promotion }> {
    this.logger.log(`ADMIN - Actualizando promoción ID: ${id}`);
    const updatedPromotion = await this.promotionsService.update(id, updatePromotionDto);
     return { message: 'Promotion updated successfully.', data: updatedPromotion };
  }

  /**
   * DELETE /api/promotions/:id - Desactivar una promoción (Admin)
   */
  @Delete(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN)
  @HttpCode(HttpStatus.OK) // Devolver 200 con la data desactivada
  async deactivate(@Param('id', ParseUUIDPipe) id: string): Promise<{ message: string; data: Promotion }> {
    this.logger.log(`ADMIN - Desactivando promoción ID: ${id}`);
    const deactivatedPromotion = await this.promotionsService.deactivate(id);
     return { message: 'Promotion deactivated successfully.', data: deactivatedPromotion };
  }

  /**
   * POST /api/promotions/apply - Validar y obtener info de un código de promoción (Usuario Logueado)
   * Este endpoint valida el código contra el carrito actual del usuario.
   */
  @Post('apply')
  @UseGuards(JwtAuthGuard) // Requiere usuario logueado
  async applyPromotion(
    @CurrentUser() user: User,
    @Body() applyPromotionDto: ApplyPromotionDto
  ): Promise<{ message: string; discountAmount: number; code: string; description?: string | null }> {
    this.logger.log(`[${user.email}] Intentando aplicar código: ${applyPromotionDto.code}`);

    // 1. Obtener el carrito actual del usuario
    const cart = await this.cartService.getUserCart(user.id);
    if (!cart || cart.items.length === 0) {
        throw new BadRequestException('Tu carrito está vacío.');
    }

    // 2. Preparar el contexto para la validación
    //    ¡IMPORTANTE! Asegúrate que getUserCart incluya categoryIds en los productos
    //    Si no, necesitarás hacer una consulta adicional aquí para obtenerlos.
    const validationContext = {
        userId: user.id,
        subtotal: cart.subtotal, // Usar el subtotal calculado por CartService
        items: cart.items.map(item => ({
            productId: item.productId,
            // Necesitamos las categorías del producto aquí
            // Asumiendo que product.categories está disponible (requiere ajuste en CartService/include)
            categoryIds: item.product.categories?.map(cat => cat.id) ?? [], // Ejemplo, ajustar si no existe
            quantity: item.quantity
        }))
    };

    // 3. Validar la promoción
    const promotion = await this.promotionsService.validatePromotion(applyPromotionDto.code, validationContext);

    // 4. Calcular el descuento (el servicio ya valida fechas, límites, etc.)
    const discountAmount = this.promotionsService.calculateDiscount(promotion, validationContext);

    this.logger.log(`Código "${applyPromotionDto.code}" aplicado exitosamente para usuario ${user.email}. Descuento: ${discountAmount}`);
    return {
        message: 'Promotion code applied successfully.',
        discountAmount: discountAmount,
        code: promotion.code,
        description: promotion.description
    };
  }
}