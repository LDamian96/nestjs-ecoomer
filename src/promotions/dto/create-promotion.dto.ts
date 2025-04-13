


// src/promotions/dto/create-promotion.dto.ts
import {
    IsString, IsNotEmpty, IsOptional, IsNumber, IsPositive,
    IsEnum, IsDateString, IsBoolean, Min, ValidateIf, IsUUID, IsInt,
    IsIn,
    Length
} from 'class-validator';
import { DiscountType } from '@prisma/client'; // Importa el Enum desde Prisma
import { Type } from 'class-transformer'; // Para transformar números

export class CreatePromotionDto {
    /**
     * Código único para la promoción/cupón.
     * @example "VERANO25"
     */
    @IsString()
    @IsNotEmpty()
    @Length(4, 20) // Ejemplo: Longitud entre 4 y 20 caracteres
    code: string;

    /**
     * Descripción opcional de la promoción.
     * @example "25% de descuento en toda la tienda por verano"
     */
    @IsOptional()
    @IsString()
    description?: string;

    /**
     * Valor del descuento. Depende del 'type'.
     * Para PERCENTAGE: 25 (representa 25%).
     * Para FIXED_AMOUNT: 10.50 (representa 10.50 unidades monetarias).
     * Para FREE_SHIPPING: Usualmente 0 o 1 (el servicio lo interpretará).
     */
    @IsNumber({ maxDecimalPlaces: 2 })
    @IsPositive()
    @IsNotEmpty()
    @Type(() => Number)
    discount: number;

    /**
     * Tipo de descuento.
     */
    @IsEnum(DiscountType)
    @IsNotEmpty()
    type: DiscountType;

    /**
     * Fecha de inicio de validez de la promoción (formato ISO 8601).
     * @example "2025-06-01T00:00:00.000Z"
     */
    @IsDateString()
    @IsNotEmpty()
    startDate: string; // Se recibe como string, el servicio puede convertirlo a Date

    /**
     * Fecha de fin de validez de la promoción (formato ISO 8601).
     * @example "2025-08-31T23:59:59.000Z"
     */
    @IsDateString()
    @IsNotEmpty()
    // TODO: Añadir validación personalizada para asegurar endDate > startDate
    endDate: string;

    /**
     * Indica si la promoción está activa (opcional, por defecto true).
     */
    @IsBoolean()
    @IsOptional()
    isActive?: boolean = true;

    /**
     * Monto mínimo de compra para aplicar la promoción (opcional).
     */
    @IsNumber({ maxDecimalPlaces: 2 })
    @Min(0)
    @IsOptional()
    @Type(() => Number)
    minPurchase?: number;

    /**
     * Descuento máximo aplicable (especialmente útil para porcentajes, opcional).
     */
    @IsNumber({ maxDecimalPlaces: 2 })
    @IsPositive()
    @IsOptional()
    @Type(() => Number)
    maxDiscount?: number;

    /**
     * A qué aplica la promoción: 'all', 'category', 'product', 'user' (opcional, default 'all').
     */
    @IsString()
    @IsOptional()
    @IsIn(['all', 'category', 'product', 'user'])
    appliesTo?: string = 'all';

    /**
     * ID de la categoría (UUID), requerido si appliesTo es 'category'.
     */
    @ValidateIf(o => o.appliesTo === 'category') // Validar solo si appliesTo es 'category'
    @IsUUID('4')
    @IsNotEmpty({ message: 'categoryId es obligatorio si appliesTo es "category"' })
    categoryId?: string;

    /**
     * ID del producto (UUID), requerido si appliesTo es 'product'.
     */
    @ValidateIf(o => o.appliesTo === 'product')
    @IsUUID('4')
    @IsNotEmpty({ message: 'productId es obligatorio si appliesTo es "product"' })
    productId?: string;

    /**
     * ID del usuario (UUID), requerido si appliesTo es 'user'.
     */
    @ValidateIf(o => o.appliesTo === 'user')
    @IsUUID('4')
    @IsNotEmpty({ message: 'userId es obligatorio si appliesTo es "user"' })
    userId?: string;

    /**
     * Límite total de usos para esta promoción (opcional).
     */
    @IsInt()
    @Min(1)
    @IsOptional()
    @Type(() => Number)
    usageLimit?: number;

    // usedCount se inicializa en 0 en el servicio
}