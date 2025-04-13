// src/modules/products/products.service.ts
import { Injectable, Logger, NotFoundException, BadRequestException, InternalServerErrorException } from '@nestjs/common';
import { CreateProductDto } from './dto/create-product.dto';
import { UpdateProductDto } from './dto/update-product.dto';
import { PrismaService } from 'prisma.service'; // Ajusta la ruta si es necesario
import { Product, Prisma, Role } from '@prisma/client';
import { FilterProductDto } from './dto/filter-product.dto';
import { ConfigService } from '@nestjs/config';
import { Request } from 'express'; // Importa Request
import { NotFoundExceptionCustom } from 'src/common/exceptions/exceptions'; // Ajusta la ruta si es necesario
import { AvailableFilters } from './dto/available-filters.dto';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { SearchHistoryService } from 'src/search-history/search-history.service';


@Injectable()
export class ProductsService {
    private readonly logger = new Logger(ProductsService.name);

    constructor(
        private prisma: PrismaService,
        private configService: ConfigService,
        private searchHistoryService: SearchHistoryService, // <-- INYECCIÓN


    ) { }

    /**
     * Valida si los IDs de AttributeValue proporcionados existen en la base de datos.
     * Lanza BadRequestException si alguno no existe.
     */
    private async validateAttributeValueIds(ids?: string[]): Promise<void> {
        if (!ids || ids.length === 0) {
            return;
        }
        const existingValues = await this.prisma.attributeValue.findMany({
            where: { id: { in: ids } },
            select: { id: true },
        });

        if (existingValues.length !== ids.length) {
            const missingIds = ids.filter(
                (id) => !existingValues.some((value) => value.id === id)
            );
            this.logger.warn(`AttributeValues con IDs no encontrados: ${missingIds.join(', ')}`);
            throw new BadRequestException(`Valores de atributo inválidos: ${missingIds.join(', ')}`);
        }
    }

    
    async create(createProductDto: CreateProductDto): Promise<Product> {
        this.logger.debug(`Creating product: ${JSON.stringify(createProductDto)}`);

        const isDropshippingEnabled = this.configService.get<boolean>('app.dropshippingEnabled');
        this.logger.debug(`Dropshipping enabled: ${isDropshippingEnabled}`);

        const { categories: categoryIds, attributeValueIds, supplierId, ...scalarProductData } = createProductDto;

        // --- Validaciones (unicidad, categorías, atributos, proveedor) ---
        // ... (el código de validación se mantiene igual) ...
        // 1. Validar unicidad de name/SKU/slug
        const existingProduct = await this.prisma.product.findFirst({ where: { OR: [ { name: scalarProductData.name }, { sku: scalarProductData.sku }, { slug: scalarProductData.slug }, ] } });
        if (existingProduct) {
            this.logger.warn(`Product with name/SKU/slug already exists: ${scalarProductData.name}/${scalarProductData.sku}/${scalarProductData.slug}`);
            throw new BadRequestException('Ya existe un producto con este nombre, slug o SKU.');
        }
        // 2. Validar categorías
        if (categoryIds && categoryIds.length > 0) {
            const existingCategories = await this.prisma.category.findMany({ where: { id: { in: categoryIds } }, select: { id: true } });
            if (existingCategories.length !== categoryIds.length) {
                const missingCategories = categoryIds.filter( (catId) => !existingCategories.some((cat) => cat.id === catId) );
                this.logger.warn(`Categorías con IDs no encontradas: ${missingCategories.join(', ')}`);
                throw new BadRequestException(`IDs de categoría inválidos: ${missingCategories.join(', ')}`);
            }
        } else {
            throw new BadRequestException('Se requiere al menos una categoría.');
        }
        // 3. Validar valores de atributo
        await this.validateAttributeValueIds(attributeValueIds);
        // 4. Validación de proveedor para dropshipping
        if (isDropshippingEnabled && !supplierId) {
            this.logger.warn('Se requiere ID de proveedor para productos de dropshipping');
            throw new BadRequestException('Se requiere ID de proveedor para productos de dropshipping');
        }
        // --- Fin Validaciones ---


        try {
            // 5. Construir el objeto 'data' para Prisma Create
            const productDataForCreate: Prisma.ProductCreateInput = {
                ...scalarProductData, // Copia los campos escalares
                // CORRECCIÓN: Asegurar que 'description' siempre tenga un valor string
                description: scalarProductData.description ?? '', // Usa '' si description es null o undefined

                // Manejo de Supplier (Relación)
                supplier: (isDropshippingEnabled && supplierId)
                    ? { connect: { id: supplierId } }
                    : undefined,
                // Manejo de Categorías (Relación)
                categories: categoryIds && categoryIds.length > 0
                    ? { connect: categoryIds.map((categoryId) => ({ id: categoryId })) }
                    : undefined,
                // Manejo de Atributos (Relación)
                attributes: attributeValueIds && attributeValueIds.length > 0 ? {
                    create: attributeValueIds.map(valueId => ({
                        attributeValue: { connect: { id: valueId } }
                    }))
                } : undefined,
            };

            // 6. Crear producto y conectar relaciones
            const product = await this.prisma.product.create({
                data: productDataForCreate, // Ahora 'description' siempre está presente
                include: {
                    categories: true,
                    supplier: true,
                    attributes: {
                        include: {
                            attributeValue: { include: { attribute: true } }
                        }
                    }
                }
            });
            this.logger.log(`Producto creado con ID: ${product.id}`);
            return product;

        } catch (error) {
             // ... (manejo de errores se mantiene igual) ...
            this.logger.error(`Error creando producto: ${error.message}`, error.stack);
            if (error instanceof Prisma.PrismaClientKnownRequestError) {
                 if (error.code === 'P2003') {
                   this.logger.error(`Error de clave foránea: ${error.meta?.field_name}`);
                   throw new BadRequestException('ID de proveedor, categoría o valor de atributo inválido.');
                 }
                 if (error.code === 'P2002') {
                     throw new BadRequestException('Conflicto de unicidad (nombre, SKU o slug ya existen)');
                 }
            }
            throw new InternalServerErrorException('No se pudo crear el producto.');
        }
    }

