// src/modules/auth/interfaces/jwt-payload.interface.ts
import { Role } from "@prisma/client";

export interface JwtPayload {
  sub: string;  //  ID del usuario
  email: string;
  roles: Role[];
  twoFAEnabled?: boolean; //  Añade twoFAEnabled al payload (opcional, para el flujo 2FA)
  // ... otros campos que quieras incluir en el payload (ej: iat, exp) ...
}