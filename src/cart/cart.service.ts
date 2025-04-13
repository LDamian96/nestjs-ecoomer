// src/modules/cart/cart.service.ts
import {
  Injectable,
  Logger,
  NotFoundException,
  BadRequestException,
  InternalServerErrorException,
} from '@nestjs/common';
import { PrismaService } from 'prisma.service'; // Ajusta la ruta si es necesario
import { AddToCartDto } from './dto/add-to-cart.dto';
import { UpdateCartItemDto } from './dto/update-cart-item.dto';
import { Cart, CartItem, Product, Prisma } from '@prisma/client';
import { NotFoundExceptionCustom } from 'src/common/exceptions/exceptions'; // Ajusta la ruta si es necesario

// Definimos un tipo más explícito para la respuesta del carrito con detalles
type CartItemWithProduct = CartItem & {
  product: Pick<Product, 'id' | 'name' | 'price' | 'images' | 'slug' | 'stock' | 'isActive'>
           & { categories: { id: string; name?: string }[] }; // <-- Añadir o asegurar que esté aquí
};

export type CartWithDetails = Cart & {
  items: CartItemWithProduct[];
  subtotal: number; // <-- Subtotal del carrito
  totalItems: number; // <-- Cantidad total de ítems
};

@Injectable()
export class CartService {
  private readonly logger = new Logger(CartService.name);

  constructor(private prisma: PrismaService) {}

