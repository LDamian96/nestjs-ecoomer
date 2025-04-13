// src/common/strategies/jwt.strategy.ts
import { Strategy } from 'passport-jwt'; // No necesitas ExtractJwt si usas extractor personalizado
import { PassportStrategy } from '@nestjs/passport';
import { Injectable, UnauthorizedException, Logger, Inject } from '@nestjs/common';
// import { JwtService } from '@nestjs/jwt'; // No se necesita si no lo usas directamente
import { JwtModuleOptions } from '@nestjs/jwt'; // Importa JwtModuleOptions
import { User, Role } from '@prisma/client'; // Importa Role si lo necesitas (probablemente no aquí)
import { Request } from 'express'; // Importa Request
import { ConfigService } from '@nestjs/config'; // Importar ConfigService para el extractor
import { AuthService } from 'src/auth/auth.service';
import { JwtPayload } from 'src/auth/interfaces/jwt-payload.interface';

/**
 * Función extractora personalizada para obtener el token JWT de la cookie 'access_token'.
 */
const cookieExtractor = (req: Request): string | null => {
    let token = null;
    if (req && req.cookies) {
      token = req.cookies['access_token']; // Nombre de tu cookie JWT
    }
    // console.log('Token from cookie:', token); // Log temporal para depuración
    return token;
};

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy, 'jwt') { // Añade nombre 'jwt'
  private readonly logger = new Logger(JwtStrategy.name);

  constructor(
    private readonly authService: AuthService, // Inyecta AuthService
    // Inyecta las opciones usando el token personalizado 'JWT_OPTIONS'
    @Inject('JWT_OPTIONS') private readonly jwtOptions: JwtModuleOptions,
  ) {
    super({
      jwtFromRequest: cookieExtractor, // Usa el extractor de cookies
      ignoreExpiration: false,
      secretOrKey: jwtOptions.secret, // Usa el secreto de las opciones inyectadas
    });
    this.logger.debug(`JwtStrategy initialized. Secret used: ${jwtOptions.secret ? 'Provided' : 'MISSING!'}`); // Log de inicialización
  }

  async validate(payload: JwtPayload): Promise<User> {
    this.logger.debug(`Validating JWT payload from cookie: ${JSON.stringify(payload)}`);

    // Nota: authService.getUserWithRoles podría devolver un tipo parcial.
    // Asegúrate de que el tipo devuelto por getUserWithRoles sea compatible con User o ajústalo.
    const user = await this.authService.getUserWithRoles(payload.sub); // Llama al servicio

    if (!user) {
      this.logger.warn('JWT validation failed: User not found');
      throw new UnauthorizedException('Invalid token: User not found');
    }

    // La verificación 2FA ahora se hace en la lógica de login o en un guard separado si es necesario.
    // No es necesario aquí si el payload ya indica el estado 2FA verificado.
    // if (user.twoFactorEnabled && !payload.twoFAEnabled) { ... }

    this.logger.debug(`JWT validation successful for user: ${user.email}`);
    // Devuelve el objeto User COMPLETO obtenido de la base de datos
    // Asegúrate de que authService.getUserWithRoles devuelva el tipo User completo si eso es lo que necesitas
    return user as User; // Puede necesitar un cast si getUserWithRoles devuelve un tipo parcial
  }
}