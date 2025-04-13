// src/wishlist/wishlist.controller.ts
import {
  Controller, Get, Post, Delete, Param, Body,
  UseGuards, UseInterceptors, ParseUUIDPipe, Logger, HttpCode, HttpStatus
} from '@nestjs/common';
import { WishlistService } from './wishlist.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard'; // Ajusta ruta
import { CurrentUser } from '../common/decorators/current-user.decorator'; // Ajusta ruta
import { User } from '@prisma/client';
import { CsrfInterceptor } from '../common/interceptors/csrf.interceptor'; // Ajusta ruta
import { ToggleWishlistItemDto } from './dto/toggle-wishlist-item.dto'; // Importa DTO
import { WishlistWithDetails } from './interfaces/wishlist-with-details.interface'; // Importa Interfaz

/**
 * Controlador para gestionar la lista de deseos del usuario autenticado.
 */
@Controller('wishlist')
@UseGuards(JwtAuthGuard) // Todas las rutas requieren autenticación
@UseInterceptors(CsrfInterceptor) // Protección CSRF para POST y DELETE
export class WishlistController {
  private readonly logger = new Logger(WishlistController.name);

  constructor(private readonly wishlistService: WishlistService) {}

  /**
   * GET /api/wishlist
   * Obtiene la lista de deseos del usuario actual con detalles de productos.
   */
  @Get()
  async getWishlist(@CurrentUser() user: User): Promise<WishlistWithDetails> {
    this.logger.log(`[${user.email}] Obteniendo wishlist`);
    return this.wishlistService.getWishlist(user.id);
  }

  /**
   * POST /api/wishlist/items
   * Añade un producto a la lista de deseos del usuario.
   */
  @Post('items')
  @HttpCode(HttpStatus.OK) // Devolver 200 OK con la wishlist actualizada
  async addItem(
    @CurrentUser() user: User,
    @Body() toggleWishlistItemDto: ToggleWishlistItemDto
  ): Promise<WishlistWithDetails> {
    this.logger.log(`[${user.email}] Añadiendo producto ID ${toggleWishlistItemDto.productId} a wishlist`);
    return this.wishlistService.addItem(user.id, toggleWishlistItemDto.productId);
  }

  /**
   * DELETE /api/wishlist/items/:productId
   * Elimina un producto de la lista de deseos del usuario.
   */
  @Delete('items/:productId')
  @HttpCode(HttpStatus.OK) // Devolver 200 OK con la wishlist actualizada
  async removeItem(
    @CurrentUser() user: User,
    @Param('productId', ParseUUIDPipe) productId: string
  ): Promise<WishlistWithDetails> {
    this.logger.log(`[${user.email}] Eliminando producto ID ${productId} de wishlist`);
    return this.wishlistService.removeItem(user.id, productId);
  }
}