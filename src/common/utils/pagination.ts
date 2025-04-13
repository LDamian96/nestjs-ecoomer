// src/common/utils/pagination.ts
import { Prisma } from '@prisma/client';
import { Request } from 'express';
import { BadRequestException } from '@nestjs/common';

// La función paginate ahora es genérica y acepta un objeto de opciones de Prisma
export async function paginate<T>(
    model: any, // Usamos 'any' porque Prisma no expone un tipo genérico para los modelos
    options: Prisma.Args<T, 'findMany'> & { where?: any }, // Opciones de Prisma + where (opcional)
    request: Request,
): Promise<{ data: T[]; total: number; page: number; perPage: number; lastPage: number }> {

    const page = parseInt(request.query.page as string) || 1;
    const perPage = parseInt(request.query.per_page as string) || 10;

    if (isNaN(page) || page < 1 || isNaN(perPage) || perPage < 1) {
        throw new BadRequestException('Invalid pagination parameters');
    }

    const skip = (page - 1) * perPage;

    // Usamos $transaction para asegurar la consistencia
    const [data, total] = await model.$transaction([
        model.findMany({
            ...options, //  Opciones de Prisma (select, include, orderBy, etc.)
            where: options.where,       //  Condiciones WHERE (opcionales)
            skip: skip,
            take: perPage,
        }),
        model.count({ where: options.where }), // Contar *solo* los que coinciden con el where
    ]);

    const lastPage = Math.ceil(total / perPage);

    return {
        data,
        total,
        page,
        perPage,
        lastPage,
    };
}