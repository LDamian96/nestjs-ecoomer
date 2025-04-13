// src/modules/attributes/attributes.service.ts
import { Injectable, Logger, NotFoundException, BadRequestException } from '@nestjs/common';
import { CreateAttributeDto } from './dto/create-attribute.dto';
import { UpdateAttributeDto } from './dto/update-attribute.dto';
import { PrismaService } from 'prisma.service'; // Ajusta la ruta si es necesario
import { Attribute, Prisma } from '@prisma/client';

@Injectable()
export class AttributesService {
  private readonly logger = new Logger(AttributesService.name);

  constructor(private prisma: PrismaService) {}

  /**
   * Crea un nuevo tipo de atributo (ej: "Color", "Talla").
   * @param createAttributeDto - DTO con el nombre del atributo.
   * @returns El atributo creado.
   * @throws BadRequestException si ya existe un atributo con el mismo nombre.
   */
  async create(createAttributeDto: CreateAttributeDto): Promise<Attribute> {
    this.logger.debug(`Intentando crear atributo: ${JSON.stringify(createAttributeDto)}`);

    const normalizedName = createAttributeDto.name.trim(); // Normalizar nombre (quitar espacios)

    // Verifica si ya existe un atributo con el mismo nombre (insensible a mayúsculas/minúsculas)
    const existingAttribute = await this.prisma.attribute.findFirst({
      where: {
        name: {
          equals: normalizedName,
          mode: 'insensitive', // Búsqueda insensible a mayúsculas/minúsculas
        },
      },
    });

    if (existingAttribute) {
      this.logger.warn(`Intento de crear atributo duplicado: ${normalizedName}`);
      throw new BadRequestException(`El atributo con el nombre "${normalizedName}" ya existe.`);
    }

    try {
      const attribute = await this.prisma.attribute.create({
        data: {
          name: normalizedName, // Guardar nombre normalizado
        },
      });
      this.logger.log(`Atributo creado exitosamente con ID: ${attribute.id}`);
      return attribute;
    } catch (error) {
      this.logger.error(`Error al crear el atributo: ${error.message}`, error.stack);
      // Manejar otros posibles errores de Prisma
      if (error instanceof Prisma.PrismaClientKnownRequestError) {
         // Manejar errores específicos si es necesario
      }
      throw error;
    }
  }

  /**
   * Obtiene todos los tipos de atributos.
   * @returns Un array con todos los atributos.
   */
  async findAll(): Promise<Attribute[]> {
    this.logger.debug('Obteniendo todos los atributos');
    try {
        const attributes = await this.prisma.attribute.findMany({
            include: {
                // Opcional: Incluye el conteo de valores asociados
                _count: {
                    select: { values: true },
                },
            },
            orderBy: {
              name: 'asc', // Ordenar alfabéticamente por nombre
            }
        });
        this.logger.log(`Se encontraron ${attributes.length} atributos.`);
        return attributes;
    } catch (error) {
        this.logger.error(`Error al obtener los atributos: ${error.message}`, error.stack);
        throw error;
    }
}

