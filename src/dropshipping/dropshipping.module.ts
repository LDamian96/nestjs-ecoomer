import { Module } from '@nestjs/common';
import { DropshippingService } from './dropshipping.service';
import { DropshippingController } from './dropshipping.controller';

@Module({
  controllers: [DropshippingController],
  providers: [DropshippingService],
})
export class DropshippingModule {}
