// src/modules/addresses/addresses.service.ts
import { Injectable, Logger, NotFoundException, ForbiddenException, BadRequestException, InternalServerErrorException } from '@nestjs/common';
import { CreateAddressDto } from './dto/create-address.dto';
import { UpdateAddressDto } from './dto/update-address.dto';
import { PrismaService } from 'prisma.service'; // Ajusta la ruta si es necesario
import { Address, Prisma, User } from '@prisma/client';
import { NotFoundExceptionCustom } from 'src/common/exceptions/exceptions'; // Ajusta la ruta si es necesario

@Injectable()
export class AddressesService {
  private readonly logger = new Logger(AddressesService.name);

  constructor(private prisma: PrismaService) {}

  /**
   * Método auxiliar para manejar las banderas de dirección predeterminada (envío y facturación).
   * Asegura que solo una dirección de cada tipo sea predeterminada por usuario.
   * Debe ejecutarse dentro de una transacción Prisma.
   * @param tx - Cliente Prisma transaccional.
   * @param userId - ID del usuario.
   * @param addressId - ID de la dirección que se está marcando como predeterminada.
   * @param isDefaultShipping - Si se está marcando como predeterminada para envío.
   * @param isDefaultBilling - Si se está marcando como predeterminada para facturación.
   */
  private async handleDefaultFlags(
    tx: Prisma.TransactionClient, // Recibe el cliente de transacción
    userId: string,
    addressId: string,
    isDefaultShipping?: boolean,
    isDefaultBilling?: boolean,
  ): Promise<void> {
    this.logger.debug(`Manejando flags predeterminadas para usuario ${userId}, dirección ${addressId}. Shipping: ${isDefaultShipping}, Billing: ${isDefaultBilling}`);

    // Si se establece como predeterminada para envío
    if (isDefaultShipping === true) {
      this.logger.debug(`Marcando dirección ${addressId} como envío predeterminado.`);
      // Quita la bandera predeterminada de envío de OTRAS direcciones del mismo usuario
      await tx.address.updateMany({
        where: { userId: userId, id: { not: addressId }, isDefaultShipping: true },
        data: { isDefaultShipping: false },
      });
      // La bandera 'true' se establecerá en la operación principal de create/update
    }

    // Si se establece como predeterminada para facturación
    if (isDefaultBilling === true) {
      this.logger.debug(`Marcando dirección ${addressId} como facturación predeterminada.`);
      // Quita la bandera predeterminada de facturación de OTRAS direcciones del mismo usuario
      await tx.address.updateMany({
        where: { userId: userId, id: { not: addressId }, isDefaultBilling: true },
        data: { isDefaultBilling: false },
      });
      // La bandera 'true' se establecerá en la operación principal de create/update
    }
  }

