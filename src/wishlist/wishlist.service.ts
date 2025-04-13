// src/wishlist/wishlist.service.ts
import { Injectable, Logger, NotFoundException, BadRequestException, InternalServerErrorException } from '@nestjs/common';
import { PrismaService } from 'prisma.service'; // Ajusta ruta
import { Wishlist, WishlistItem, Product, Prisma } from '@prisma/client';
import { WishlistWithDetails } from './interfaces/wishlist-with-details.interface'; // Asegúrate que este archivo exista
import { NotFoundExceptionCustom } from '../common/exceptions/exceptions'; // Ajusta ruta

@Injectable()
export class WishlistService {
    private readonly logger = new Logger(WishlistService.name);

    constructor(private prisma: PrismaService) {}

    /**
     * Encuentra la wishlist de un usuario o crea una nueva si no existe.
     * @param userId - El ID del usuario.
     * @returns La Wishlist del usuario.
     */
    private async findOrCreateWishlist(userId: string): Promise<Wishlist> {
        this.logger.debug(`Buscando o creando wishlist para usuario ID: ${userId}`);
        let wishlist = await this.prisma.wishlist.findUnique({
            where: { userId },
        });

        if (!wishlist) {
            this.logger.log(`No se encontró wishlist para usuario ID: ${userId}. Creando una nueva.`);
            try {
                wishlist = await this.prisma.wishlist.create({
                    data: { userId },
                });
                this.logger.log(`Wishlist creada con ID: ${wishlist.id} para usuario ID: ${userId}`);
            } catch (error) {
                this.logger.error(`Error creando wishlist para usuario ID ${userId}: ${error.message}`, error.stack);
                if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2003') {
                    throw new BadRequestException('Usuario inválido para crear wishlist.');
                }
                throw new InternalServerErrorException('No se pudo crear la wishlist.');
            }
        } else {
             this.logger.debug(`Wishlist encontrada con ID: ${wishlist.id} para usuario ID: ${userId}`);
        }
        return wishlist;
    }

    /**
     * Obtiene la lista de deseos completa de un usuario, incluyendo detalles de productos.
     * @param userId - El ID del usuario.
     * @returns La Wishlist con detalles.
     */
    async getWishlist(userId: string): Promise<WishlistWithDetails> {
        this.logger.debug(`Obteniendo wishlist para usuario ID: ${userId}`);
        const wishlist = await this.findOrCreateWishlist(userId); // Asegura que exista

        try {
            const wishlistWithDetails = await this.prisma.wishlist.findUniqueOrThrow({
                where: { id: wishlist.id },
                include: {
                    products: { // Nombre de la relación en el modelo Wishlist
                        orderBy: { createdAt: 'desc' }, // Más recientes primero
                        include: {
                            product: { // Incluir detalles del producto
                                select: { // Seleccionar campos necesarios
                                    id: true,
                                    name: true,
                                    slug: true,
                                    price: true,
                                    images: true,
                                    isActive: true, // Para saber si aún está disponible
                                    stock: true,    // Para saber si hay stock
                                }
                            }
                        }
                    }
                }
            });
            this.logger.log(`Wishlist obtenida para usuario ID: ${userId} con ${wishlistWithDetails.products.length} productos.`);
            return wishlistWithDetails as WishlistWithDetails; // Ajuste de tipo
        } catch (error) {
             this.logger.error(`Error obteniendo detalles de wishlist ID ${wishlist.id}: ${error.message}`, error.stack);
             if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025') {
                this.logger.error(`Wishlist con ID ${wishlist.id} no encontrada inesperadamente.`);
                 throw new InternalServerErrorException('Error interno al buscar la wishlist.');
             }
            throw new InternalServerErrorException('No se pudieron obtener los detalles de la wishlist.');
        }
    }

    /**
     * Añade un producto a la lista de deseos del usuario.
     * @param userId - ID del usuario.
     * @param productId - ID del producto a añadir.
     * @returns La wishlist actualizada.
     * @throws NotFoundException si el producto no existe.
     * @throws BadRequestException si el producto ya está en la wishlist.
     */
    async addItem(userId: string, productId: string): Promise<WishlistWithDetails> {
        this.logger.debug(`Usuario ID: ${userId} añadiendo producto ID: ${productId} a wishlist`);
        const wishlist = await this.findOrCreateWishlist(userId);

        // 1. Verificar que el producto exista (podría ser opcional si confías en FK)
        const product = await this.prisma.product.findUnique({ where: { id: productId }, select: { id: true }});
        if (!product) {
             this.logger.warn(`Intento de añadir producto no existente ID: ${productId} a wishlist`);
            throw new NotFoundExceptionCustom(`Producto con ID "${productId}" no encontrado.`);
        }

        // 2. Intentar crear el WishlistItem (Prisma manejará la constraint unique)
        try {
            await this.prisma.wishlistItem.create({
                data: {
                    wishlistId: wishlist.id,
                    productId: productId,
                }
            });
            this.logger.log(`Producto ID ${productId} añadido a wishlist ID ${wishlist.id}`);
        } catch (error) {
             if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
                 // Código P2002 indica violación de constraint único
                 this.logger.warn(`Producto ID ${productId} ya existe en wishlist ID ${wishlist.id}`);
                 throw new BadRequestException('Este producto ya está en tu lista de deseos.');
             }
             this.logger.error(`Error añadiendo producto ${productId} a wishlist ${wishlist.id}: ${error.message}`, error.stack);
             throw new InternalServerErrorException('No se pudo añadir el producto a la lista de deseos.');
        }

        // 3. Devolver la wishlist actualizada
        return this.getWishlist(userId);
    }

    /**
     * Elimina un producto de la lista de deseos del usuario.
     * @param userId - ID del usuario.
     * @param productId - ID del producto a eliminar.
     * @returns La wishlist actualizada.
     * @throws NotFoundException si el ítem no está en la wishlist.
     */
    async removeItem(userId: string, productId: string): Promise<WishlistWithDetails> {
        this.logger.debug(`Usuario ID: ${userId} eliminando producto ID: ${productId} de wishlist`);
        const wishlist = await this.findOrCreateWishlist(userId); // Necesitamos el wishlistId

        try {
            // Intentar eliminar usando la clave única compuesta
            await this.prisma.wishlistItem.delete({
                where: {
                    wishlistId_productId: { // Usa el nombre del constraint @@unique
                        wishlistId: wishlist.id,
                        productId: productId,
                    }
                }
            });
            this.logger.log(`Producto ID ${productId} eliminado de wishlist ID ${wishlist.id}`);
        } catch (error) {
             if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025') {
                 // P2025: Registro a eliminar no encontrado
                  this.logger.warn(`Intento de eliminar producto ID ${productId} que no está en wishlist ID ${wishlist.id}`);
                 throw new NotFoundException(`Este producto no se encuentra en tu lista de deseos.`);
             }
            this.logger.error(`Error eliminando producto ${productId} de wishlist ${wishlist.id}: ${error.message}`, error.stack);
            throw new InternalServerErrorException('No se pudo eliminar el producto de la lista de deseos.');
        }
         // Devolver la wishlist actualizada
        return this.getWishlist(userId);
    }
}