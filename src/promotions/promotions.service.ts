// src/promotions/promotions.service.ts
import { Injectable, Logger, NotFoundException, BadRequestException, InternalServerErrorException } from '@nestjs/common';
import { CreatePromotionDto } from './dto/create-promotion.dto';
import { UpdatePromotionDto } from './dto/update-promotion.dto';
import { FindPromotionsDto } from './dto/find-promotions.dto';
import { PrismaService } from 'prisma.service'; // Ajusta ruta
import { Promotion, Prisma, DiscountType } from '@prisma/client';
import { NotFoundExceptionCustom } from 'src/common/exceptions/exceptions'; // Ajusta ruta

// Interfaz para el contexto de validación/aplicación (ej: datos del carrito)
// Esto podría definirse de forma más robusta o importarse si existe en otro módulo
interface ValidationContext {
    userId?: string;
    subtotal: number;
    items: { productId: string; categoryIds: string[]; quantity: number }[]; // Necesitamos IDs de categoría de los productos
}

// Interfaz para el resultado del descuento calculado
interface DiscountResult {
    discountAmount: number;
    appliedPromotionId: string;
    description?: string | null;
}


@Injectable()
export class PromotionsService {
    private readonly logger = new Logger(PromotionsService.name);

    constructor(private prisma: PrismaService) { }

    /**
     * Crea una nueva promoción. (Admin)
     */
    async create(createPromotionDto: CreatePromotionDto): Promise<Promotion> {
        this.logger.debug(`Creando promoción: ${JSON.stringify(createPromotionDto)}`);
        const { code, startDate, endDate, categoryId, productId, userId, ...restData } = createPromotionDto;
        const upperCaseCode = code.toUpperCase().trim(); // Normalizar código

        // 1. Validar unicidad del código
        const existingCode = await this.prisma.promotion.findUnique({ where: { code: upperCaseCode } });
        if (existingCode) {
            throw new BadRequestException(`El código de promoción "${upperCaseCode}" ya existe.`);
        }

        // 2. Convertir fechas y validar rango
        const start = new Date(startDate);
        const end = new Date(endDate);
        if (isNaN(start.getTime()) || isNaN(end.getTime()) || end <= start) {
            throw new BadRequestException('Fechas de inicio/fin inválidas o fecha de fin anterior a la de inicio.');
        }

        // 3. Validar IDs si appliesTo es específico (requiere consultar otras tablas)
        // Esta validación se omite aquí por simplicidad, pero DEBERÍA hacerse en un entorno real
        // para asegurar que categoryId, productId o userId realmente existan.
        // Ejemplo: if (categoryId) { await this.prisma.category.findUniqueOrThrow(...) }

        try {
            const promotion = await this.prisma.promotion.create({
                data: {
                    ...restData,
                    code: upperCaseCode,
                    startDate: start,
                    endDate: end,
                    // Asignar IDs solo si appliesTo coincide
                    categoryId: restData.appliesTo === 'category' ? categoryId : null,
                    productId: restData.appliesTo === 'product' ? productId : null,
                    userId: restData.appliesTo === 'user' ? userId : null,
                    usedCount: 0, // Inicializar contador
                }
            });
            this.logger.log(`Promoción "${promotion.code}" creada con ID: ${promotion.id}`);
            return promotion;
        } catch (error) {
            this.logger.error(`Error creando promoción: ${error.message}`, error.stack);
            // Manejar otros errores de Prisma si es necesario
            throw new InternalServerErrorException('No se pudo crear la promoción.');
        }
    }

    /**
     * Obtiene todas las promociones con paginación y filtros (Admin).
     */
    async findAll(findPromotionsDto: FindPromotionsDto): Promise<{ data: Promotion[], total: number }> {
        const { page = 1, per_page = 10, code, isActive, type } = findPromotionsDto;
        const skip = (page - 1) * per_page;
        const take = per_page;

        const where: Prisma.PromotionWhereInput = {};
        if (code) where.code = { contains: code, mode: 'insensitive' };
        if (isActive !== undefined) where.isActive = isActive;
        if (type) where.type = type;

        this.logger.debug(`ADMIN - Buscando promociones con filtros: ${JSON.stringify(where)}`);

        try {
            const [promotions, total] = await this.prisma.$transaction([
                this.prisma.promotion.findMany({
                    where,
                    skip,
                    take,
                    orderBy: { createdAt: 'desc' }
                }),
                this.prisma.promotion.count({ where })
            ]);
            this.logger.log(`ADMIN - Encontradas ${promotions.length} promociones (Total: ${total})`);
            return { data: promotions, total };
        } catch (error) {
            this.logger.error(`ADMIN - Error buscando promociones: ${error.message}`, error.stack);
            throw new InternalServerErrorException('No se pudieron obtener las promociones.');
        }
    }

