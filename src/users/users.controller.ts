// src/modules/users/users.controller.ts
import { Controller, Get, Post, Body, Patch, Param, Delete, UseGuards, ParseUUIDPipe, Logger, UseInterceptors } from '@nestjs/common';
import { UsersService } from './users.service';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { JwtAuthGuard } from 'src/common/guards/jwt-auth.guard';
import { RolesGuard } from 'src/common/guards/roles.guard';
import { Roles } from 'src/common/decorators/roles.decorator';
import { Role, User } from '@prisma/client';
import { CurrentUser } from 'src/common/decorators/current-user.decorator';
import { ForbiddenExceptionCustom } from 'src/common/exceptions/exceptions';
import { Throttle, SkipThrottle } from '@nestjs/throttler'; //  Importa Throttle y SkipThrottle
import { CsrfInterceptor } from 'src/common/interceptors/csrf.interceptor';
import { ReturnDeleteUserDto } from './dto/return-delete-user.dto';

@Controller('users')
@UseGuards(JwtAuthGuard) //  Aplica JwtAuthGuard a *todas* las rutas del controlador
@UseInterceptors(CsrfInterceptor) //  Aplica CsrfInterceptor a *nivel de controlador*

export class UsersController {
  private readonly logger = new Logger(UsersController.name);
  constructor(private readonly usersService: UsersService) {}

  // No hay método 'create' aquí.

  @Get()
  @Roles(Role.ADMIN)
  @UseGuards(RolesGuard) // Solo los administradores pueden listar todos los usuarios
  @SkipThrottle() //  Desactiva la limitación de frecuencia (ejemplo)
  findAll() {
    this.logger.log('Listando todos los usuarios (ADMIN)');
    return this.usersService.findAll();
  }

  @Get('me')
  @SkipThrottle() //  Desactiva (ejemplo)
  getCurrentUser(@CurrentUser() user: User) {
    this.logger.log(`Obteniendo perfil del usuario con ID: ${user.id}`);
    return this.usersService.findOne(user.id);
  }

  @Get(':id')
  @Roles(Role.ADMIN)
  @UseGuards(RolesGuard)
  @SkipThrottle() //  Desactiva (ejemplo)
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    this.logger.log(`Obteniendo usuario con ID: ${id}`);
    return this.usersService.findOne(id);
  }
//763b5389-c410-4c89-bf8a-0668066158bd
    @Patch(':id') // Actualizar un usuario (solo el propio usuario o un administrador)
    // @UseGuards(ThrottlerGuard) //  ¡ELIMINADO!  No uses ThrottlerGuard aquí
    @Throttle({ default: { ttl: 60000, limit: 3 } }) //  Aplica limitación de frecuencia *solo* a este método
    async update(
        @Param('id', ParseUUIDPipe) id: string, // Validación y transformación de parámetros
        @Body() updateUserDto: UpdateUserDto,
        @CurrentUser() user: User, // Obtiene el usuario actual, User completo
    ) {
        this.logger.log(`Actualizando usuario con ID: ${id}`);
        //Verificamos si tiene permiso o es admin
        if (user.id !== id && !user.roles.includes(Role.ADMIN)) {
        this.logger.warn(`Usuario con ID ${user.id} intentó actualizar el usuario con ID ${id} sin permisos`);
        throw new ForbiddenExceptionCustom('No tienes permiso para actualizar este usuario');
        }
        return this.usersService.update(id, updateUserDto);
    }

    @Patch(':id/deactivate')  
      @Roles(Role.ADMIN) // Solo los administradores pueden eliminar usuarios
    @UseGuards(RolesGuard)
    @Throttle({ default: { ttl: 60000, limit: 2 } }) // <-- Límite aun más estricto para 'remove'
    remove(@Param('id', ParseUUIDPipe) id: string):Promise<ReturnDeleteUserDto>  { //Se usa el pipe y el dto
        this.logger.log(`Eliminando usuario con ID: ${id}`);
        return this.usersService.remove(id);
    }

}