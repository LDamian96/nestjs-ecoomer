// src/common/decorators/roles.decorator.ts
import { SetMetadata } from '@nestjs/common';
import { Role } from '@prisma/client'; // Importa tu enum Role de Prisma

// KEY usada para acceder a los metadatos.
export const ROLES_KEY = 'roles';

// Decorador @Roles.  Acepta un número variable de argumentos de tipo Role.
export const Roles = (...roles: Role[]) => SetMetadata(ROLES_KEY, roles);