// src/modules/addresses/addresses.controller.ts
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
  ForbiddenException, // Para posibles chequeos explícitos (aunque el servicio lo maneja)
} from '@nestjs/common';
import { AddressesService } from './addresses.service';
import { CreateAddressDto } from './dto/create-address.dto';
import { UpdateAddressDto } from './dto/update-address.dto';
import { User, Address } from '@prisma/client'; // Importa tipos de Prisma
import { JwtAuthGuard } from 'src/common/guards/jwt-auth.guard';
import { CsrfInterceptor } from 'src/common/interceptors/csrf.interceptor';
import { CurrentUser } from 'src/common/decorators/current-user.decorator';

/**
 * Controlador para gestionar la libreta de direcciones de un usuario autenticado.
 * Todas las rutas requieren autenticación JWT.
 * Rutas POST, PATCH, DELETE requieren protección CSRF.
 */
@Controller('addresses') // Ruta base: /api/addresses
@UseGuards(JwtAuthGuard) // Aplica autenticación JWT a todo el controlador
@UseInterceptors(CsrfInterceptor) // Aplica protección CSRF a todo el controlador (ignora GET)
export class AddressesController {
  private readonly logger = new Logger(AddressesController.name);

  constructor(private readonly addressesService: AddressesService) {}

  /**
   * POST /api/addresses
   * Crea una nueva dirección para el usuario autenticado.
   * @param user El usuario autenticado (inyectado por @CurrentUser).
   * @param createAddressDto DTO con los datos de la nueva dirección.
   * @returns La dirección creada.
   */
  @Post()
  @HttpCode(HttpStatus.CREATED) // Devolver 201 Created
  async create(
    @CurrentUser() user: User,
    @Body() createAddressDto: CreateAddressDto,
  ): Promise<Address> {
    this.logger.log(`[${user.email}] Creando nueva dirección`);
    // El servicio asocia la dirección con el user.id y maneja los flags default
    return this.addressesService.create(user.id, createAddressDto);
  }

  /**
   * GET /api/addresses
   * Obtiene todas las direcciones guardadas por el usuario autenticado.
   * @param user El usuario autenticado.
   * @returns Un array con las direcciones del usuario, ordenadas.
   */
  @Get()
  async findAllByUser(@CurrentUser() user: User): Promise<Address[]> {
    this.logger.log(`[${user.email}] Obteniendo todas sus direcciones`);
    return this.addressesService.findAllByUser(user.id);
  }

  /**
   * GET /api/addresses/:id
   * Obtiene una dirección específica del usuario autenticado por su ID.
   * @param user El usuario autenticado.
   * @param id El ID (UUID) de la dirección a obtener.
   * @returns La dirección encontrada.
   */
  @Get(':id')
  async findOne(
    @CurrentUser() user: User,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<Address> {
    this.logger.log(`[${user.email}] Obteniendo dirección ID: ${id}`);
    // El servicio verifica que la dirección exista Y pertenezca al usuario
    return this.addressesService.findOne(id, user.id);
  }

  /**
   * PATCH /api/addresses/:id
   * Actualiza una dirección existente del usuario autenticado.
   * @param user El usuario autenticado.
   * @param id El ID (UUID) de la dirección a actualizar.
   * @param updateAddressDto DTO con los datos a actualizar.
   * @returns La dirección actualizada.
   */
  @Patch(':id')
  async update(
    @CurrentUser() user: User,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() updateAddressDto: UpdateAddressDto,
  ): Promise<Address> {
    this.logger.log(`[${user.email}] Actualizando dirección ID: ${id}`);
    // El servicio verifica que la dirección pertenezca al usuario y maneja los flags default
    return this.addressesService.update(id, user.id, updateAddressDto);
  }

  /**
   * DELETE /api/addresses/:id
   * Elimina una dirección existente del usuario autenticado.
   * @param user El usuario autenticado.
   * @param id El ID (UUID) de la dirección a eliminar.
   */
  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT) // Devolver 204 No Content si tiene éxito
  async remove(
    @CurrentUser() user: User,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<{ message: string; data: Address }> {
    this.logger.log(`[${user.email}] Eliminando dirección ID: ${id}`);
    // El servicio verifica pertenencia y si está en uso por un pedido antes de eliminar
    const deletedAddress =await this.addressesService.remove(id, user.id);
    
    return {
      message: 'Dirección eliminada exitosamente', // <-- Mensaje añadido
      data: deletedAddress // <-- Devuelve los datos
  };
  }
}