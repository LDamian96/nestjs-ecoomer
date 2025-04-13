// src/reviews/reviews.service.ts
import {
  Injectable, Logger, NotFoundException, BadRequestException,
  ForbiddenException, InternalServerErrorException
} from '@nestjs/common';
import { PrismaService } from 'prisma.service'; // Ajusta ruta
import { CreateReviewDto } from './dto/create-review.dto';
import { UpdateReviewDto } from './dto/update-review.dto';
import { FindReviewsDto } from './dto/find-reviews.dto';
import { Review, Prisma, User, Role, OrderStatus } from '@prisma/client';
import { NotFoundExceptionCustom } from 'src/common/exceptions/exceptions'; // Ajusta ruta

@Injectable()
export class ReviewsService {
  private readonly logger = new Logger(ReviewsService.name);

  constructor(private prisma: PrismaService) { }

  /**
   * Valida si un usuario ha comprado y recibido un producto específico.
   * @param userId ID del usuario.
   * @param productId ID del producto.
   * @returns boolean Indicando si la compra fue verificada.
   */
  private async verifyPurchase(userId: string, productId: string): Promise<boolean> {
      this.logger.debug(`Verificando compra del producto ID ${productId} por usuario ID ${userId}`);
      const orderItem = await this.prisma.orderItem.findFirst({
          where: {
              productId: productId,
              order: {
                  userId: userId,
                  // Considera qué estados de orden califican para dejar reseña
                  status: { in: [OrderStatus.DELIVERED, OrderStatus.SHIPPED, OrderStatus.COMPLETED] } // Ejemplo: Entregado, Enviado o Completado
              }
          },
          select: { id: true } // Solo necesitamos saber si existe
      });
      const purchased = !!orderItem; // Convierte a booleano
      this.logger.debug(`Usuario ${userId} ${purchased ? 'SÍ' : 'NO'} ha comprado producto ${productId}`);
      return purchased;
  }

  /**
   * Crea una nueva reseña para un producto.
   * @param userId ID del usuario que crea la reseña.
   * @param createReviewDto Datos de la reseña.
   * @returns La reseña creada.
   * @throws ForbiddenException si el usuario no ha comprado el producto.
   * @throws BadRequestException si el usuario ya ha reseñado este producto.
   * @throws NotFoundException si el producto no existe.
   */
  
