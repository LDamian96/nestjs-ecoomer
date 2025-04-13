// src/modules/attribute-values/attribute-values.controller.ts
import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  UseGuards,
  ParseUUIDPipe,
  Query,
  HttpCode,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { AttributeValuesService } from './attribute-values.service';
import { CreateAttributeValueDto } from './dto/create-attribute-value.dto';
import { UpdateAttributeValueDto } from './dto/update-attribute-value.dto';

import { Role } from '@prisma/client';
import { AttributeValue } from '@prisma/client'; // Importa el tipo AttributeValue
import { JwtAuthGuard } from 'src/common/guards/jwt-auth.guard';
import { RolesGuard } from 'src/common/guards/roles.guard';
import { Roles } from 'src/common/decorators/roles.decorator';

// Aplica guardias de JWT y Roles a todo el controlador
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('attribute-values')
export class AttributeValuesController {
  private readonly logger = new Logger(AttributeValuesController.name);

  constructor(private readonly attributeValuesService: AttributeValuesService) {}

  /**
   * Crea un nuevo valor para un atributo específico.
   * Solo accesible por administradores.
   */
  @Post()
  @Roles(Role.ADMIN)
  create(@Body() createAttributeValueDto: CreateAttributeValueDto): Promise<AttributeValue> {
    this.logger.log(`Intentando crear valor de atributo: ${JSON.stringify(createAttributeValueDto)}`);
    return this.attributeValuesService.create(createAttributeValueDto);
  }

  /**
   * Obtiene todos los valores de atributos.
   * Se puede filtrar opcionalmente por attributeId.
   * Solo accesible por administradores.
   */
  @Get()
  @Roles(Role.ADMIN)
  findAll(@Query('attributeId', new ParseUUIDPipe({ optional: true })) attributeId?: string): Promise<AttributeValue[]> {
    // ParseUUIDPipe con optional: true valida el UUID solo si se proporciona
    this.logger.log(`Obteniendo todos los valores de atributos ${attributeId ? `para atributo ID: ${attributeId}` : ''}`);
    return this.attributeValuesService.findAll(attributeId);
  }

  /**
   * Obtiene un valor de atributo específico por su ID.
   * Solo accesible por administradores.
   */
  @Get(':id')
  @Roles(Role.ADMIN)
  findOne(@Param('id', ParseUUIDPipe) id: string): Promise<AttributeValue> {
    this.logger.log(`Obteniendo valor de atributo con ID: ${id}`);
    return this.attributeValuesService.findOne(id);
  }

  /**
   * Actualiza un valor de atributo existente.
   * Solo accesible por administradores.
   */
  @Patch(':id')
  @Roles(Role.ADMIN)
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() updateAttributeValueDto: UpdateAttributeValueDto
  ): Promise<AttributeValue> {
    this.logger.log(`Intentando actualizar valor de atributo con ID ${id}: ${JSON.stringify(updateAttributeValueDto)}`);
    return this.attributeValuesService.update(id, updateAttributeValueDto);
  }

  /**
   * Elimina un valor de atributo.
   * Solo accesible por administradores.
   */
  @Delete(':id')
  @Roles(Role.ADMIN)
  @HttpCode(HttpStatus.OK) // Devolver 200 OK al eliminar
  remove(@Param('id', ParseUUIDPipe) id: string): Promise<AttributeValue> {
    this.logger.log(`Intentando eliminar valor de atributo con ID: ${id}`);
    return this.attributeValuesService.remove(id);
  }
}