    async findAll(filterProductDto: FilterProductDto, userId?: string): Promise<{ data: Product[]; total: number }> { // <-- 3. AÑADE userId opcional
        this.logger.debug(`Finding all products with filters: ${JSON.stringify(filterProductDto)}, UserID: ${userId ?? 'Guest'}`);

        const { q, page = 1, per_page = 10, minPrice, maxPrice, categories, brand, order = 'asc', orderBy = 'createdAt',
                attribute_color, attribute_size, attribute_material, attribute_gender, attribute_style,
                isOnSale, isInStock, isNewArrival, isFeatured, minRating
              } = filterProductDto;

        const skip = (page - 1) * per_page;
        const take = per_page;

        const otherFiltersApplied = minPrice !== undefined || maxPrice !== undefined ||
                                    (categories && categories.length > 0) || brand !== undefined ||
                                    attribute_color !== undefined || attribute_size !== undefined ||
                                    attribute_material !== undefined || attribute_gender !== undefined ||
                                    attribute_style !== undefined || isOnSale !== undefined ||
                                    isInStock !== undefined || isNewArrival !== undefined ||
                                    isFeatured !== undefined || minRating !== undefined;

        const useOptimizedFTS = q && !otherFiltersApplied;
        this.logger.debug(`Using optimized FTS: ${useOptimizedFTS}`);

        let data: Product[];
        let total: number;

        const includeRelations = { // Definición común para includes (Asegúrate que sea correcta)
            categories: true,
            supplier: true,
            attributes: {
                orderBy: { attributeValue: { attribute: { name: 'asc' as const } } },
                include: { attributeValue: { include: { attribute: true } } }
            },
             reviews: {
                take: 5,
                orderBy: { createdAt: 'desc' as const },
                select: { rating: true, comment: true, createdAt: true, user: { select: { firstName: true, lastName: true } } }
            }
        };

        // --- Lógica Híbrida FTS / Prisma Where ---
        if (useOptimizedFTS) {
             // ... tu lógica $queryRaw para FTS ...
             // (Asegúrate de asignar a 'data' y 'total' como en tu código)
              this.logger.debug(`Executing optimized FTS query for: "${q}"`);
              const tsQuery = q.trim().split(/\s+/).filter(term => term.length > 0).join(' & ');
              if (!tsQuery) return { data: [], total: 0 };
              const sortOrderSql = order === 'desc' ? 'DESC' : 'ASC';
              const validOrderByFieldsSql = ['name', '"createdAt"', 'price', 'rank'];
              const sortBySql = validOrderByFieldsSql.includes(orderBy) ? orderBy : '"createdAt"';
              try {
                  const results: any[] = await this.prisma.$queryRawUnsafe(/* ... SQL ... */ tsQuery, take, skip);
                  data = results as Product[];
                  const totalResult = await this.prisma.$queryRawUnsafe<{ count: bigint }[]>(/* ... SQL count ... */ tsQuery);
                  total = Number(totalResult[0]?.count ?? 0);
              } catch (error) { /* ... Fallback ... */
                 this.logger.error(`Error during FTS query: ${error.message}`, error.stack);
                 this.logger.warn('Falling back to basic search due to FTS query error.');
                 const whereFallback: Prisma.ProductWhereInput = { isActive: true, OR: [{ name: { contains: q, mode: 'insensitive' } }, /*...*/] };
                 [data, total] = await this.prisma.$transaction([ this.prisma.product.findMany({ where: whereFallback, skip, take: per_page, include: includeRelations }), this.prisma.product.count({ where: whereFallback }) ]);
             }
        } else {
             // ... tu lógica Prisma findMany con 'where' complejo ...
              this.logger.debug('Executing Prisma findMany query with combined filters');
              const where: Prisma.ProductWhereInput = { isActive: true };
              if (q) { where.OR = [/* ... */]; }
              if (minPrice !== undefined || maxPrice !== undefined) { where.price = {}; if(minPrice!==undefined) where.price.gte = minPrice; if(maxPrice!==undefined) where.price.lte = maxPrice; }
              if (categories && categories.length > 0) { where.categories = { some: { id: { in: categories } } }; }
              if (brand) { where.brand = { contains: brand, mode: 'insensitive' }; }
              const attributeFilters: Prisma.ProductWhereInput[] = [];
              const addAttributeFilter = (name: string, value?: string) => { if(value) attributeFilters.push({ attributes: { some: { attributeValue: { value: { equals: value, mode: 'insensitive' }, attribute: { name: { equals: name, mode: 'insensitive' } } } } } }); };
              addAttributeFilter('Color', attribute_color); addAttributeFilter('Size', attribute_size); addAttributeFilter('Material', attribute_material); addAttributeFilter('Gender', attribute_gender); addAttributeFilter('Style', attribute_style);
              if (attributeFilters.length > 0) { if (!where.AND || !Array.isArray(where.AND)) { where.AND = []; } where.AND.push(...attributeFilters); }
              if (isInStock !== undefined) { where.stock = isInStock ? { gt: 0 } : { equals: 0 }; }
              // ... otros filtros de estado ...
              const sortOrderPrisma: Prisma.SortOrder = order === 'desc' ? 'desc' : 'asc';
              const validOrderByPrisma: Array<keyof Prisma.ProductOrderByWithRelationInput> = ['name', 'price', 'createdAt', 'updatedAt', 'stock'];
              const sortByPrisma = validOrderByPrisma.includes(orderBy as any) ? orderBy : 'createdAt';
              try {
                  [data, total] = await this.prisma.$transaction([ this.prisma.product.findMany({ where, skip, take, orderBy: { [sortByPrisma]: sortOrderPrisma }, include: includeRelations }), this.prisma.product.count({ where }) ]);
              } catch (error) { this.logger.error(`Error buscando productos con filtros combinados: ${error.message}`, error.stack); throw error; }
        }
        // --- FIN Lógica Híbrida ---

        // --- 4. REGISTRAR BÚSQUEDA (SI APLICA) ---
        if (q && userId) { // Solo si hay término de búsqueda Y usuario logueado
            this.logger.debug(`Registrando búsqueda para User ID: ${userId}, Query: "${q}", Total: ${total}`);
            // Llamar al servicio sin esperar (no bloquear la respuesta)
            // y manejar errores internamente en logSearch
            this.searchHistoryService.logSearch(userId, q, total)
                .catch(err => this.logger.error(`Fallo asíncrono al registrar búsqueda para user ${userId}: ${err.message}`));
        }
        // --- FIN REGISTRAR BÚSQUEDA ---

        this.logger.log(`Found ${data.length} products (Total matching criteria: ${total})`);
        return { data, total };
    }



