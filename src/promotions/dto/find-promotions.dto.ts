// src/promotions/dto/find-promotions.dto.ts
import { IsOptional, IsString, IsBoolean, IsEnum, IsInt, Min, Max } from 'class-validator';
import { Type } from 'class-transformer'; // Type sigue siendo necesario para números
import { DiscountType } from '@prisma/client';
// Ya NO necesitas importar Transform aquí

export class FindPromotionsDto {
    @IsOptional()
    @Type(() => Number) // Necesario para conversión string -> number
    @IsInt() @Min(1)
    page?: number = 1;

    @IsOptional()
    @Type(() => Number) // Necesario para conversión string -> number
    @IsInt() @Min(1) @Max(100)
    per_page?: number = 10;

    @IsOptional()
    @IsString()
    code?: string;

    @IsOptional()
    // Sin @Transform - enableImplicitConversion en ValidationPipe lo maneja
    @IsBoolean({ message: 'isActive debe ser un valor booleano (true o false)'})
    isActive?: boolean;

    @IsOptional()
    @IsEnum(DiscountType)
    type?: DiscountType;
}