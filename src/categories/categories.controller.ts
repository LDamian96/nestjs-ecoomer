// src/modules/categories/categories.controller.ts
import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  UseGuards,
  UseInterceptors, // Importa UseInterceptors
  ParseUUIDPipe,
  HttpCode,
  HttpStatus,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { CategoriesService } from './categories.service';
import { CreateCategoryDto } from './dto/create-category.dto';
import { UpdateCategoryDto } from './dto/update-category.dto';

import { Role, Category } from '@prisma/client';                  // Importa tipos de Prisma
import { NotFoundExceptionCustom } from 'src/common/exceptions/exceptions'; // Ajusta la ruta
import { CsrfInterceptor } from 'src/common/interceptors/csrf.interceptor';
import { JwtAuthGuard } from 'src/common/guards/jwt-auth.guard';
import { RolesGuard } from 'src/common/guards/roles.guard';
import { Roles } from 'src/common/decorators/roles.decorator';
import { Public } from 'src/common/decorators/public.decorator';

@Controller('categories')
@UseGuards(JwtAuthGuard, RolesGuard) // Aplica guardias JWT y Roles a TODO el controlador por defecto
@UseInterceptors(CsrfInterceptor) // Aplica el interceptor CSRF a TODO el controlador por defecto
export class CategoriesController {
  private readonly logger = new Logger(CategoriesController.name);

  constructor(private readonly categoriesService: CategoriesService) {}

  /**
   * Crea una nueva categoría.
   * Requiere rol de ADMIN, autenticación JWT y token CSRF.
   */
  @Post()
  @Roles(Role.ADMIN)
  async create(@Body() createCategoryDto: CreateCategoryDto): Promise<Category> {
    this.logger.log(`POST /categories - Intentando crear categoría: ${createCategoryDto.name}`);
    try {
      return await this.categoriesService.create(createCategoryDto);
    } catch (error) {
      this.logger.error(`Error creando categoría: ${error.message}`, error.stack);
      throw error; // Relanza para el filtro global
    }
  }

  /**
   * Obtiene todas las categorías.
   * Ruta pública, no requiere autenticación ni CSRF.
   */
  @Public() // Hace esta ruta pública
  @Get()
  async findAll(): Promise<Category[]> {
    this.logger.log('GET /categories - Obteniendo todas las categorías');
    return this.categoriesService.findAll();
  }

  /**
   * Obtiene una categoría específica por su ID.
   * Ruta pública, no requiere autenticación ni CSRF.
   */
  @Public() // Hace esta ruta pública
  @Get(':id')
  async findOne(@Param('id', ParseUUIDPipe) id: string): Promise<Category> {
    this.logger.log(`GET /categories/${id} - Obteniendo categoría por ID`);
    return this.categoriesService.findOne(id); // El servicio ya maneja NotFoundException
  }

  /**
   * Obtiene una categoría específica por su slug.
   * Ruta pública, no requiere autenticación ni CSRF.
   */
  @Public() // Hace esta ruta pública
  @Get('slug/:slug')
  async findOneBySlug(@Param('slug') slug: string): Promise<Category> {
    this.logger.log(`GET /categories/slug/${slug} - Obteniendo categoría por slug`);
    return this.categoriesService.findOneBySlug(slug); // El servicio ya maneja NotFoundException
  }

  /**
   * Actualiza una categoría existente.
   * Requiere rol de ADMIN, autenticación JWT y token CSRF.
   */
  @Patch(':id')
  @Roles(Role.ADMIN)
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() updateCategoryDto: UpdateCategoryDto
  ): Promise<Category> {
    this.logger.log(`PATCH /categories/${id} - Intentando actualizar categoría: ${JSON.stringify(updateCategoryDto)}`);
    try {
        return await this.categoriesService.update(id, updateCategoryDto);
    } catch(error) {
        this.logger.error(`Error al actualizar la categoría con ID ${id}: ${error.message}`, error.stack);
        throw error;
    }
  }

  /**
   * Elimina una categoría.
   * Requiere rol de ADMIN, autenticación JWT y token CSRF.
   * Devuelve un código 204 No Content si tiene éxito.
   */
  @Delete(':id')
  @Roles(Role.ADMIN)
  @HttpCode(HttpStatus.NO_CONTENT) // Devolver 204 No Content al eliminar
  async remove(@Param('id', ParseUUIDPipe) id: string): Promise<void> { // Cambiado a Promise<void> para 204
    this.logger.log(`DELETE /categories/${id} - Intentando eliminar categoría`);
    try {
        await this.categoriesService.remove(id);
        // No se devuelve nada en el cuerpo para 204 No Content
    } catch(error) {
         this.logger.error(`Error al eliminar la categoría con ID ${id}: ${error.message}`, error.stack);
         throw error;
    }
  }
}

