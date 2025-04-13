// src/modules/products/products.controller.ts
import {
  Controller, Get, Post, Body, Patch, Param, Delete,
  UseGuards, ParseUUIDPipe, Logger, Query, NotFoundException
  // Req ya no es necesario si no tenemos /search
} from '@nestjs/common';
import { ProductsService } from './products.service';
import { CreateProductDto } from './dto/create-product.dto';
import { UpdateProductDto } from './dto/update-product.dto';
import { FilterProductDto } from './dto/filter-product.dto'; // DTO Unificado

import { Product, Role, User } from '@prisma/client';
import { Public } from 'src/common/decorators/public.decorator';
import { Throttle } from '@nestjs/throttler';
import { Roles } from 'src/common/decorators/roles.decorator';
import { JwtAuthGuard } from 'src/common/guards/jwt-auth.guard';
import { RolesGuard } from 'src/common/guards/roles.guard';
import { NotFoundExceptionCustom } from 'src/common/exceptions/exceptions'; // Importa tu excepción personalizada
import { OptionalJwtAuthGuard } from 'src/common/guards/auth.guard';
import { CurrentUser } from 'src/common/decorators/current-user.decorator';

@Controller('products')
export class ProductsController {
  private readonly logger = new Logger(ProductsController.name);

  constructor(private readonly productsService: ProductsService) {}

  @Post()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN)
  create(@Body() createProductDto: CreateProductDto) {
    this.logger.log('Received request to create product');
    return this.productsService.create(createProductDto);
  }

  /**
   * GET /products
   * Endpoint UNIFICADO para obtener lista paginada/filtrada/buscada de productos.
   * Usa FilterProductDto para recibir TODOS los parámetros (incluyendo 'q').
   * El servicio 'findAll' decidirá internamente si usar FTS optimizado (si 'q' es el único filtro)
   * o la lógica de Prisma 'where' (para filtros combinados o sin 'q').
   *      * Intenta autenticar al usuario opcionalmente para registrar la búsqueda.

   */
  @Get()
  // @Public() // Ya no es necesario si usamos OptionalJwtAuthGuard
  @UseGuards(OptionalJwtAuthGuard) // <-- APLICA EL GUARD OPCIONAL
  findAll(
    @Query() filterProductDto: FilterProductDto,
    @CurrentUser() user?: User // <-- Obtiene el usuario SI está logueado
  ): Promise<{ data: Product[]; total: number }> {
      this.logger.log(`Finding all products. User: ${user?.email ?? 'Guest'}, Filters: ${JSON.stringify(filterProductDto)}`);
      // Pasa el ID del usuario (si existe) al servicio
      return this.productsService.findAll(filterProductDto, user?.id);
  }

  /**
   * GET /products/filters
   * Obtiene los valores disponibles para los filtros (para poblar dropdowns/UI de filtros).
   * Llama al método correspondiente en el servicio que debe consultar la BD.
   */
  @Get('filters')
  @Public()
  async getAvailableFilters() {
    this.logger.log('Requesting available filters');
    // Asegúrate de que has implementado 'getAvailableFilters' en ProductsService
    return this.productsService.getAvailableFilters();
  }

  /**
   * GET /products/slug/:slug
   * Busca un producto específico por su slug único.
   */
  @Get('slug/:slug')
  @Public()
  async findBySlug(@Param('slug') slug: string) {
    this.logger.log(`Finding product by slug: ${slug}`);
    const product = await this.productsService.findBySlug(slug);
    if (!product) {
      this.logger.warn(`Product with slug ${slug} not found`);
      // Usa tu excepción personalizada si la tienes
      throw new NotFoundExceptionCustom(`Producto con slug '${slug}' no encontrado.`);
      // O la estándar de NestJS:
      // throw new NotFoundException(`Producto con slug '${slug}' no encontrado.`);
    }
    return product;
  }

  /**
   * GET /products/:id
   * Busca un producto específico por su ID (UUID).
   */
  @Get(':id')
  @Public()
  async findOne(@Param('id', ParseUUIDPipe) id: string) {
    this.logger.log(`Finding product by ID: ${id}`);
    const product = await this.productsService.findOne(id);
    // findOne en el servicio ya lanza NotFoundExceptionCustom si no lo encuentra
    return product;
  }

  @Patch(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN)
  @Throttle({ default: { limit: 5, ttl: 60000 } }) // Ajusta el rate limiting como necesites
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() updateProductDto: UpdateProductDto
  ) {
    this.logger.log(`Received request to update product ID: ${id}`);
    return this.productsService.update(id, updateProductDto);
  }

  /**
   * DELETE /products/:id
   * Desactiva un producto (Soft Delete).
   */
  @Delete(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN)
  @Throttle({ default: { limit: 3, ttl: 60000 } })
  remove(@Param('id', ParseUUIDPipe) id: string) {
    this.logger.log(`Received request to deactivate product ID: ${id}`);
    return this.productsService.remove(id); // 'remove' ahora debería hacer un update a isActive=false
  }
}