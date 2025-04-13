import { IsBoolean, IsEnum, IsNotEmpty, IsOptional, IsString, Length, Matches, MinLength } from 'class-validator';
import { AddressType } from '@prisma/client';

export class CreateAddressDto {
  @IsString() @IsNotEmpty() @MinLength(3) street: string;
  @IsString() @IsNotEmpty() city: string;
  @IsString() @IsNotEmpty() state: string;
  @IsString() @IsNotEmpty() postalCode: string;
  @IsString() @IsNotEmpty() country: string;
  @IsEnum(AddressType) @IsOptional() type?: AddressType = AddressType.SHIPPING;
  @IsString() @IsOptional() firstName?: string;
  @IsString() @IsOptional() lastName?: string;
  @IsString() @IsOptional() phoneNumber?: string;

  @IsBoolean()
  @IsOptional()
  isDefaultShipping?: boolean = false; // Campo específico

  @IsBoolean()
  @IsOptional()
  isDefaultBilling?: boolean = false; // Campo específico
}