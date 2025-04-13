// src/promotions/dto/update-promotion.dto.ts
import { PartialType } from '@nestjs/mapped-types';
import { CreatePromotionDto } from './create-promotion.dto';
import { ValidateIf, IsUUID, IsNotEmpty, IsOptional } from 'class-validator'; // Importa validadores necesarios

export class UpdatePromotionDto extends PartialType(CreatePromotionDto) {
  // Validaciones condicionales deben re-declararse si son importantes en la actualización
  @ValidateIf(o => o.appliesTo === 'category')
  @IsUUID('4')
  @IsNotEmpty({ message: 'categoryId es obligatorio si appliesTo es "category"' })
  @IsOptional() // Hacer opcional para PartialType
  categoryId?: string;

  @ValidateIf(o => o.appliesTo === 'product')
  @IsUUID('4')
  @IsNotEmpty({ message: 'productId es obligatorio si appliesTo es "product"' })
  @IsOptional()
  productId?: string;

  @ValidateIf(o => o.appliesTo === 'user')
  @IsUUID('4')
  @IsNotEmpty({ message: 'userId es obligatorio si appliesTo es "user"' })
  @IsOptional()
  userId?: string;
}