    /**
     * Obtiene una promoción por su ID (Admin).
     */
    async findOne(id: string): Promise<Promotion> {
        this.logger.debug(`ADMIN - Buscando promoción ID: ${id}`);
        try {
            const promotion = await this.prisma.promotion.findUniqueOrThrow({
                where: { id }
            });
            this.logger.log(`ADMIN - Promoción encontrada: ${promotion.code}`);
            return promotion;
        } catch (error) {
            this.logger.error(`ADMIN - Error buscando promoción ID ${id}: ${error.message}`, error.stack);
            if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025') {
                throw new NotFoundExceptionCustom(`Promoción con ID "${id}" no encontrada.`);
            }
            throw new InternalServerErrorException('No se pudo obtener la promoción.');
        }
    }

     /**
     * Obtiene una promoción activa por su código (para validación pública).
     */
     async findActiveByCode(code: string): Promise<Promotion | null> {
        this.logger.debug(`Buscando promoción activa por código: ${code}`);
        const upperCaseCode = code.toUpperCase().trim();
        const now = new Date();
        try {
            return await this.prisma.promotion.findUnique({
                where: {
                    code: upperCaseCode,
                    isActive: true,
                    startDate: { lte: now }, // Menor o igual que ahora
                    endDate: { gte: now },   // Mayor o igual que ahora
                }
            });
        } catch (error) {
             this.logger.error(`Error buscando promoción activa por código ${upperCaseCode}: ${error.message}`, error.stack);
            // No lanzar InternalServerError aquí, simplemente no se encontró o hubo error DB
            return null;
        }
    }


    /**
     * Actualiza una promoción (Admin).
     */
    async update(id: string, updatePromotionDto: UpdatePromotionDto): Promise<Promotion> {
        this.logger.debug(`ADMIN - Actualizando promoción ID ${id}: ${JSON.stringify(updatePromotionDto)}`);
        const { code, startDate, endDate, categoryId, productId, userId, ...restData } = updatePromotionDto;

        // 1. Verificar si la promoción existe
        await this.findOne(id); // Lanza NotFound si no existe

        let upperCaseCode = code?.toUpperCase().trim();
        let start: Date | undefined = undefined;
        let end: Date | undefined = undefined;

        // 2. Validar unicidad del código si se cambia
        if (upperCaseCode) {
            const existingCode = await this.prisma.promotion.findFirst({ where: { code: upperCaseCode, NOT: { id: id } } });
            if (existingCode) {
                throw new BadRequestException(`El código de promoción "${upperCaseCode}" ya existe.`);
            }
        } else {
            upperCaseCode = undefined; // No actualizar el código si no se proporciona
        }

        // 3. Convertir fechas si se proporcionan y validar rango
        if (startDate) start = new Date(startDate);
        if (endDate) end = new Date(endDate);
        if (start && end && end <= start) {
            throw new BadRequestException('La fecha de fin debe ser posterior a la fecha de inicio.');
        }
        // Si solo se actualiza una fecha, se podría necesitar validar contra la fecha existente en la BD

        // 4. Validar IDs condicionales (omitido por simplicidad, como en create)

        try {
            const promotion = await this.prisma.promotion.update({
                where: { id },
                data: {
                    ...restData,
                    code: upperCaseCode,
                    startDate: start,
                    endDate: end,
                    // Solo actualiza IDs si appliesTo coincide
                    categoryId: restData.appliesTo === 'category' ? categoryId : (restData.appliesTo ? null : undefined),
                    productId: restData.appliesTo === 'product' ? productId : (restData.appliesTo ? null : undefined),
                    userId: restData.appliesTo === 'user' ? userId : (restData.appliesTo ? null : undefined),
                }
            });
            this.logger.log(`Promoción ID ${id} actualizada exitosamente.`);
            return promotion;
        } catch (error) {
            this.logger.error(`ADMIN - Error actualizando promoción ID ${id}: ${error.message}`, error.stack);
             if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025') {
                throw new NotFoundExceptionCustom(`Promoción con ID "${id}" no encontrada durante la actualización.`);
             }
              if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
                 throw new BadRequestException('Conflicto al actualizar promoción (código duplicado).');
             }
            throw new InternalServerErrorException('No se pudo actualizar la promoción.');
        }
    }

    /**
     * Desactiva (soft delete) una promoción (Admin).
     */
    async deactivate(id: string): Promise<Promotion> {
        this.logger.log(`ADMIN - Desactivando promoción ID: ${id}`);
        await this.findOne(id); // Verifica que existe

        try {
            const promotion = await this.prisma.promotion.update({
                where: { id },
                data: { isActive: false },
            });
            this.logger.log(`Promoción ID ${id} desactivada exitosamente.`);
            return promotion;
        } catch (error) {
             this.logger.error(`ADMIN - Error desactivando promoción ID ${id}: ${error.message}`, error.stack);
             if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025') {
                throw new NotFoundExceptionCustom(`Promoción con ID "${id}" no encontrada.`);
             }
            throw new InternalServerErrorException('No se pudo desactivar la promoción.');
        }
    }

     /**
     * Valida un código de promoción contra un contexto (carrito/pedido).
     * Este método NO aplica el descuento, solo verifica si es válido.
     * Podría ser llamado por CartService u OrdersService.
     * @param code - Código de promoción a validar.
     * @param context - Información del carrito/pedido para validación (items, subtotal, userId).
     * @returns La promoción válida.
     * @throws BadRequestException si el código no es válido por alguna razón.
     */
     async validatePromotion(code: string, context: ValidationContext): Promise<Promotion> {
        this.logger.debug(`Validando código "${code}" con contexto: ${JSON.stringify(context)}`);
        const promotion = await this.findActiveByCode(code);

        if (!promotion) {
            throw new BadRequestException('El código de promoción no es válido o ha expirado.');
        }

        // Validar límite de uso
        if (promotion.usageLimit !== null && promotion.usedCount >= promotion.usageLimit) {
            throw new BadRequestException('Este código de promoción ha alcanzado su límite de usos.');
        }

        // Validar compra mínima
        if (promotion.minPurchase !== null && new Prisma.Decimal(context.subtotal).lessThan(promotion.minPurchase)) {
             throw new BadRequestException(`Se requiere una compra mínima de ${promotion.minPurchase} para usar este código.`);
        }

        // Validar aplicabilidad
        switch (promotion.appliesTo) {
            case 'category':
                const hasApplicableCategory = context.items.some(item =>
                    item.categoryIds.includes(promotion.categoryId!) // Asegurarse que categoryIds esté en el item del contexto
                );
                if (!hasApplicableCategory) throw new BadRequestException('Este código no es válido para los productos en tu carrito.');
                break;
            case 'product':
                 const hasApplicableProduct = context.items.some(item => item.productId === promotion.productId);
                 if (!hasApplicableProduct) throw new BadRequestException('Este código no es válido para los productos en tu carrito.');
                break;
            case 'user':
                 if (!context.userId || promotion.userId !== context.userId) {
                    throw new BadRequestException('Este código de promoción no es válido para tu cuenta.');
                 }
                break;
            case 'all': // No necesita validación extra
            default:
                break;
        }

        this.logger.log(`Código "${code}" validado exitosamente para el contexto.`);
        return promotion; // Devuelve la promoción si es válida
    }

     /**
     * Calcula el descuento basado en una promoción validada y el contexto.
     * @param promotion - La promoción validada.
     * @param context - El contexto del carrito/pedido.
     * @returns El monto del descuento calculado.
     */
     calculateDiscount(promotion: Promotion, context: ValidationContext): number {
        let discountAmount = 0;
        const subtotal = new Prisma.Decimal(context.subtotal);

        switch (promotion.type) {
            case DiscountType.PERCENTAGE:
                const calculatedDiscount = subtotal.mul(promotion.discount).div(100);
                 // Aplicar descuento máximo si existe
                discountAmount = promotion.maxDiscount && calculatedDiscount.greaterThan(promotion.maxDiscount)
                    ? promotion.maxDiscount.toNumber()
                    : calculatedDiscount.toNumber();
                break;
            case DiscountType.FIXED_AMOUNT:
                // Asegurarse de no descontar más que el subtotal
                discountAmount = Prisma.Decimal.min(subtotal, promotion.discount).toNumber();
                break;
            case DiscountType.FREE_SHIPPING:
                // La lógica de envío gratis se aplicaría en otro lugar (ej: al calcular totales de orden)
                // Aquí podríamos devolver un tipo especial o 0 y una bandera. Por ahora, 0.
                discountAmount = 0; // O devolver un objeto { type: 'FREE_SHIPPING' }
                this.logger.log(`Promoción "${promotion.code}" es de envío gratis.`);
                break;
        }

        discountAmount = Math.round(discountAmount * 100) / 100; // Redondear a 2 decimales
         this.logger.log(`Descuento calculado para promoción "${promotion.code}": ${discountAmount}`);
        return discountAmount;
    }

     /**
     * Incrementa el contador de uso de una promoción.
     * Debe llamarse DENTRO de la transacción donde se confirma el pedido.
     * @param promotionId - ID de la promoción a incrementar.
     * @param tx - Cliente Prisma transaccional.
     */
     async incrementUsage(promotionId: string, tx: Prisma.TransactionClient): Promise<void> {
        this.logger.debug(`[TX] Incrementando contador de uso para promoción ID: ${promotionId}`);
        try {
            await tx.promotion.update({
                where: { id: promotionId },
                data: { usedCount: { increment: 1 } }
            });
             this.logger.log(`[TX] Contador de uso incrementado para promoción ID: ${promotionId}`);
        } catch (error) {
             this.logger.error(`[TX] Error incrementando contador para promoción ID ${promotionId}: ${error.message}`, error.stack);
             // Es importante que si esto falla, la transacción principal falle también
             throw new InternalServerErrorException('No se pudo actualizar el uso de la promoción.');
        }
     }
}