  /**
   * Encuentra el carrito de un usuario o crea uno nuevo si no existe.
   * @param userId - El ID del usuario autenticado.
   * @returns El carrito del usuario (puede estar vacío).
   */
  private async findOrCreateCartByUserId(userId: string): Promise<Cart> {
    this.logger.debug(`Buscando o creando carrito para usuario ID: ${userId}`);
    let cart = await this.prisma.cart.findUnique({
      where: { userId },
    });

    if (cart) {
      this.logger.debug(
        `Carrito encontrado con ID: ${cart.id} para usuario ID: ${userId}`,
      );
      return cart;
    }

    this.logger.log(
      `No se encontró carrito para usuario ID: ${userId}. Creando uno nuevo.`,
    );
    try {
      const newCart = await this.prisma.cart.create({
        data: { userId },
      });
      this.logger.log(
        `Carrito creado con ID: ${newCart.id} para usuario ID: ${userId}`,
      );
      return newCart;
    } catch (error) {
      this.logger.error(
        `Error creando carrito para usuario ID ${userId}: ${error.message}`,
        error.stack,
      );
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2003'
      ) {
        throw new BadRequestException('Usuario inválido para crear carrito.');
      }
      throw new InternalServerErrorException('No se pudo crear el carrito.');
    }
  }

  /**
   * Obtiene el carrito del usuario actual con ítems, detalles del producto,
   * subtotal y cantidad total de ítems.
   * Si el carrito no existe, crea uno nuevo.
   */
  
  // src/modules/cart/cart.service.ts

  // ... (imports y otros métodos sin cambios) ...

  /**
   * Obtiene el carrito del usuario actual con ítems, detalles del producto (incluyendo IDs de categoría),
   * subtotal y cantidad total de ítems.
   */
  async getUserCart(userId: string): Promise<CartWithDetails> {
    this.logger.debug(`Obteniendo carrito para usuario ID: ${userId}`);
    const cart = await this.findOrCreateCartByUserId(userId);

    try {
      const cartWithItems = await this.prisma.cart.findUniqueOrThrow({
        where: { id: cart.id },
        include: {
          items: {
            orderBy: [
              { createdAt: 'asc' }
            ],
            include: {
              product: {
                select: { // Seleccionar campos específicos del producto
                  id: true,
                  name: true,
                  price: true,
                  images: true,
                  slug: true,
                  stock: true,
                  isActive: true,
                  // ***** AÑADIDO: Incluir IDs de Categorías *****
                  categories: {
                    select: {
                      id: true // Solo necesitamos el ID de la categoría
                    }
                  }
                  // ***** FIN AÑADIDO *****
                },
              },
            },
          },
        },
      });

      // --- Calcular Totales ---
      let calculatedSubtotal = 0;
      let calculatedTotalItems = 0;
      for (const item of cartWithItems.items) {
        calculatedTotalItems += item.quantity;
        if (item.product && item.product.price) {
          calculatedSubtotal += item.quantity * item.product.price.toNumber();
        } else {
          this.logger.warn(`Ítem de carrito ${item.id} apunta a un producto inválido o sin precio (ID: ${item.productId}). No se incluirá en el subtotal.`);
        }
      }
      calculatedSubtotal = Math.round(calculatedSubtotal * 100) / 100;
      // --- Fin Cálculo de Totales ---

      this.logger.log(`Carrito obtenido para usuario ID: ${userId}. Ítems: ${calculatedTotalItems}, Subtotal: ${calculatedSubtotal.toFixed(2)}`);

      // Añadir los totales calculados y ajustar el tipo
      const result = cartWithItems as any; // Usamos 'any' temporalmente para añadir campos
      result.subtotal = calculatedSubtotal;
      result.totalItems = calculatedTotalItems;

      // Mapear la estructura de producto/categorías si es necesario para el tipo final
      // Esto asegura que el tipo coincida con CartWithDetails -> OrderItemWithProduct -> product.categories
      result.items = result.items.map(item => ({
          ...item,
          product: {
              ...item.product,
              // Prisma devuelve categories como un array de {id: string} según el select
              // Si tu interfaz espera solo un array de strings, mapea aquí:
              // categoryIds: item.product.categories.map(cat => cat.id)
              // Si tu interfaz espera el array de objetos {id: string}, ya está bien
          }
      }));

      return result as CartWithDetails; // Hacemos el cast final

    } catch (error) {
      this.logger.error(`Error obteniendo detalles del carrito ID ${cart.id}: ${error.message}`, error.stack);
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025') {
        this.logger.error(`Carrito con ID ${cart.id} no encontrado inesperadamente.`);
        throw new InternalServerErrorException('Error interno al buscar el carrito.');
      }
      throw new InternalServerErrorException('No se pudieron obtener los detalles del carrito.');
    }
  }

  // ... (resto del servicio sin cambios) ...

  /**
   * Añade un ítem al carrito del usuario o actualiza su cantidad si ya existe.
   */
  async addItem(
    userId: string,
    addToCartDto: AddToCartDto,
  ): Promise<CartWithDetails> {
    const { productId, quantity = 1 } = addToCartDto; // Usar default 1 si no viene quantity
    this.logger.debug(
      `Usuario ID: ${userId} añadiendo producto ID: ${productId}, Cantidad: ${quantity}`,
    );

    const cart = await this.findOrCreateCartByUserId(userId);

    const product = await this.prisma.product.findUnique({
      where: { id: productId },
    });

    // Validaciones de producto y stock
    if (!product) {
      this.logger.warn(
        `Intento de añadir producto no existente ID: ${productId} al carrito ID: ${cart.id}`,
      );
      throw new NotFoundExceptionCustom(
        `Producto con ID "${productId}" no encontrado.`,
      );
    }
    if (!product.isActive) {
      this.logger.warn(
        `Intento de añadir producto inactivo ID: ${productId} al carrito ID: ${cart.id}`,
      );
      throw new BadRequestException(
        `El producto "${product.name}" no está disponible actualmente.`,
      );
    }

    const existingItem = await this.prisma.cartItem.findFirst({
      where: {
        cartId: cart.id,
        productId: productId,
      },
    });

    try {
      if (existingItem) {
        const newQuantity = existingItem.quantity + quantity;
        if (product.stock < newQuantity) {
          this.logger.warn(
            `Stock insuficiente al actualizar cantidad para producto ID: ${productId}. Solicitado total: ${newQuantity}, Disponible: ${product.stock}`,
          );
          throw new BadRequestException(
            `Stock insuficiente para "${product.name}" al añadir ${quantity} más. Disponible: ${product.stock}.`,
          );
        }
        this.logger.debug(
          `Actualizando cantidad del ítem ID: ${existingItem.id} a ${newQuantity}`,
        );
        await this.prisma.cartItem.update({
          where: { id: existingItem.id },
          data: { quantity: newQuantity },
        });
      } else {
         // Verificar stock antes de crear el nuevo ítem
         if (product.stock < quantity) {
            this.logger.warn(`Stock insuficiente para producto ID: ${productId}. Solicitado: ${quantity}, Disponible: ${product.stock}`);
            throw new BadRequestException(`Stock insuficiente para "${product.name}". Disponible: ${product.stock}.`);
        }
        this.logger.debug(
          `Creando nuevo ítem en carrito ID: ${cart.id} para producto ID: ${productId}`,
        );
        await this.prisma.cartItem.create({
          data: {
            cartId: cart.id,
            productId: productId,
            quantity: quantity,
          },
        });
      }
    } catch (error) {
      this.logger.error(
        `Error al añadir/actualizar ítem (Producto ID: ${productId}) en carrito ID ${cart.id}: ${error.message}`,
        error.stack,
      );
      throw new InternalServerErrorException(
        'No se pudo añadir el producto al carrito.',
      );
    }

    // Devolver el carrito CON los totales actualizados
    return this.getUserCart(userId);
  }

  /**
   * Actualiza la cantidad de un ítem específico en el carrito.
   */
  async updateItem(
    userId: string,
    itemId: string,
    updateCartItemDto: UpdateCartItemDto,
  ): Promise<CartWithDetails> {
    const { quantity } = updateCartItemDto;
    this.logger.debug(
      `Usuario ID: ${userId} actualizando ítem de carrito ID: ${itemId} a cantidad: ${quantity}`,
    );

    const item = await this.prisma.cartItem.findFirst({
      where: {
        id: itemId,
        cart: { userId: userId }, // Asegura que el ítem pertenezca al usuario
      },
      include: {
        product: { select: { id: true, name: true, stock: true, isActive: true } },
      },
    });

    if (!item) {
      this.logger.warn(
        `Intento de actualizar ítem de carrito no existente o no perteneciente al usuario: Ítem ID ${itemId}, Usuario ID ${userId}`,
      );
      throw new NotFoundExceptionCustom(
        `Ítem de carrito con ID "${itemId}" no encontrado.`,
      );
    }

    if (!item.product.isActive) {
      this.logger.warn(
        `Intento de actualizar ítem de producto inactivo ID: ${item.productId}`,
      );
      throw new BadRequestException(
        `El producto "${item.product.name}" ya no está disponible.`,
      );
    }
    if (item.product.stock < quantity) {
      this.logger.warn(
        `Stock insuficiente al actualizar ítem ID: ${itemId}. Solicitado: ${quantity}, Disponible: ${item.product.stock}`,
      );
      throw new BadRequestException(
        `Stock insuficiente para "${item.product.name}". Disponible: ${item.product.stock}.`,
      );
    }

    try {
      await this.prisma.cartItem.update({
        where: { id: itemId },
        data: { quantity: quantity },
      });
      this.logger.log(
        `Cantidad del ítem de carrito ID ${itemId} actualizada a ${quantity}`,
      );
    } catch (error) {
      this.logger.error(
        `Error al actualizar ítem de carrito ID ${itemId}: ${error.message}`,
        error.stack,
      );
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2025'
      ) {
        throw new NotFoundExceptionCustom(
          `Ítem de carrito con ID "${itemId}" no encontrado durante la actualización.`,
        );
      }
      throw new InternalServerErrorException(
        'No se pudo actualizar el ítem del carrito.',
      );
    }

    // Devolver el carrito CON los totales actualizados
    return this.getUserCart(userId);
  }

  /**
   * Elimina un ítem específico del carrito del usuario.
   */
  async removeItem(
    userId: string,
    itemId: string,
  ): Promise<CartWithDetails> {
    this.logger.debug(
      `Usuario ID: ${userId} eliminando ítem de carrito ID: ${itemId}`,
    );

    // Verificar si el ítem existe Y pertenece al carrito del usuario
    const item = await this.prisma.cartItem.findFirst({
      where: {
        id: itemId,
        cart: { userId: userId },
      },
      select: { id: true },
    });

    if (!item) {
      this.logger.warn(
        `Intento de eliminar ítem de carrito no existente o no perteneciente al usuario: Ítem ID ${itemId}, Usuario ID ${userId}`,
      );
      throw new NotFoundExceptionCustom(
        `Ítem de carrito con ID "${itemId}" no encontrado.`,
      );
    }

    try {
      await this.prisma.cartItem.delete({
        where: { id: itemId },
      });
      this.logger.log(`Ítem de carrito ID ${itemId} eliminado exitosamente.`);
    } catch (error) {
      this.logger.error(
        `Error al eliminar ítem de carrito ID ${itemId}: ${error.message}`,
        error.stack,
      );
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2025'
      ) {
        throw new NotFoundExceptionCustom(
          `Ítem de carrito con ID "${itemId}" no encontrado durante la eliminación.`,
        );
      }
      throw new InternalServerErrorException(
        'No se pudo eliminar el ítem del carrito.',
      );
    }

    // Devolver el carrito CON los totales actualizados
    return this.getUserCart(userId);
  }

  /**
   * Elimina todos los ítems del carrito del usuario.
   */
  async clearCart(userId: string): Promise<CartWithDetails> {
    this.logger.debug(`Limpiando carrito para usuario ID: ${userId}`);
    const cart = await this.findOrCreateCartByUserId(userId);

    try {
      const { count } = await this.prisma.cartItem.deleteMany({
        where: { cartId: cart.id },
      });
      this.logger.log(`Se eliminaron ${count} ítems del carrito ID: ${cart.id}`);
    } catch (error) {
      this.logger.error(
        `Error al limpiar el carrito ID ${cart.id}: ${error.message}`,
        error.stack,
      );
      throw new InternalServerErrorException('No se pudo limpiar el carrito.');
    }

    // Devolver el carrito (vacío) CON los totales (que serán 0)
    return this.getUserCart(userId);
  }
}