     /**
     * Obtiene los valores disponibles para los filtros (marcas, atributos, rango de precios, categorías).
     */
     async getAvailableFilters(): Promise<AvailableFilters> {
        this.logger.debug('Obteniendo filtros disponibles para productos activos...');

        try {
             // Usamos $transaction para ejecutar todas las consultas de forma eficiente
             const [
                distinctBrandsResult,
                distinctAttributeValues,
                priceRange,
                categoriesWithProducts
            ] = await this.prisma.$transaction([
                 // 1. Obtener marcas únicas de productos activos usando findMany + distinct
                 this.prisma.product.findMany({
                    where: { isActive: true, brand: { not: null } }, // Solo activos y con marca
                    select: { brand: true },
                    distinct: ['brand'], // Obtener valores distintos de la columna 'brand'
                    orderBy: { brand: 'asc' },
                 }),
                // 2. Obtener todos los valores de atributos únicos asociados a productos activos
                this.prisma.attributeValue.findMany({
                    where: {
                        // Filtra AttributeValue que estén en ProductAttribute donde el producto esté activo
                        products: { some: { product: { isActive: true } } }
                    },
                    select: {
                        value: true,
                        attribute: { select: { name: true } } // Incluye el nombre del atributo padre
                    },
                    distinct: ['value', 'attributeId'], // Combinaciones únicas de valor y atributo
                    orderBy: [{ attribute: { name: 'asc' } }, { value: 'asc' }] // Ordenar por nombre de atributo, luego por valor
                }),
                // 3. Obtener rango de precios (min y max) de productos activos
                this.prisma.product.aggregate({
                    where: { isActive: true },
                    _min: { price: true },
                    _max: { price: true },
                }),
                 // 4. Obtener categorías que tienen al menos un producto activo asociado
                 this.prisma.category.findMany({
                    where: {
                        products: { some: { isActive: true } } // Solo categorías con productos activos
                    },
                    select: {
                        id: true,
                        name: true,
                        // Podrías incluir 'parentId' si necesitas mostrar la jerarquía en los filtros
                    },
                    orderBy: { name: 'asc' }
                })
            ]);

            // Procesar resultados para el formato de respuesta

            // Marcas: Extraer solo el string y filtrar nulos/vacíos
            const brands = distinctBrandsResult.map(b => b.brand).filter(Boolean);

            // Atributos: Agrupar valores por nombre de atributo (en minúsculas como clave)
            const attributes: Record<string, string[]> = {};
            distinctAttributeValues.forEach(av => {
                const attributeNameKey = av.attribute.name.toLowerCase();
                if (!attributes[attributeNameKey]) {
                    attributes[attributeNameKey] = [];
                }
                // Solo añadir si no está ya (aunque distinct debería prevenirlo, por si acaso)
                if (!attributes[attributeNameKey].includes(av.value)) {
                    attributes[attributeNameKey].push(av.value);
                }
            });
            // Los valores ya vienen ordenados de la consulta

            // Construir el objeto de respuesta final
            const filters: AvailableFilters = {
                brands,
                attributes, // Contendrá { color: [...], size: [...], gender: [...], etc. }
                priceRange: {
                    min: priceRange._min.price?.toNumber() ?? 0, // Convertir Decimal a number, default 0
                    max: priceRange._max.price?.toNumber() ?? 0, // Convertir Decimal a number, default 0
                },
                 categories: categoriesWithProducts, // Ya tiene el formato { id, name }
            };

            this.logger.log('Filtros disponibles obtenidos exitosamente.');
            return filters;

        } catch (error) {
            this.logger.error(`Error obteniendo filtros disponibles: ${error.message}`, error.stack);
            throw new InternalServerErrorException('No se pudieron obtener los filtros disponibles.');
        }
    }

