import { Controller, Get, Post, Body, Patch, Param, Delete } from '@nestjs/common';
import { DropshippingService } from './dropshipping.service';
import { CreateDropshippingDto } from './dto/create-dropshipping.dto';
import { UpdateDropshippingDto } from './dto/update-dropshipping.dto';

@Controller('dropshipping')
export class DropshippingController {
  constructor(private readonly dropshippingService: DropshippingService) {}

  @Post()
  create(@Body() createDropshippingDto: CreateDropshippingDto) {
    return this.dropshippingService.create(createDropshippingDto);
  }

  @Get()
  findAll() {
    return this.dropshippingService.findAll();
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.dropshippingService.findOne(+id);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() updateDropshippingDto: UpdateDropshippingDto) {
    return this.dropshippingService.update(+id, updateDropshippingDto);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.dropshippingService.remove(+id);
  }
}
