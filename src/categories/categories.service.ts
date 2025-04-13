// src/modules/categories/categories.service.ts
import { Injectable, Logger, NotFoundException, BadRequestException, InternalServerErrorException } from '@nestjs/common';
import { CreateCategoryDto } from './dto/create-category.dto';
import { UpdateCategoryDto } from './dto/update-category.dto';
import { PrismaService } from 'prisma.service'; // Ajusta la ruta si es necesario
import { Category, Prisma } from '@prisma/client';
import { NotFoundExceptionCustom } from 'src/common/exceptions/exceptions';
import { slugify } from 'src/common/utils/helpers';

@Injectable()
export class CategoriesService {
  private readonly logger = new Logger(CategoriesService.name);

  constructor(private prisma: PrismaService) {}

  /**
   * Genera un slug único para una categoría.
   * Si el slug inicial ya existe, añade un sufijo numérico.
   * @param name - Nombre a partir del cual generar el slug.
   * @param excludedId - (Opcional) ID de la categoría a excluir de la verificación (para actualizaciones).
   * @returns Un slug único.
   */
  private async generateUniqueSlug(name: string, excludedId?: string): Promise<string> {
    let baseSlug = slugify(name); // Usa la función slugify de common/utils
    let slug = baseSlug;
    let counter = 1;

    // Construye la condición 'where' para buscar slugs existentes
    const whereCondition: Prisma.CategoryWhereInput = {
      slug: slug,
      // Si estamos actualizando, excluimos el ID de la categoría actual
      ...(excludedId && { NOT: { id: excludedId } }),
    };

    // Busca si el slug ya existe
    while (await this.prisma.category.findUnique({ where: { slug: slug } })) {
        // Si el slug base ya existe y no es la misma categoría que estamos actualizando
        const existingCategory = await this.prisma.category.findUnique({where: {slug: slug}});
        if(!existingCategory || (excludedId && existingCategory.id === excludedId)){
            break; // Salir si el slug pertenece a la categoría actual que se está actualizando
        }
      this.logger.debug(`Slug "${slug}" ya existe, intentando con sufijo.`);
      slug = `${baseSlug}-${counter}`; // Añade un sufijo numérico
      counter++;
    }
    this.logger.debug(`Slug generado: ${slug}`);
    return slug;
  }

  /**
   * Crea una nueva categoría.
   * @param createCategoryDto - DTO con los datos de la categoría.
   * @returns La categoría creada.
   * @throws BadRequestException si ya existe una categoría con el mismo nombre o slug, o si el parentId no es válido.
   */
  async create(createCategoryDto: CreateCategoryDto): Promise<Category> {
    this.logger.debug(`Intentando crear categoría: ${JSON.stringify(createCategoryDto)}`);
    const { name, parentId, slug: providedSlug, ...restData } = createCategoryDto;
    const normalizedName = name.trim();

    // 1. Validar unicidad del nombre (insensible a mayúsculas/minúsculas)
    const existingName = await this.prisma.category.findFirst({
      where: { name: { equals: normalizedName, mode: 'insensitive' } },
    });
    if (existingName) {
      this.logger.warn(`Intento de crear categoría con nombre duplicado: ${normalizedName}`);
      throw new BadRequestException(`La categoría con el nombre "${normalizedName}" ya existe.`);
    }

    // 2. Generar o validar slug único
    const slug = providedSlug
      ? await this.generateUniqueSlug(providedSlug) // Validar y asegurar unicidad si se proporciona
      : await this.generateUniqueSlug(normalizedName); // Generar desde el nombre si no se proporciona

    // 3. Validar que el parentId (si existe) corresponda a una categoría existente
    if (parentId) {
      const parentCategory = await this.prisma.category.findUnique({ where: { id: parentId } });
      if (!parentCategory) {
        this.logger.warn(`Intento de crear categoría con parentId inválido: ${parentId}`);
        throw new BadRequestException(`La categoría padre con ID "${parentId}" no existe.`);
      }
    }

    try {
      // 4. Crear la categoría
      const category = await this.prisma.category.create({
        data: {
          name: normalizedName,
          slug,
          parentId: parentId || null, // Asignar null si no se proporciona parentId
          ...restData, // description, image, etc.
        },
        include: { parent: true } // Incluir padre en la respuesta
      });
      this.logger.log(`Categoría "${normalizedName}" creada exitosamente con ID: ${category.id}`);
      return category;
    } catch (error) {
      this.logger.error(`Error al crear la categoría: ${error.message}`, error.stack);
      if (error instanceof Prisma.PrismaClientKnownRequestError) {
        if (error.code === 'P2002') { // Error de constraint único (aunque ya validamos nombre/slug)
          throw new BadRequestException('Conflicto al crear la categoría (nombre o slug duplicado).');
        }
      }
      throw new InternalServerErrorException('No se pudo crear la categoría.');
    }
  }

