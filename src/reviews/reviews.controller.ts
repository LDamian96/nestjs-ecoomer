// src/reviews/reviews.controller.ts
import {
  Controller, Get, Post, Body, Patch, Param, Delete,
  UseGuards, UseInterceptors, ParseUUIDPipe, Query, Logger,
  HttpCode, HttpStatus, ForbiddenException // Importa ForbiddenException
} from '@nestjs/common';
import { ReviewsService } from './reviews.service';
import { CreateReviewDto } from './dto/create-review.dto';
import { UpdateReviewDto } from './dto/update-review.dto';
import { FindReviewsDto } from './dto/find-reviews.dto'; // Importa DTO para filtros
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard'; // Ajusta ruta
import { RolesGuard } from '../common/guards/roles.guard';     // Ajusta ruta
import { Roles } from '../common/decorators/roles.decorator'; // Ajusta ruta
import { CurrentUser } from '../common/decorators/current-user.decorator'; // Ajusta ruta
import { Role, User, Review } from '@prisma/client';                  // Importa tipos Prisma
import { Public } from '../common/decorators/public.decorator'; // Ajusta ruta
import { CsrfInterceptor } from '../common/interceptors/csrf.interceptor'; // Ajusta ruta

/**
 * Controlador para gestionar las reseñas de productos.
 */
@Controller('reviews')
@UseInterceptors(CsrfInterceptor) // Aplica CSRF a POST, PATCH, DELETE
export class ReviewsController {
  private readonly logger = new Logger(ReviewsController.name);

  constructor(private readonly reviewsService: ReviewsService) {}

  /**
   * POST /api/reviews
   * Crea una nueva reseña para un producto. Requiere que el usuario esté autenticado
   * y haya comprado/recibido el producto.
   * @param user El usuario autenticado.
   * @param createReviewDto Datos de la nueva reseña.
   * @returns La reseña creada.
   */
  @Post()
  @UseGuards(JwtAuthGuard) // Requiere autenticación
  @HttpCode(HttpStatus.CREATED)
  async create(
    @CurrentUser() user: User,
    @Body() createReviewDto: CreateReviewDto
  ): Promise<Review> {
    this.logger.log(`[${user.email}] Creando reseña para Producto ID: ${createReviewDto.productId}`);
    // El servicio verifica si el usuario puede reseñar este producto
    return this.reviewsService.create(user.id, createReviewDto);
  }

  /**
   * GET /api/reviews/product/:productId
   * Obtiene las reseñas aprobadas para un producto específico, paginadas y filtradas.
   * Ruta pública.
   * @param productId ID del producto.
   * @param findReviewsDto Query params para paginación y filtros.
   * @returns Lista paginada de reseñas y total.
   */
  @Public() // Ruta pública
  @Get('product/:productId')
  async findAllByProduct(
    @Param('productId', ParseUUIDPipe) productId: string,
    @Query() findReviewsDto: FindReviewsDto
  ): Promise<{ data: Review[], total: number }> {
    this.logger.log(`Obteniendo reseñas para Producto ID: ${productId} con filtros: ${JSON.stringify(findReviewsDto)}`);
    return this.reviewsService.findAllByProduct(productId, findReviewsDto);
  }

  /**
   * GET /api/reviews/admin/all
   * Obtiene TODAS las reseñas (aprobadas y no aprobadas) para moderación (ADMIN).
   * @param findReviewsDto Query params para paginación y filtros.
   * @returns Lista paginada de reseñas y total.
   */
  @Get('admin/all')
  @UseGuards(JwtAuthGuard, RolesGuard) // Requiere JWT y Rol
  @Roles(Role.ADMIN) // Solo ADMIN
  async findAllAdmin(
    @Query() findReviewsDto: FindReviewsDto
  ): Promise<{ data: Review[], total: number }> {
    this.logger.log(`ADMIN - Obteniendo todas las reseñas con filtros: ${JSON.stringify(findReviewsDto)}`);
    return this.reviewsService.findAllAdmin(findReviewsDto);
  }

  /**
   * PATCH /api/reviews/:id
   * Actualiza una reseña existente (ej: aprobarla) (ADMIN).
   * @param id ID de la reseña a actualizar.
   * @param updateReviewDto Datos a actualizar.
   * @returns La reseña actualizada.
   */
  @Patch(':id')
  @UseGuards(JwtAuthGuard, RolesGuard) // Requiere JWT y Rol
  @Roles(Role.ADMIN) // Solo ADMIN
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() updateReviewDto: UpdateReviewDto
  ): Promise<Review> {
    this.logger.log(`ADMIN - Actualizando reseña ID: ${id} con datos: ${JSON.stringify(updateReviewDto)}`);
    return this.reviewsService.update(id, updateReviewDto);
  }

  /**
   * DELETE /api/reviews/:id
   * Elimina una reseña (ADMIN).
   * @param id ID de la reseña a eliminar.
   */
  @Delete(':id')
  @UseGuards(JwtAuthGuard, RolesGuard) // Requiere JWT y Rol
  @Roles(Role.ADMIN) // Solo ADMIN
  @HttpCode(HttpStatus.NO_CONTENT) // Devuelve 204 No Content
  async remove(@Param('id', ParseUUIDPipe) id: string): Promise<void> {
    this.logger.log(`ADMIN - Eliminando reseña ID: ${id}`);
    await this.reviewsService.remove(id);
  }
}