  async create(userId: string, createReviewDto: CreateReviewDto): Promise<Review> {
    this.logger.log(`Usuario ID ${userId} creando reseña para producto ID: ${createReviewDto.productId}`);
    const { productId, rating, comment } = createReviewDto;

    // 1. Verificar si el usuario ya reseñó este producto (CORREGIDO: usa findFirst)
    const existingReview = await this.prisma.review.findFirst({
        where: {
             userId: userId,
             productId: productId
         },
    });
    if (existingReview) {
        this.logger.warn(`Usuario ${userId} ya ha reseñado el producto ${productId}`);
        throw new BadRequestException('Ya has enviado una reseña para este producto.');
    }

    // 2. Verificar si el producto existe y está activo
    const product = await this.prisma.product.findUnique({ where: { id: productId } });
    if (!product) {
         this.logger.warn(`Intento de reseñar producto no existente: ${productId}`);
        throw new NotFoundException(`Producto con ID "${productId}" no encontrado.`);
    }
    // Opcional: Verificar si está activo
    if (!product.isActive) {
         this.logger.warn(`Intento de reseñar producto inactivo ID: ${productId}`);
         throw new BadRequestException(`El producto "${product.name}" no está activo.`);
    }

    // 3. Verificar si el usuario compró y recibió/completó el pedido del producto
    const hasPurchased = await this.verifyPurchase(userId, productId);
    if (!hasPurchased) {
        this.logger.warn(`Usuario ${userId} intentó reseñar producto ${productId} sin haberlo comprado/recibido.`);
        throw new ForbiddenException('Solo puedes reseñar productos que has comprado y cuyo pedido está completado, enviado o entregado.');
    }

    try {
        // 4. Crear la reseña
        const review = await this.prisma.review.create({
            data: {
                rating,
                comment,
                productId,
                userId,
                approved: false, // Moderación por defecto (ajusta si necesitas)
            },
            include: { // Incluir datos útiles en la respuesta
                user: { select: { id: true, firstName: true, lastName: true }},
                product: { select: { id: true, name: true, slug: true }}
            }
        });
        this.logger.log(`Reseña creada con ID ${review.id} para producto ${productId} por usuario ${userId}`);
        // TODO: Considerar emitir evento 'review.created' para notificar al admin
        return review;
    } catch (error) {
         this.logger.error(`Error creando reseña para producto ${productId}: ${error.message}`, error.stack);
         // Manejar errores específicos de Prisma si es necesario
         if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
            // Esto no debería pasar si la verificación inicial funciona, pero por si acaso
            throw new BadRequestException('Ya has enviado una reseña para este producto (constraint error).');
         }
          if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2003') {
             throw new BadRequestException('ID de producto o usuario inválido.');
         }
        throw new InternalServerErrorException('No se pudo crear la reseña.');
    }
}


  /**
   * Obtiene las reseñas aprobadas para un producto específico, con paginación.
   * @param productId ID del producto.
   * @param findReviewsDto DTO con opciones de paginación y filtrado.
   * @returns Lista paginada de reseñas y total.
   */
  async findAllByProduct(productId: string, findReviewsDto: FindReviewsDto): Promise<{ data: Review[], total: number }> {
      const { page = 1, per_page = 10, rating, orderBy = 'createdAt', order = 'desc' } = findReviewsDto;
      const skip = (page - 1) * per_page;
      const take = per_page;

      this.logger.debug(`Buscando reseñas para producto ID ${productId} con filtros: ${JSON.stringify(findReviewsDto)}`);

      const where: Prisma.ReviewWhereInput = {
          productId: productId,
          approved: true, // Solo mostrar reseñas aprobadas públicamente
          ...(rating && { rating: rating }) // Añadir filtro por rating si se proporciona
      };

      const sortOrder: Prisma.SortOrder = order;
      const validOrderBy: Array<keyof Prisma.ReviewOrderByWithRelationInput> = ['createdAt', 'rating'];
      const sortBy = validOrderBy.includes(orderBy as any) ? orderBy : 'createdAt';

      try {
          const [reviews, total] = await this.prisma.$transaction([
              this.prisma.review.findMany({
                  where,
                  skip,
                  take,
                  orderBy: { [sortBy]: sortOrder },
                  include: { // Incluir nombre de usuario
                      user: { select: { firstName: true, lastName: true } }
                  }
              }),
              this.prisma.review.count({ where })
          ]);

          this.logger.log(`Encontradas ${reviews.length} reseñas aprobadas para producto ${productId} (Total: ${total})`);
          return { data: reviews, total };
      } catch(error) {
           this.logger.error(`Error buscando reseñas para producto ${productId}: ${error.message}`, error.stack);
          throw new InternalServerErrorException('No se pudieron obtener las reseñas.');
      }
  }

  // --- Métodos solo para Administradores ---

  /**
   * Obtiene todas las reseñas (aprobadas y no aprobadas) con paginación (Admin).
   * @param findReviewsDto DTO con opciones de paginación y filtrado.
   * @returns Lista paginada de reseñas y total.
   */
  async findAllAdmin(findReviewsDto: FindReviewsDto): Promise<{ data: Review[], total: number }> {
      const { page = 1, per_page = 20, rating, orderBy = 'createdAt', order = 'desc' } = findReviewsDto; // Más por página para admin
      const skip = (page - 1) * per_page;
      const take = per_page;

      this.logger.debug(`ADMIN - Buscando todas las reseñas con filtros: ${JSON.stringify(findReviewsDto)}`);

      const where: Prisma.ReviewWhereInput = {
          ...(rating && { rating: rating })
      };

      const sortOrder: Prisma.SortOrder = order;
      const validOrderBy: Array<keyof Prisma.ReviewOrderByWithRelationInput> = ['createdAt', 'rating', 'approved']; // Admin puede ordenar por 'approved'
      const sortBy = validOrderBy.includes(orderBy as any) ? orderBy : 'createdAt';

      try {
          const [reviews, total] = await this.prisma.$transaction([
              this.prisma.review.findMany({
                  where,
                  skip,
                  take,
                  orderBy: { [sortBy]: sortOrder },
                  include: { // Incluir más detalles para admin
                      user: { select: { id:true, email: true, firstName: true, lastName: true } },
                      product: { select: { id: true, name: true, slug: true }}
                  }
              }),
              this.prisma.review.count({ where })
          ]);

          this.logger.log(`ADMIN - Encontradas ${reviews.length} reseñas (Total: ${total})`);
          return { data: reviews, total };
      } catch(error) {
           this.logger.error(`ADMIN - Error buscando todas las reseñas: ${error.message}`, error.stack);
          throw new InternalServerErrorException('No se pudieron obtener las reseñas.');
      }
  }


  /**
   * Actualiza una reseña (ej: aprobarla, editar comentario) (Admin).
   * @param id ID de la reseña a actualizar.
   * @param updateReviewDto DTO con los datos a actualizar.
   * @returns La reseña actualizada.
   */
  async update(id: string, updateReviewDto: UpdateReviewDto): Promise<Review> {
      this.logger.log(`ADMIN - Actualizando reseña ID: ${id} con datos: ${JSON.stringify(updateReviewDto)}`);
      try {
          // Verifica si existe primero
           const review = await this.prisma.review.findUnique({where: {id}});
           if(!review){
              throw new NotFoundExceptionCustom(`Reseña con ID "${id}" no encontrada.`);
           }

          const updatedReview = await this.prisma.review.update({
              where: { id },
              data: updateReviewDto, // Actualiza solo los campos proporcionados
              include: { user: {select: {firstName:true, lastName:true}}, product: {select: {name: true}}}
          });
          this.logger.log(`Reseña ID ${id} actualizada exitosamente.`);
          // TODO: Emitir evento 'review.updated' o 'review.approved'
          return updatedReview;
      } catch (error) {
           this.logger.error(`ADMIN - Error actualizando reseña ID ${id}: ${error.message}`, error.stack);
            if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025') {
              throw new NotFoundExceptionCustom(`Reseña con ID "${id}" no encontrada durante la actualización.`);
           }
          throw new InternalServerErrorException('No se pudo actualizar la reseña.');
      }
  }

  /**
   * Elimina una reseña (Admin).
   * @param id ID de la reseña a eliminar.
   * @returns La reseña eliminada.
   */
  async remove(id: string): Promise<Review> {
      this.logger.log(`ADMIN - Eliminando reseña ID: ${id}`);
      try {
           // Verifica si existe primero
           const review = await this.prisma.review.findUnique({where: {id}});
           if(!review){
              throw new NotFoundExceptionCustom(`Reseña con ID "${id}" no encontrada.`);
           }

          const deletedReview = await this.prisma.review.delete({
              where: { id },
          });
          this.logger.log(`Reseña ID ${id} eliminada exitosamente.`);
           // TODO: Emitir evento 'review.deleted'
          return deletedReview;
      } catch (error) {
          this.logger.error(`ADMIN - Error eliminando reseña ID ${id}: ${error.message}`, error.stack);
          if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025') {
              throw new NotFoundExceptionCustom(`Reseña con ID "${id}" no encontrada durante la eliminación.`);
          }
          throw new InternalServerErrorException('No se pudo eliminar la reseña.');
      }
  }
}