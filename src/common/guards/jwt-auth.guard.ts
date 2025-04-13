// src/common/guards/jwt-auth.guard.ts
import { Injectable, CanActivate, ExecutionContext, UnauthorizedException, Logger } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator';

// src/common/guards/jwt-auth.guard.ts
// ... (imports) ...
import { User } from '@prisma/client';
import { PrismaService } from 'prisma.service';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
@Injectable()
export class JwtAuthGuard implements CanActivate {
  private readonly logger = new Logger(JwtAuthGuard.name); //  Logger

  constructor(
    private jwtService: JwtService,
    private configService: ConfigService,
    private reflector: Reflector,
    private prisma: PrismaService, //  Inyecta PrismaService
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) {
      this.logger.debug('Ruta pública, permitiendo acceso sin autenticación.'); // Log
      return true;
    }

    const request = context.switchToHttp().getRequest();
    const token = this.extractTokenFromHeader(request);
    this.logger.debug(`Token extraído: ${token}`);

    if (!token) {
      this.logger.warn('Token de autorización faltante.');
      throw new UnauthorizedException('Missing authorization token');
    }

    try {
      const jwtSecret = this.configService.get<string>('jwt.secret');
      const payload = await this.jwtService.verifyAsync(token, { secret: jwtSecret });
      this.logger.debug(`Token JWT verificado. Payload: ${JSON.stringify(payload)}`);

      const user: User | null = await this.prisma.user.findUnique({
        where: { id: payload.sub },
          //Sin select
      });

      this.logger.debug(`Usuario encontrado: ${JSON.stringify(user)}`);

      if (!user) {
        this.logger.warn(`Usuario no encontrado para el ID ${payload.sub}`);
        throw new UnauthorizedException('Invalid authorization token');
      }

      request['user'] = user; //  Guarda el objeto User completo
      return true;//Permite el acceso
    } catch (error) {
      this.logger.error(`Error verificando token JWT: ${error}`);
      throw new UnauthorizedException('Invalid authorization token');
    }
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