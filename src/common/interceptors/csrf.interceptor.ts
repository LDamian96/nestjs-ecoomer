// src/common/interceptors/csrf.interceptor.ts
import { Injectable, NestInterceptor, ExecutionContext, CallHandler, BadRequestException, Logger } from '@nestjs/common';
import { Observable } from 'rxjs';
import { randomBytes } from 'crypto';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator';

@Injectable()
export class CsrfInterceptor implements NestInterceptor {
  private readonly logger = new Logger(CsrfInterceptor.name);
  private readonly csrfCookieName: string;

  constructor(
    private configService: ConfigService,
    private reflector: Reflector, //  Inyecta Reflector (CORRECTO)
  ) {
        this.csrfCookieName = this.configService.get('security.csrf.cookieName') || '_csrf';
  }

  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const request = context.switchToHttp().getRequest();
    const response = context.switchToHttp().getResponse();

    //  Verifica si la ruta es pública
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (isPublic) {
      this.logger.debug(`Ruta pública: ${request.method} ${request.url} - Omitiendo verificación CSRF`);
      return next.handle(); //  Si es pública, continúa sin hacer nada (sin CSRF)
    }

    // ... resto del código del interceptor (generación y verificación del token CSRF) ...
    // 1. Generar un token CSRF (si no existe)
    let csrfToken = request.cookies[this.csrfCookieName]; // Obtener de la cookie (si existe)

    if (!csrfToken) {
      csrfToken = randomBytes(64).toString('base64'); // Generar un token seguro
      this.logger.debug(`Generando nuevo token CSRF: ${csrfToken}`);

      // 2. Establecer la cookie CSRF
      response.cookie(this.csrfCookieName, csrfToken, { //  Usa el nombre de cookie '_csrf'
        httpOnly: true, //  ¡Importante!
        secure: this.configService.get<string>('app.environment') === 'production', // HTTPS en producción
        sameSite: 'strict', //  O 'lax' si tienes un buen motivo.  'strict' es más seguro.
        path: '/',          //  O un path más específico (ej: /api)
        // expires:  No es necesario establecer una fecha de expiración explícita.
      });
    }
      //3. Agregar el token a la respuesta para q sea usado en el front.
      response.locals.csrfToken = csrfToken;

    // 4. Verificar el token CSRF en solicitudes NO-GET
    // Excluye los métodos que no requieren protección CSRF
    if (request.method !== 'GET' && request.method !== 'HEAD' && request.method !== 'OPTIONS') {
        const submittedCsrfToken = request.headers['x-csrf-token'] || request.body._csrf; //Obtener el token
        this.logger.debug(`Verificando token CSRF.  Enviado: ${submittedCsrfToken}, Esperado: ${csrfToken}`);

      if (!submittedCsrfToken || submittedCsrfToken !== csrfToken) {
        this.logger.warn(`Token CSRF inválido o faltante para la ruta: ${request.method} ${request.url}`);
        throw new BadRequestException('Invalid CSRF token');
      }
      this.logger.debug("CSRF verification successful")
    }

    return next.handle();
  }
}