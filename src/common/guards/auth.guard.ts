// src/common/guards/optional-jwt-auth.guard.ts
import { Injectable, CanActivate, ExecutionContext } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class OptionalJwtAuthGuard implements CanActivate {
  constructor(private jwtService: JwtService, private configService: ConfigService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const token = this.extractTokenFromHeader(request);

    if (token) { // Solo verifica si hay un token
      try {
        const jwtSecret = this.configService.get<string>('jwt.secret');
        const payload = await this.jwtService.verifyAsync(token, { secret: jwtSecret });
        request['user'] = payload; // Guarda el usuario, si el token es válido.
      } catch {
        // *No* lances una excepción aquí.  Si el token es inválido, simplemente
        // no adjuntes la información del usuario a la solicitud.
      }
    }
    return true; // *Siempre* permite el acceso, con o sin usuario.
  }

    private extractTokenFromHeader(request: any): string | undefined {
        const authHeader = request.headers.authorization;
        if (authHeader && typeof authHeader === 'string') {
            const [type, token] = authHeader.split(' ');
             return type === 'Bearer' ? token : undefined;
        }
        return undefined;
    }
}