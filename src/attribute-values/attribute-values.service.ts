// src/modules/attribute-values/attribute-values.service.ts
import { Injectable, Logger, NotFoundException, BadRequestException } from '@nestjs/common';
import { CreateAttributeValueDto } from './dto/create-attribute-value.dto';
import { UpdateAttributeValueDto } from './dto/update-attribute-value.dto';
import { PrismaService } from 'prisma.service'; // Ajusta la ruta si es necesario
import { AttributeValue, Prisma } from '@prisma/client';
import { NotFoundExceptionCustom } from 'src/common/exceptions/exceptions';

@Injectable()
export class AttributeValuesService {
  private readonly logger = new Logger(AttributeValuesService.name);

  constructor(private prisma: PrismaService) {}

  /**
   * Crea un nuevo valor para un atributo específico.
   * @param createAttributeValueDto - DTO con el valor y el ID del atributo.
   * @returns El valor de atributo creado.
   * @throws BadRequestException si el atributo padre no existe o si el valor ya existe para ese atributo.
   */
  async create(createAttributeValueDto: CreateAttributeValueDto): Promise<AttributeValue> {
    this.logger.debug(`Intentando crear valor de atributo: ${JSON.stringify(createAttributeValueDto)}`);

    const { value, attributeId } = createAttributeValueDto;
    const normalizedValue = value.trim(); // Normalizar valor

    // 1. Verificar que el atributo padre exista
    const parentAttribute = await this.prisma.attribute.findUnique({
      where: { id: attributeId },
    });
    if (!parentAttribute) {
      this.logger.warn(`Intento de crear valor para atributo no existente: ${attributeId}`);
      throw new BadRequestException(`El atributo con ID "${attributeId}" no existe.`);
    }

    // 2. Verificar si ya existe un valor con el mismo nombre para este atributo (insensible a mayúsculas/minúsculas)
    const existingValue = await this.prisma.attributeValue.findFirst({
      where: {
        attributeId: attributeId,
        value: {
          equals: normalizedValue,
          mode: 'insensitive',
        },
      },
    });

    if (existingValue) {
      this.logger.warn(`Intento de crear valor de atributo duplicado "${normalizedValue}" para atributo ID ${attributeId}`);
      throw new BadRequestException(`El valor "<span class="math-inline">\{normalizedValue\}" ya existe para el atributo "</span>{parentAttribute.name}".`);
    }

    try {
      // 3. Crear el nuevo valor de atributo
      const attributeValue = await this.prisma.attributeValue.create({
        data: {
          value: normalizedValue,
          attributeId: attributeId,
        },
        include: { attribute: true }, // Incluir el atributo padre en la respuesta
      });
      this.logger.log(`Valor de atributo "${normalizedValue}" creado exitosamente con ID: ${attributeValue.id}`);
      return attributeValue;
    } catch (error) {
      this.logger.error(`Error al crear el valor de atributo: ${error.message}`, error.stack);
      throw error; // Relanza para el manejo global
    }
  }

  /**
   * Obtiene todos los valores de atributos. Se puede filtrar por atributo padre.
   * @param attributeId - (Opcional) ID del atributo padre para filtrar los valores.
   * @returns Un array con los valores de atributos encontrados.
   */
  async findAll(attributeId?: string): Promise<AttributeValue[]> {
    this.logger.debug(`Obteniendo todos los valores de atributos ${attributeId ? `para atributo ID: ${attributeId}` : ''}`);
    const where: Prisma.AttributeValueWhereInput = {};
    if (attributeId) {
      where.attributeId = attributeId;
    }

    try {
      const attributeValues = await this.prisma.attributeValue.findMany({
        where,
        include: { attribute: true }, // Incluir el atributo padre
        orderBy: { value: 'asc' },   // Ordenar alfabéticamente
      });
      this.logger.log(`Se encontraron ${attributeValues.length} valores de atributos.`);
      return attributeValues;
    } catch (error) {
      this.logger.error(`Error al obtener los valores de atributos: ${error.message}`, error.stack);
      throw error;
    }
  }

