import { PartialType } from '@nestjs/mapped-types';
import { CreateAddressDto } from './create-address.dto';
import { IsBoolean, IsOptional, IsString } from 'class-validator'; // Añade IsString si no estaba

export class UpdateAddressDto extends PartialType(CreateAddressDto) {
  // Hereda la mayoría como opcional

  // Redefinir para asegurar que IsOptional se aplique correctamente con PartialType
  @IsString() @IsOptional() street?: string;
  @IsString() @IsOptional() city?: string;
  @IsString() @IsOptional() state?: string;
  @IsString() @IsOptional() postalCode?: string;
  @IsString() @IsOptional() country?: string;
  // @IsEnum(AddressType) @IsOptional() type?: AddressType; // No necesitas redefinir Enums opcionales
  @IsString() @IsOptional() firstName?: string;
  @IsString() @IsOptional() lastName?: string;
  @IsString() @IsOptional() phoneNumber?: string;

  // Asegurar que los booleanos sean opcionales
  @IsBoolean()
  @IsOptional()
  isDefaultShipping?: boolean;

  @IsBoolean()
  @IsOptional()
  isDefaultBilling?: boolean;
}