  /**
   * Obtiene todas las categorías, incluyendo jerarquía básica (padre e hijos directos).
   * @returns Un array con todas las categorías.
   */
  async findAll(): Promise<Category[]> {
    this.logger.debug('Obteniendo todas las categorías');
    try {
      const categories = await this.prisma.category.findMany({
        // Considera filtrar por nivel superior (parentId: null) si solo quieres el primer nivel
        // where: { parentId: null },
        include: {
          parent: true,   // Incluye la categoría padre directa
          children: true, // Incluye las subcategorías directas
          _count: {       // Opcional: Contar productos asociados
            select: { products: true }
          }
        },
        orderBy: {
          name: 'asc', // Ordenar alfabéticamente
        },
      });
      this.logger.log(`Se encontraron ${categories.length} categorías.`);
      return categories;
    } catch (error) {
      this.logger.error(`Error al obtener las categorías: ${error.message}`, error.stack);
      throw new InternalServerErrorException('No se pudieron obtener las categorías.');
    }
  }

  /**
   * Obtiene una categoría específica por su ID.
   * @param id - El ID de la categoría.
   * @returns La categoría encontrada.
   * @throws NotFoundExceptionCustom si la categoría no se encuentra.
   */
  async findOne(id: string): Promise<Category> {
    this.logger.debug(`Buscando categoría con ID: ${id}`);
    try {
      const category = await this.prisma.category.findUnique({
        where: { id },
        include: {
          parent: true,
          children: { // Incluir hijos, quizás ordenados
            orderBy: { name: 'asc'}
          },
           _count: { select: { products: true } } // Contar productos
        },
      });

      if (!category) {
        this.logger.warn(`Categoría con ID ${id} no encontrada.`);
        throw new NotFoundExceptionCustom(`Categoría con ID "${id}" no encontrada.`);
      }

      this.logger.log(`Categoría encontrada con ID: ${id}`);
      return category;
    } catch (error) {
       if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2023') {
         this.logger.warn(`ID inválido proporcionado: ${id}`);
         throw new BadRequestException(`El ID "${id}" no es un UUID válido.`);
       }
      this.logger.error(`Error al buscar la categoría con ID ${id}: ${error.message}`, error.stack);
      throw error; // Relanza para manejo global o específico
    }
  }

  /**
   * Obtiene una categoría específica por su slug.
   * @param slug - El slug de la categoría.
   * @returns La categoría encontrada.
   * @throws NotFoundExceptionCustom si la categoría no se encuentra.
   */
  async findOneBySlug(slug: string): Promise<Category> {
    this.logger.debug(`Buscando categoría con slug: ${slug}`);
    try {
      const category = await this.prisma.category.findUnique({
        where: { slug },
        include: {
          parent: true,
          children: { orderBy: { name: 'asc'} },
          _count: { select: { products: true } }
        },
      });

      if (!category) {
        this.logger.warn(`Categoría con slug "${slug}" no encontrada.`);
        throw new NotFoundExceptionCustom(`Categoría con slug "${slug}" no encontrada.`);
      }

      this.logger.log(`Categoría encontrada con slug: ${slug}`);
      return category;
    } catch (error) {
      this.logger.error(`Error al buscar la categoría con slug ${slug}: ${error.message}`, error.stack);
      throw error;
    }
  }

  /**
   * Actualiza una categoría existente.
   * @param id - El ID de la categoría a actualizar.
   * @param updateCategoryDto - DTO con los datos a actualizar.
   * @returns La categoría actualizada.
   * @throws NotFoundExceptionCustom si la categoría no se encuentra.
   * @throws BadRequestException si el nuevo nombre o slug ya existen, o si el parentId es inválido.
   */
  async update(id: string, updateCategoryDto: UpdateCategoryDto): Promise<Category> {
    this.logger.debug(`Intentando actualizar categoría con ID ${id}: ${JSON.stringify(updateCategoryDto)}`);

    // 1. Verificar si la categoría existe
    const currentCategory = await this.findOne(id); // Reutiliza findOne para verificar

    const { name, parentId, slug: providedSlug, ...restData } = updateCategoryDto;
    const normalizedName = name?.trim();
    let finalSlug = currentCategory.slug; // Mantener slug actual por defecto

    // 2. Si se actualiza el nombre, verificar unicidad y regenerar slug si no se proporciona uno nuevo
    if (normalizedName && normalizedName !== currentCategory.name) {
      const existingName = await this.prisma.category.findFirst({
        where: { name: { equals: normalizedName, mode: 'insensitive' }, NOT: { id: id } },
      });
      if (existingName) {
        this.logger.warn(`Intento de actualizar categoría a nombre duplicado: ${normalizedName}`);
        throw new BadRequestException(`La categoría con el nombre "${normalizedName}" ya existe.`);
      }
      // Si no se proporciona un nuevo slug, regenerarlo a partir del nuevo nombre
      if (!providedSlug) {
        finalSlug = await this.generateUniqueSlug(normalizedName, id);
      }
    }

    // 3. Si se proporciona un nuevo slug, verificar su unicidad
    if (providedSlug && providedSlug !== currentCategory.slug) {
        finalSlug = await this.generateUniqueSlug(providedSlug, id);
    }

    // 4. Validar el parentId si se está cambiando
    if (parentId !== undefined) { // Se intenta cambiar la relación padre (puede ser null)
      if (parentId === id) {
        this.logger.warn(`Intento de establecer una categoría como su propio padre: ID ${id}`);
        throw new BadRequestException('Una categoría no puede ser su propio padre.');
      }
      if (parentId !== null) { // Si se asigna un nuevo padre (no null)
        const parentCategory = await this.prisma.category.findUnique({ where: { id: parentId } });
        if (!parentCategory) {
          this.logger.warn(`Intento de actualizar categoría con parentId inválido: ${parentId}`);
          throw new BadRequestException(`La categoría padre con ID "${parentId}" no existe.`);
        }
        // TODO (Avanzado): Añadir verificación de dependencia circular (asegurar que parentId no sea un descendiente de id)
      }
    }

    try {
      // 5. Actualizar la categoría
      const updatedCategory = await this.prisma.category.update({
        where: { id },
        data: {
          name: normalizedName ?? undefined,
          slug: finalSlug, // Actualizar con el slug validado/generado
          parentId: parentId, // Prisma maneja null correctamente para desconectar
          ...restData, // description, image
        },
        include: { parent: true, children: true }, // Incluir padre e hijos en la respuesta
      });
      this.logger.log(`Categoría con ID ${id} actualizada exitosamente.`);
      return updatedCategory;
    } catch (error) {
      this.logger.error(`Error al actualizar la categoría con ID ${id}: ${error.message}`, error.stack);
      if (error instanceof Prisma.PrismaClientKnownRequestError) {
        if (error.code === 'P2002') {
          throw new BadRequestException('Conflicto al actualizar la categoría (nombre o slug duplicado).');
        }
        if (error.code === 'P2025') {
           throw new NotFoundException(`Categoría con ID "${id}" no encontrada durante la actualización.`);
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
   * Elimina una categoría.
   * @param id - El ID de la categoría a eliminar.
   * @returns La categoría eliminada.
   * @throws NotFoundExceptionCustom si la categoría no se encuentra.
   * @throws BadRequestException si la categoría tiene productos o subcategorías asociadas.
   */
  async remove(id: string): Promise<Category> {
    this.logger.debug(`Intentando eliminar categoría con ID: ${id}`);

    // 1. Verifica si la categoría existe e incluye conteos de dependencias
    const categoryWithCounts = await this.prisma.category.findUnique({
      where: { id },
      include: {
        _count: {
          select: {
            children: true, // Contar subcategorías
            products: true, // Contar productos
          },
        },
      },
    });

    if (!categoryWithCounts) {
      this.logger.warn(`Intento de eliminar categoría no existente con ID: ${id}`);
      throw new NotFoundExceptionCustom(`Categoría con ID "${id}" no encontrada.`);
    }

    // 2. Verifica si tiene subcategorías
    if (categoryWithCounts._count.children > 0) {
      this.logger.warn(`Intento de eliminar categoría con ID ${id} que tiene ${categoryWithCounts._count.children} subcategorías.`);
      throw new BadRequestException(`No se puede eliminar la categoría "${categoryWithCounts.name}" porque tiene subcategorías. Reasígnelas o elimínelas primero.`);
    }

    // 3. Verifica si tiene productos asociados
    if (categoryWithCounts._count.products > 0) {
      this.logger.warn(`Intento de eliminar categoría con ID ${id} que tiene ${categoryWithCounts._count.products} productos asociados.`);
      throw new BadRequestException(`No se puede eliminar la categoría "${categoryWithCounts.name}" porque tiene ${categoryWithCounts._count.products} productos asociados. Reasígnelos o elimínelos primero.`);
    }

    try {
      // 4. Elimina la categoría
      const category = await this.prisma.category.delete({
        where: { id },
      });
      this.logger.log(`Categoría con ID ${id} ("${category.name}") eliminada exitosamente.`);
      return category;
    } catch (error) {
      this.logger.error(`Error al eliminar la categoría con ID ${id}: ${error.message}`, error.stack);
       if (error instanceof Prisma.PrismaClientKnownRequestError) {
         if (error.code === 'P2025') {
             throw new NotFoundExceptionCustom(`Categoría con ID "${id}" no encontrada durante la eliminación.`);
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