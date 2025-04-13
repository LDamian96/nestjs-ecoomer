// src/modules/attributes/attributes.controller.ts
import { Controller, Get, Post, Body, Patch, Param, Delete, UseGuards, ParseUUIDPipe, HttpCode, HttpStatus } from '@nestjs/common';
import { AttributesService } from './attributes.service';
import { CreateAttributeDto } from './dto/create-attribute.dto';
import { UpdateAttributeDto } from './dto/update-attribute.dto';
import { Attribute, Role } from '@prisma/client'; // Asume que tienes el enum Role en Prisma
import { RolesGuard } from 'src/common/guards/roles.guard';
import { JwtAuthGuard } from 'src/common/guards/jwt-auth.guard';
import { Roles } from 'src/common/decorators/roles.decorator';

// Sin @ApiTags, @ApiBearerAuth, etc.
@UseGuards(JwtAuthGuard, RolesGuard) // Aplica guardias de JWT y Roles a todo el controlador
@Controller('attributes')
export class AttributesController {
  constructor(private readonly attributesService: AttributesService) {}

  @Post()
  @Roles(Role.ADMIN) // Solo los administradores pueden crear
  // Sin @ApiOperation, @ApiResponse
  create(@Body() createAttributeDto: CreateAttributeDto): Promise<Attribute> {
    return this.attributesService.create(createAttributeDto);
  }

  @Get()
  @Roles(Role.ADMIN) // Solo administradores pueden ver la lista completa
  // Sin @ApiOperation, @ApiResponse
  findAll(): Promise<Attribute[]> {
    return this.attributesService.findAll();
  }

  @Get(':id')
  @Roles(Role.ADMIN) // Solo administradores pueden ver detalles
  // Sin @ApiOperation, @ApiResponse, @ApiParam
  findOne(@Param('id', ParseUUIDPipe) id: string): Promise<Attribute> {
    // ParseUUIDPipe valida automáticamente que el ID sea un UUID
    return this.attributesService.findOne(id);
  }

  @Patch(':id')
  @Roles(Role.ADMIN) // Solo administradores pueden actualizar
   // Sin @ApiOperation, @ApiResponse, @ApiParam
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() updateAttributeDto: UpdateAttributeDto
  ): Promise<Attribute> {
    return this.attributesService.update(id, updateAttributeDto);
  }

  @Delete(':id')
  @Roles(Role.ADMIN) // Solo administradores pueden eliminar
  @HttpCode(HttpStatus.OK) // Devolver 200 OK
  // Sin @ApiOperation, @ApiResponse, @ApiParam
  remove(@Param('id', ParseUUIDPipe) id: string): Promise<Attribute> {
    return this.attributesService.remove(id);
  }
}