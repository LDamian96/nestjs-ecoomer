// src/modules/cart/cart.controller.ts
import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  UseGuards,
  UseInterceptors,
  ParseUUIDPipe,
  HttpCode,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { CartService, CartWithDetails } from './cart.service'; // Importa el servicio y el tipo
import { AddToCartDto } from './dto/add-to-cart.dto';
import { UpdateCartItemDto } from './dto/update-cart-item.dto';
import { User } from '@prisma/client'; // Importa el tipo User
import { CsrfInterceptor } from 'src/common/interceptors/csrf.interceptor';
import { JwtAuthGuard } from 'src/common/guards/jwt-auth.guard';
import { CurrentUser } from 'src/common/decorators/current-user.decorator';

/**
 * Controlador para gestionar el carrito de compras del usuario autenticado.
 * Todas las rutas requieren autenticación JWT.
 * Las rutas POST, PATCH, DELETE también requieren protección CSRF.
 */
@Controller('cart')
@UseGuards(JwtAuthGuard) // Aplica autenticación JWT a todo el controlador
@UseInterceptors(CsrfInterceptor) // Aplica protección CSRF a todo el controlador (se omite en GET)
export class CartController {
  private readonly logger = new Logger(CartController.name);

  constructor(private readonly cartService: CartService) {}

  /**
   * GET /api/cart
   * Obtiene el carrito del usuario actualmente autenticado.
   * Crea un carrito vacío si el usuario no tiene uno.
   * @param user El usuario autenticado (inyectado por @CurrentUser)
   * @returns El carrito con sus ítems y detalles del producto.
   */
  @Get()
  async getUserCart(@CurrentUser() user: User): Promise<CartWithDetails> {
    this.logger.log(`Usuario ID: ${user.id} - Obteniendo carrito`);
    // El servicio se encarga de buscar o crear el carrito si es necesario
    return this.cartService.getUserCart(user.id);
  }

  /**
   * POST /api/cart/items
   * Añade un producto al carrito del usuario o incrementa su cantidad si ya existe.
   * @param user El usuario autenticado.
   * @param addToCartDto DTO con productId y quantity.
   * @returns El carrito actualizado.
   */
  @Post('items')
  @HttpCode(HttpStatus.OK) // Devolver 200 OK en lugar de 201 Created
  async addItem(
    @CurrentUser() user: User,
    @Body() addToCartDto: AddToCartDto,
  ): Promise<CartWithDetails> {
    this.logger.log(`Usuario ID: ${user.id} - Añadiendo ítem: ${JSON.stringify(addToCartDto)}`);
    return this.cartService.addItem(user.id, addToCartDto);
  }

  /**
   * PATCH /api/cart/items/:itemId
   * Actualiza la cantidad de un ítem específico en el carrito.
   * @param user El usuario autenticado.
   * @param itemId El ID del CartItem a actualizar (validado como UUID).
   * @param updateCartItemDto DTO con la nueva quantity.
   * @returns El carrito actualizado.
   */
  @Patch('items/:itemId')
  async updateItem(
    @CurrentUser() user: User,
    @Param('itemId', ParseUUIDPipe) itemId: string,
    @Body() updateCartItemDto: UpdateCartItemDto,
  ): Promise<CartWithDetails> {
    this.logger.log(`Usuario ID: ${user.id} - Actualizando ítem ID: ${itemId} - Data: ${JSON.stringify(updateCartItemDto)}`);
    return this.cartService.updateItem(user.id, itemId, updateCartItemDto);
  }

  /**
   * DELETE /api/cart/items/:itemId
   * Elimina un ítem específico del carrito.
   * @param user El usuario autenticado.
   * @param itemId El ID del CartItem a eliminar (validado como UUID).
   * @returns El carrito actualizado.
   */
  @Delete('items/:itemId')
  @HttpCode(HttpStatus.OK) // Devolver 200 OK con el carrito actualizado
  async removeItem(
    @CurrentUser() user: User,
    @Param('itemId', ParseUUIDPipe) itemId: string,
  ): Promise<CartWithDetails> {
    this.logger.log(`Usuario ID: ${user.id} - Eliminando ítem ID: ${itemId}`);
    return this.cartService.removeItem(user.id, itemId);
  }

  /**
   * DELETE /api/cart
   * Vacía completamente el carrito del usuario actual.
   * @param user El usuario autenticado.
   * @returns El carrito vacío.
   */
  @Delete()
  @HttpCode(HttpStatus.OK) // Devolver 200 OK con el carrito vacío
  async clearCart(@CurrentUser() user: User): Promise<CartWithDetails> {
    this.logger.log(`Usuario ID: ${user.id} - Vaciando carrito`);
    return this.cartService.clearCart(user.id);
  }
}