  /**
   * Crea una nueva dirección para un usuario específico.
   * @param userId - ID del usuario autenticado.
   * @param createAddressDto - DTO con los datos de la dirección.
   * @returns La dirección creada.
   */
  async create(userId: string, createAddressDto: CreateAddressDto): Promise<Address> {
    this.logger.debug(`Usuario ID: ${userId} - Creando dirección: ${JSON.stringify(createAddressDto)}`);

    // Usa 'isDefaultShipping' e 'isDefaultBilling' del DTO (asegúrate que CreateAddressDto los tenga opcionales)
    const { isDefaultShipping, isDefaultBilling, ...addressData } = createAddressDto;

    try {
      // Usamos una transacción para crear la dirección Y manejar las banderas predeterminadas atómicamente
      const newAddress = await this.prisma.$transaction(async (tx) => {
        // 1. Crear la dirección
        const createdAddress = await tx.address.create({
          data: {
            ...addressData,
            userId: userId, // Asocia la dirección al usuario
            isDefaultShipping: isDefaultShipping ?? false, // Establece el flag inicial
            isDefaultBilling: isDefaultBilling ?? false,  // Establece el flag inicial
          },
        });
        this.logger.log(`Dirección creada con ID: ${createdAddress.id}`);

        // 2. Manejar las banderas predeterminadas si alguna se estableció a true
        await this.handleDefaultFlags(tx, userId, createdAddress.id, isDefaultShipping, isDefaultBilling);

        // 3. Devolver la dirección creada (ya tiene los flags correctos después del create y handleDefaultFlags)
        // No es necesario volver a buscarla si confiamos en la transacción
        return createdAddress; // Devolver el objeto ya creado
      });

      return newAddress;

    } catch (error) {
      this.logger.error(`Error creando dirección para usuario ID ${userId}: ${error.message}`, error.stack);
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2003') {
           // Podría ser un error si el userId no es válido, aunque debería prevenirse con autenticación
           throw new BadRequestException('Error de referencia al crear la dirección (usuario inválido?).');
      }
      throw new InternalServerErrorException('No se pudo crear la dirección.');
    }
  }

  /**
   * Obtiene todas las direcciones de un usuario específico.
   * @param userId - ID del usuario autenticado.
   * @returns Un array con las direcciones del usuario.
   */
  async findAllByUser(userId: string): Promise<Address[]> {
    this.logger.debug(`Obteniendo todas las direcciones para usuario ID: ${userId}`);
    try {
      const addresses = await this.prisma.address.findMany({
        where: { userId },
        orderBy: [ // Ordenar por predeterminada primero, luego por fecha
          { isDefaultShipping: 'desc' },
          { isDefaultBilling: 'desc' },
          { createdAt: 'desc' },
        ],
      });
      this.logger.log(`Se encontraron ${addresses.length} direcciones para usuario ID: ${userId}`);
      return addresses;
    } catch (error) {
      this.logger.error(`Error obteniendo direcciones para usuario ID ${userId}: ${error.message}`, error.stack);
      throw new InternalServerErrorException('No se pudieron obtener las direcciones.');
    }
  }

  /**
   * Obtiene una dirección específica por su ID, verificando que pertenezca al usuario.
   * @param id - ID de la dirección.
   * @param userId - ID del usuario autenticado.
   * @returns La dirección encontrada.
   * @throws NotFoundExceptionCustom si la dirección no existe.
   * @throws ForbiddenException si la dirección no pertenece al usuario.
   */
  async findOne(id: string, userId: string): Promise<Address> {
    this.logger.debug(`Buscando dirección con ID: ${id} para usuario ID: ${userId}`);
    try {
      const address = await this.prisma.address.findUnique({
        where: { id },
      });

      if (!address) {
        this.logger.warn(`Dirección con ID ${id} no encontrada.`);
        throw new NotFoundExceptionCustom(`Dirección con ID "${id}" no encontrada.`);
      }

      // Verifica que la dirección pertenezca al usuario
      if (address.userId !== userId) {
        this.logger.warn(`Usuario ID ${userId} intentó acceder a dirección ID ${id} que no le pertenece.`);
        throw new ForbiddenException('No tienes permiso para acceder a esta dirección.');
      }

      this.logger.log(`Dirección encontrada con ID: ${id}`);
      return address;
    } catch (error) {
        if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2023') {
            this.logger.warn(`ID de dirección inválido proporcionado: ${id}`);
            throw new BadRequestException(`El ID de dirección "${id}" no es un UUID válido.`);
        }
         // Relanza NotFound o Forbidden si vienen de la lógica interna
        if (error instanceof NotFoundExceptionCustom || error instanceof ForbiddenException) {
            throw error;
        }
      this.logger.error(`Error buscando dirección con ID ${id}: ${error.message}`, error.stack);
      throw new InternalServerErrorException('No se pudo obtener la dirección.');
    }
  }

  /**
   * Actualiza una dirección existente de un usuario.
   * @param id - ID de la dirección a actualizar.
   * @param userId - ID del usuario autenticado.
   * @param updateAddressDto - DTO con los datos a actualizar.
   * @returns La dirección actualizada.
   */
  async update(id: string, userId: string, updateAddressDto: UpdateAddressDto): Promise<Address> {
    this.logger.debug(`Usuario ID: ${userId} - Actualizando dirección ID ${id}: ${JSON.stringify(updateAddressDto)}`);

    // 1. Verificar si la dirección existe y pertenece al usuario
    await this.findOne(id, userId); // Reutiliza findOne para validación

    const { isDefaultShipping, isDefaultBilling, ...addressData } = updateAddressDto;

    try {
        const updatedAddress = await this.prisma.$transaction(async (tx) => {
             // 2. Manejar flags predeterminados PRIMERO (quitar de otros si se establece a true)
             await this.handleDefaultFlags(tx, userId, id, isDefaultShipping, isDefaultBilling);

             // 3. Actualizar la dirección con los datos proporcionados
             const dataToUpdate: Prisma.AddressUpdateInput = {
                ...addressData,
                // Solo incluye los flags si fueron explícitamente proporcionados en el DTO
                ...(isDefaultShipping !== undefined && { isDefaultShipping }),
                ...(isDefaultBilling !== undefined && { isDefaultBilling }),
             };

             return tx.address.update({
                where: { id },
                data: dataToUpdate,
             });
        });

        this.logger.log(`Dirección con ID ${id} actualizada exitosamente.`);
        return updatedAddress;
    } catch (error) {
      this.logger.error(`Error actualizando dirección con ID ${id}: ${error.message}`, error.stack);
       if (error instanceof Prisma.PrismaClientKnownRequestError) {
         if (error.code === 'P2025') { // Registro a actualizar no encontrado
             throw new NotFoundExceptionCustom(`Dirección con ID "${id}" no encontrada durante la actualización.`);
         }
          if (error.code === 'P2023') {
             this.logger.warn(`ID inválido proporcionado al actualizar: ${id}`);
             throw new BadRequestException(`El ID "${id}" no es un UUID válido.`);
          }
       }
       // Relanza excepciones de validación o permisos
       if (error instanceof NotFoundExceptionCustom || error instanceof ForbiddenException || error instanceof BadRequestException) {
         throw error;
       }
      throw new InternalServerErrorException('No se pudo actualizar la dirección.');
    }
  }

  /**
   * Elimina una dirección de un usuario.
   * @param id - ID de la dirección a eliminar.
   * @param userId - ID del usuario autenticado.
   * @returns La dirección eliminada.
   * @throws NotFoundExceptionCustom si la dirección no existe o no pertenece al usuario.
   * @throws BadRequestException si la dirección está siendo usada en un pedido.
   */
  async remove(id: string, userId: string): Promise<Address> {
    this.logger.debug(`Usuario ID: ${userId} - Intentando eliminar dirección ID: ${id}`);

    // 1. Verificar si la dirección existe y pertenece al usuario
    await this.findOne(id, userId);

    // 2. Verificar si la dirección está siendo usada en algún pedido (como envío O facturación)
    const orderCount = await this.prisma.order.count({
      where: {
        OR: [ // <-- CORREGIDO: Busca en ambas claves foráneas
          { shippingAddressId: id },
          { billingAddressId: id }
        ]
      }
    });

    if (orderCount > 0) {
      this.logger.warn(`Intento de eliminar dirección con ID ${id} que está asociada a ${orderCount} pedido(s).`);
      throw new BadRequestException('No se puede eliminar esta dirección porque está asociada a uno o más pedidos.');
    }

    try {
      // 3. Eliminar la dirección
      const deletedAddress = await this.prisma.address.delete({
        where: { id },
      });
      this.logger.log(`Dirección con ID ${id} eliminada exitosamente.`);
      return deletedAddress;
    } catch (error) {
      this.logger.error(`Error eliminando dirección con ID ${id}: ${error.message}`, error.stack);
       if (error instanceof Prisma.PrismaClientKnownRequestError) {
         if (error.code === 'P2025') {
             throw new NotFoundExceptionCustom(`Dirección con ID "${id}" no encontrada durante la eliminación.`);
         }
          if (error.code === 'P2023') {
             this.logger.warn(`ID inválido proporcionado al eliminar: ${id}`);
             throw new BadRequestException(`El ID "${id}" no es un UUID válido.`);
         }
       }
       // Relanza excepciones
       if (error instanceof NotFoundExceptionCustom || error instanceof ForbiddenException || error instanceof BadRequestException) {
         throw error;
       }
      throw new InternalServerErrorException('No se pudo eliminar la dirección.');
    }
  }
}