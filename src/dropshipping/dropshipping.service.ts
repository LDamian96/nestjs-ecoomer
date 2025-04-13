import { Injectable } from '@nestjs/common';
import { CreateDropshippingDto } from './dto/create-dropshipping.dto';
import { UpdateDropshippingDto } from './dto/update-dropshipping.dto';

@Injectable()
export class DropshippingService {
  create(createDropshippingDto: CreateDropshippingDto) {
    return 'This action adds a new dropshipping';
  }

  findAll() {
    return `This action returns all dropshipping`;
  }

  findOne(id: number) {
    return `This action returns a #${id} dropshipping`;
  }

  update(id: number, updateDropshippingDto: UpdateDropshippingDto) {
    return `This action updates a #${id} dropshipping`;
  }

  remove(id: number) {
    return `This action removes a #${id} dropshipping`;
  }
}