    async findOne(id: string): Promise<Product> {
        this.logger.debug(`Finding product with ID: ${id}`);

        const product = await this.prisma.product.findUnique({
        where: { id, isActive: true }, // Solo productos activos
        include: {
            categories: true,
            supplier: true,
            attributes: {
                include: {
                    attributeValue: { include: { attribute: true } }
                }
            },
             reviews: {
                take: 10,
                orderBy: { createdAt: 'desc' },
                include: { user: { select:{ firstName: true, lastName: true } } }
            },
        },
        });

        if (!product) {
            this.logger.warn(`Producto con ID ${id} no encontrado o inactivo.`);
            const inactiveProduct = await this.prisma.product.findUnique({ where: { id } });
            if (inactiveProduct) {
                 throw new NotFoundExceptionCustom(`Producto con ID ${id} no está activo.`);
            }
            throw new NotFoundExceptionCustom(`Producto con ID ${id} no encontrado.`);
        }
        this.logger.log(`Producto encontrado: ${product.name} (ID: ${id})`);
        // No es necesario eliminar password aquí si no se selecciona en la consulta
        return product;
    }

    async findBySlug(slug: string): Promise<Product | null> {
        this.logger.debug(`Finding product with slug: ${slug}`);
        const product = await this.prisma.product.findUnique({
            where: { slug, isActive: true }, // Solo productos activos
            include:{
                categories: true,
                supplier: true,
                attributes: {
                    include:{
                        attributeValue:{ include: { attribute: true } }
                    }
                },
                reviews: {
                    take: 10,
                    orderBy: { createdAt: 'desc' },
                    include: { user: { select:{ firstName: true, lastName: true } } }
                }
            }
        });
         if (!product) {
             this.logger.warn(`Producto con slug ${slug} no encontrado o inactivo.`);
             const inactiveProduct = await this.prisma.product.findUnique({ where: { slug } });
             if (inactiveProduct) {
                 throw new NotFoundExceptionCustom(`Producto con slug ${slug} no está activo.`);
             }
             throw new NotFoundExceptionCustom(`Producto con slug ${slug} no encontrado.`);
         }
        this.logger.log(`Producto encontrado por slug: ${product.name} (Slug: ${slug})`);
        return product;
      }

