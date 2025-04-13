// src/modules/users/dto/user-list-result.dto.ts
import { Role } from '@prisma/client';

export interface UserListResult { //  ¡Exporta la interfaz!
  id: string;
  email: string;
  firstName?: string;
  lastName?: string;
  roles: Role[];
}