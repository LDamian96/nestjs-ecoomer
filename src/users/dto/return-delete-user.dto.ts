import { Role } from "@prisma/client";

// src/modules/users/dto/return-delete-user.dto.ts
export class ReturnDeleteUserDto {
    id: string;
    email: string;
    firstName: string;
    lastName: string;
    roles: Role[]; // Importa Role desde tu modelo Prisma
    createdAt: Date;
    updatedAt: Date;
    isActive: boolean
  }