    async update(id: string, updateProductDto: UpdateProductDto): Promise<Product> {
        this.logger.debug(`Updating product with ID ${id}: ${JSON.stringify(updateProductDto)}`);
        const isDropshippingEnabled = this.configService.get<boolean>('app.dropshippingEnabled');
        const { categories: categoryIds, attributeValueIds, supplierId, ...productData } = updateProductDto; // Separa supplierId

        // 1. Verificar si el producto existe
        await this.findOne(id); // findOne ya lanza NotFoundException si no existe

        // 2. Validar unicidad si se actualiza name/SKU/slug
        if (productData.name || productData.sku || productData.slug) {
            const existingProduct = await this.prisma.product.findFirst({
                where: {
                    OR: [
                        { name: productData.name },
                        { sku: productData.sku },
                        { slug: productData.slug },
                    ],
                    NOT: { id: id } // Excluir el producto actual
                }
            });
            if (existingProduct) {
                throw new BadRequestException('Ya existe otro producto con este nombre, slug o SKU.');
            }
        }

        // 3. Validar categorías si se proporcionan
        if (categoryIds) {
             if (categoryIds.length === 0) throw new BadRequestException('Si actualiza categorías, debe proporcionar al menos una.');
             const existingCategories = await this.prisma.category.findMany({
                where: { id: { in: categoryIds } },
                select: { id: true }
             });
             if (existingCategories.length !== categoryIds.length) {
                const missingCategories = categoryIds.filter(catId => !existingCategories.some(cat => cat.id === catId));
                throw new BadRequestException(`IDs de categoría inválidos: ${missingCategories.join(', ')}`);
             }
        }

        // 4. Validar valores de atributo si se proporcionan
        await this.validateAttributeValueIds(attributeValueIds);

        // 5. Validar proveedor si se actualiza y dropshipping está habilitado
        if (isDropshippingEnabled && supplierId) { // Usa la variable 'supplierId' separada
             const supplierExists = await this.prisma.supplier.findUnique({ where: { id: supplierId }});
             if (!supplierExists) {
                 throw new BadRequestException(`Proveedor con ID ${supplierId} no existe.`);
             }
        }

        try {
             // 6. Preparar datos para la actualización
            const updateData: Prisma.ProductUpdateInput = {
                ...productData, // Actualiza los campos escalares del DTO (sin supplierId)
                 // Manejo de supplier: conectar, desconectar (si null) o no hacer nada
                 supplier: isDropshippingEnabled ? (
                     supplierId === null ? { disconnect: true } // Si se envía null, desconectar
                    : supplierId ? { connect: { id: supplierId } } // Si se envía ID, conectar
                    : undefined // Si no se envía supplierId, no tocar la relación
                ) : undefined, // Si dropshipping no está habilitado, no tocar supplier
                // Manejo de categorías: reemplazar si se proporciona, si no, no hacer nada
                categories: categoryIds ? {
                    set: categoryIds.map((categoryId) => ({ id: categoryId })),
                } : undefined,
                // Manejo de atributos: reemplazar si se proporciona, si no, no hacer nada
                attributes: attributeValueIds ? {
                    deleteMany: {}, // Borrar todas las asociaciones existentes
                    create: attributeValueIds.map(valueId => ({ // Crear las nuevas
                        attributeValue: { connect: { id: valueId } }
                    }))
                } : undefined,
            };

             // 7. Ejecutar la actualización
            const updatedProduct = await this.prisma.product.update({
                where: { id },
                data: updateData,
                include: { // Incluir relaciones actualizadas
                    categories: true,
                    supplier: true,
                    attributes: {
                        include: {
                            attributeValue: { include: { attribute: true } }
                        }
                    }
                }
            });
            this.logger.log(`Producto con ID ${id} actualizado exitosamente.`);
            return updatedProduct;

        } catch (error) {
            this.logger.error(`Error actualizando producto con ID ${id}: ${error.message}`, error.stack);
             if (error instanceof Prisma.PrismaClientKnownRequestError) {
                if (error.code === 'P2025') { // Registro a actualizar no encontrado
                     throw new NotFoundExceptionCustom(`Producto con ID ${id} no encontrado durante la actualización.`);
                }
                if (error.code === 'P2003') { // Clave foránea inválida
                     throw new BadRequestException('ID de categoría o proveedor inválido.');
                }
             }
            throw error;
        }
    }

    async remove(id: string): Promise<Product> {
        this.logger.debug(`Desactivando producto con ID: ${id}`);
        await this.findOne(id); // Verifica que existe

        try {
            const product = await this.prisma.product.update({
                where: { id },
                data: { isActive: false }, // Desactiva el producto
            });
            this.logger.log(`Producto con ID ${id} desactivado exitosamente.`);
            return product; // Devolver el producto desactivado
        } catch (error) {
            this.logger.error(`Error desactivando producto con ID ${id}: ${error.message}`, error.stack);
            if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025') {
                throw new NotFoundExceptionCustom(`Producto con ID ${id} no encontrado.`);
            }
            throw error;
        }
    }
}