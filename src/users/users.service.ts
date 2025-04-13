// src/modules/users/users.service.ts
import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { UpdateUserDto } from './dto/update-user.dto';
import { PrismaService } from 'prisma.service';
import { User, Role } from '@prisma/client'; // Importa Role
import * as bcrypt from 'bcrypt';
import { NotFoundExceptionCustom } from 'src/common/exceptions/exceptions';
import { ReturnDeleteUserDto } from './dto/return-delete-user.dto';

@Injectable()
export class UsersService {
  private readonly logger = new Logger(UsersService.name);

  constructor(private prisma: PrismaService) {}

  // No hay método 'create' aquí.  La creación de usuarios normales se hace en auth.service.ts

    async findAll(): Promise<User[]> { //  Devuelve un array de User (objetos completos)
        this.logger.debug('Finding all users');
        return this.prisma.user.findMany(); //  Sin 'select'
    }

  async findOne(id: string): Promise<User> {
    this.logger.debug(`Finding user with ID: ${id}`);
    const user = await this.prisma.user.findUnique({
      where: { id },
      //NO USAMOS EL SELECT, POR AHORA
    });
    if (!user) {
       this.logger.warn(`User with ID ${id} not found`);
      throw new NotFoundExceptionCustom(`User with ID ${id} not found`); // Lanza un 404
    }
    //Por ahora no quitamos el password, cuando se haga auth se hará.
    return user;
  }

  async update(id: string, updateUserDto: UpdateUserDto):  Promise<User> {
    this.logger.debug(`Updating user with ID: ${id}`);

    // Hashea la contraseña si se está actualizando
    if (updateUserDto.password) {
      updateUserDto.password = await bcrypt.hash(updateUserDto.password, 10);
    }

    try {
      //Se actualiza todo el usuario, se puede agregar roles.
       return await this.prisma.user.update({
            where: { id },
            data: {
                ...updateUserDto,
                 roles: updateUserDto.roles ? { set: updateUserDto.roles as Role[] } : undefined, // Actualiza los roles si se proporcionan
            },
        });

    } catch (error) {
      this.logger.error(`Error updating user with ID ${id}: ${error.message}`, error.stack);
      throw error;
    }
  }



  async remove(id: string): Promise<ReturnDeleteUserDto> { //  Usa el DTO como tipo de retorno
    this.logger.debug(`Desactivando usuario con ID: ${id}`);
    try {
      return await this.prisma.user.update({
        where: { id },
        data: { isActive: false },
        select: { //  Selecciona los campos *exactamente* como están en el DTO
          id: true,
          email: true,
          firstName: true,
          lastName: true,
          roles: true,
          createdAt: true,
          updatedAt: true,
          isActive: true,
        },
      });
    } catch (error) {
      this.logger.error(`Error desactivando usuario con ID ${id}: ${error.message}`, error.stack);

      // Mejor manejo de errores.  Si no existe, lanza NotFoundException
      if (error.code === 'P2025') { // Código de error de Prisma para "registro no encontrado"
        throw new NotFoundExceptionCustom(`Usuario con ID ${id} no encontrado`);
      }

      throw error; //  Relanza otros errores
    }
  }
}