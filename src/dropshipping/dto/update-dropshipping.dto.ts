import { PartialType } from '@nestjs/mapped-types';
import { CreateDropshippingDto } from './create-dropshipping.dto';

export class UpdateDropshippingDto extends PartialType(CreateDropshippingDto) {}