  /**
   * Obtiene un valor de atributo específico por su ID.
   * @param id - El ID del valor de atributo.
   * @returns El valor de atributo encontrado.
   * @throws NotFoundExceptionCustom si el valor de atributo no se encuentra.
   */
  async findOne(id: string): Promise<AttributeValue> {
    this.logger.debug(`Buscando valor de atributo con ID: ${id}`);
    try {
      const attributeValue = await this.prisma.attributeValue.findUnique({
        where: { id },
        include: { attribute: true }, // Incluir el atributo padre
      });

      if (!attributeValue) {
        this.logger.warn(`Valor de atributo con ID ${id} no encontrado.`);
        throw new NotFoundExceptionCustom(`Valor de atributo con ID "${id}" no encontrado.`);
      }

      this.logger.log(`Valor de atributo encontrado con ID: ${id}`);
      return attributeValue;
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2023') {
        this.logger.warn(`ID inválido proporcionado: ${id}`);
        throw new BadRequestException(`El ID "${id}" no es un UUID válido.`);
      }
      this.logger.error(`Error al buscar el valor de atributo con ID ${id}: ${error.message}`, error.stack);
      throw error;
    }
  }

  /**
   * Actualiza un valor de atributo existente.
   * @param id - El ID del valor de atributo a actualizar.
   * @param updateAttributeValueDto - DTO con los datos a actualizar.
   * @returns El valor de atributo actualizado.
   * @throws NotFoundExceptionCustom si el valor de atributo no se encuentra.
   * @throws BadRequestException si el nuevo atributo padre no existe o si el nuevo valor ya existe para el atributo.
   */
  async update(id: string, updateAttributeValueDto: UpdateAttributeValueDto): Promise<AttributeValue> {
    this.logger.debug(`Intentando actualizar valor de atributo con ID ${id}: ${JSON.stringify(updateAttributeValueDto)}`);

    // 1. Verificar si el valor de atributo existe
    const currentValue = await this.findOne(id); // Reutiliza findOne

    const { value, attributeId } = updateAttributeValueDto;
    const normalizedValue = value?.trim();

    // 2. Verificar si se está cambiando el atributo padre y si el nuevo padre existe
    if (attributeId && attributeId !== currentValue.attributeId) {
      const parentAttribute = await this.prisma.attribute.findUnique({
        where: { id: attributeId },
      });
      if (!parentAttribute) {
        this.logger.warn(`Intento de actualizar valor con atributo padre no existente: ${attributeId}`);
        throw new BadRequestException(`El atributo padre con ID "${attributeId}" no existe.`);
      }
    }

    // 3. Si se está actualizando el valor, verificar la unicidad dentro del atributo
    if (normalizedValue) {
      const targetAttributeId = attributeId ?? currentValue.attributeId; // Usa el nuevo ID si se cambia, si no, el actual
      const existingValue = await this.prisma.attributeValue.findFirst({
        where: {
          attributeId: targetAttributeId,
          value: {
            equals: normalizedValue,
            mode: 'insensitive',
          },
          id: {
            not: id, // Excluye el valor actual de la verificación
          },
        },
      });

      if (existingValue) {
        this.logger.warn(`Intento de actualizar valor de atributo a un valor duplicado "${normalizedValue}" para el atributo ID ${targetAttributeId}`);
        throw new BadRequestException(`El valor "${normalizedValue}" ya existe para este atributo.`);
      }
    }

    try {
      // 4. Actualizar el valor de atributo
      const attributeValue = await this.prisma.attributeValue.update({
        where: { id },
        data: {
          value: normalizedValue ?? undefined, // Actualiza solo si se proporciona el valor
          attributeId: attributeId ?? undefined, // Actualiza solo si se proporciona el attributeId
        },
        include: { attribute: true },
      });
      this.logger.log(`Valor de atributo con ID ${id} actualizado exitosamente.`);
      return attributeValue;
    } catch (error) {
      this.logger.error(`Error al actualizar el valor de atributo con ID ${id}: ${error.message}`, error.stack);
      if (error instanceof Prisma.PrismaClientKnownRequestError) {
        if (error.code === 'P2025') {
           throw new NotFoundException(`Valor de atributo con ID "${id}" no encontrado.`);
        }
        if (error.code === 'P2023') {
             this.logger.warn(`ID inválido proporcionado al actualizar: ${id}`);
             throw new BadRequestException(`El ID "${id}" no es un UUID válido.`);
        }
      }
      throw error;
    }
  }

  /**
   * Elimina un valor de atributo.
   * @param id - El ID del valor de atributo a eliminar.
   * @returns El valor de atributo eliminado.
   * @throws NotFoundExceptionCustom si el valor de atributo no se encuentra.
   * @throws BadRequestException si el valor de atributo está asignado a algún producto.
   */
  async remove(id: string): Promise<AttributeValue> {
    this.logger.debug(`Intentando eliminar valor de atributo con ID: ${id}`);

    // 1. Verificar si el valor de atributo existe e incluye los productos asociados
    const attributeValueWithProducts = await this.prisma.attributeValue.findUnique({
      where: { id },
      include: {
        _count: { // Solo necesitamos saber si hay productos asociados
          select: { products: true }
        }
      },
    });

    if (!attributeValueWithProducts) {
      this.logger.warn(`Intento de eliminar valor de atributo no existente con ID: ${id}`);
      throw new NotFoundExceptionCustom(`Valor de atributo con ID "${id}" no encontrado.`);
    }

    // 2. Verificar si el valor de atributo está asignado a algún producto
    if (attributeValueWithProducts._count.products > 0) {
      this.logger.warn(`Intento de eliminar valor de atributo con ID ${id} que está asignado a ${attributeValueWithProducts._count.products} productos.`);
      throw new BadRequestException(`No se puede eliminar el valor "${attributeValueWithProducts.value}" porque está asignado a ${attributeValueWithProducts._count.products} productos. Desasígnelo primero.`);
    }

    try {
      // 3. Eliminar el valor de atributo
      const attributeValue = await this.prisma.attributeValue.delete({
        where: { id },
      });
      this.logger.log(`Valor de atributo con ID <span class="math-inline">\{id\} \("</span>{attributeValue.value}") eliminado exitosamente.`);
      return attributeValue;
    } catch (error) {
      this.logger.error(`Error al eliminar el valor de atributo con ID ${id}: ${error.message}`, error.stack);
      if (error instanceof Prisma.PrismaClientKnownRequestError) {
        if (error.code === 'P2025') {
           throw new NotFoundException(`Valor de atributo con ID "${id}" no encontrado.`);
        }
        if (error.code === 'P2023') {
             this.logger.warn(`ID inválido proporcionado al eliminar: ${id}`);
             throw new BadRequestException(`El ID "${id}" no es un UUID válido.`);
        }
      }
      throw error;
    }
  }
}