  /**
   * Obtiene un tipo de atributo específico por su ID.
   * @param id - El ID del atributo.
   * @returns El atributo encontrado, incluyendo sus valores.
   * @throws NotFoundException si el atributo no se encuentra.
   */
  async findOne(id: string): Promise<Attribute> {
    this.logger.debug(`Buscando atributo con ID: ${id}`);
    try {
        const attribute = await this.prisma.attribute.findUnique({
            where: { id },
            include: {
                values: { // Incluye los valores asociados
                  orderBy: {
                    value: 'asc' // Ordena los valores alfabéticamente
                  }
                },
            },
        });

        if (!attribute) {
            this.logger.warn(`Atributo con ID ${id} no encontrado.`);
            throw new NotFoundException(`Atributo con ID "${id}" no encontrado.`);
        }

        this.logger.log(`Atributo encontrado con ID: ${id}`);
        return attribute;
    } catch (error) {
         // Si el error es porque el ID no tiene formato UUID válido
        if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2023') {
             this.logger.warn(`ID inválido proporcionado: ${id}`);
             throw new BadRequestException(`El ID "${id}" no es un UUID válido.`);
        }
        this.logger.error(`Error al buscar el atributo con ID ${id}: ${error.message}`, error.stack);
        throw error;
    }
}

  /**
   * Actualiza un tipo de atributo existente.
   * @param id - El ID del atributo a actualizar.
   * @param updateAttributeDto - DTO con los datos a actualizar.
   * @returns El atributo actualizado.
   * @throws NotFoundException si el atributo no se encuentra.
   * @throws BadRequestException si se intenta usar un nombre que ya existe en otro atributo.
   */
  async update(id: string, updateAttributeDto: UpdateAttributeDto): Promise<Attribute> {
    this.logger.debug(`Intentando actualizar atributo con ID ${id}: ${JSON.stringify(updateAttributeDto)}`);

    // Primero, verifica si el atributo existe (lanza NotFound si no)
    await this.findOne(id);

    const normalizedName = updateAttributeDto.name?.trim(); // Normalizar nombre si existe

    // Si se está intentando actualizar el nombre, verifica la unicidad (insensible a mayúsculas/minúsculas)
    if (normalizedName) {
      const existingAttributeWithSameName = await this.prisma.attribute.findFirst({
        where: {
          name: {
            equals: normalizedName,
            mode: 'insensitive',
          },
          id: {
            not: id, // Excluye el propio atributo que estamos actualizando
          },
        },
      });

      if (existingAttributeWithSameName) {
        this.logger.warn(`Intento de actualizar atributo con nombre duplicado: ${normalizedName}`);
        throw new BadRequestException(`Ya existe otro atributo con el nombre "${normalizedName}".`);
      }
    }

    try {
      const attribute = await this.prisma.attribute.update({
        where: { id },
        data: {
          name: normalizedName ?? undefined, // Actualiza solo si se proporcionó el nombre
        },
      });
      this.logger.log(`Atributo con ID ${id} actualizado exitosamente.`);
      return attribute;
    } catch (error) {
      this.logger.error(`Error al actualizar el atributo con ID ${id}: ${error.message}`, error.stack);
      if (error instanceof Prisma.PrismaClientKnownRequestError) {
         // Si el ID no existe (aunque findOne ya lo verifica, por si acaso)
        if (error.code === 'P2025') {
           throw new NotFoundException(`Atributo con ID "${id}" no encontrado.`);
        }
         // Si el ID no tiene formato UUID válido
         if (error.code === 'P2023') {
           this.logger.warn(`ID inválido proporcionado al actualizar: ${id}`);
           throw new BadRequestException(`El ID "${id}" no es un UUID válido.`);
        }
      }
      throw error;
    }
  }

  /**
   * Elimina un tipo de atributo.
   * @param id - El ID del atributo a eliminar.
   * @returns El atributo eliminado.
   * @throws NotFoundException si el atributo no se encuentra.
   * @throws BadRequestException si el atributo tiene valores asociados.
   */
  async remove(id: string): Promise<Attribute> {
    this.logger.debug(`Intentando eliminar atributo con ID: ${id}`);

    // Verifica si el atributo existe e incluye sus valores
    const attributeWithValues = await this.prisma.attribute.findUnique({
      where: { id },
      include: {
         _count: { // Solo necesitamos saber si hay valores, no los valores en sí
            select: { values: true }
         }
      },
    });

    if (!attributeWithValues) {
      this.logger.warn(`Intento de eliminar atributo no existente con ID: ${id}`);
      throw new NotFoundException(`Atributo con ID "${id}" no encontrado.`);
    }

    // Verifica si el atributo tiene valores asociados usando el conteo
    if (attributeWithValues._count.values > 0) {
      this.logger.warn(`Intento de eliminar atributo con ID ${id} que tiene ${attributeWithValues._count.values} valores asociados.`);
      throw new BadRequestException(`No se puede eliminar el atributo "${attributeWithValues.name}" porque tiene ${attributeWithValues._count.values} valores asociados. Elimine o reasigne los valores primero.`);
    }

    try {
      const attribute = await this.prisma.attribute.delete({
        where: { id },
      });
      this.logger.log(`Atributo con ID <span class="math-inline">\{id\} \("</span>{attribute.name}") eliminado exitosamente.`);
      return attribute;
    } catch (error) {
      this.logger.error(`Error al eliminar el atributo con ID ${id}: ${error.message}`, error.stack);
      if (error instanceof Prisma.PrismaClientKnownRequestError) {
        // Si el ID no existe (ya verificado, pero por si acaso)
        if (error.code === 'P2025') {
           throw new NotFoundException(`Atributo con ID "${id}" no encontrado.`);
        }
         // Si el ID no tiene formato UUID válido
         if (error.code === 'P2023') {
           this.logger.warn(`ID inválido proporcionado al eliminar: ${id}`);
           throw new BadRequestException(`El ID "${id}" no es un UUID válido.`);
        }
      }
      throw error;
    }
  }
}