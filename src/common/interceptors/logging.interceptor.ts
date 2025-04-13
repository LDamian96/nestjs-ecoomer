// src/common/interceptors/logging.interceptor.ts
import { Injectable, NestInterceptor, ExecutionContext, CallHandler, Logger } from '@nestjs/common';
import { Observable } from 'rxjs';
import { tap } from 'rxjs/operators';

@Injectable()
export class LoggingInterceptor implements NestInterceptor {
  private readonly logger = new Logger(LoggingInterceptor.name); // Usa el logger de NestJS

  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const now = Date.now();
    const request = context.switchToHttp().getRequest();
    const method = request.method;
    const url = request.url;

    // Registra la solicitud entrante
    this.logger.log(`[REQ] ${method} ${url} - ${request.ip}`);

    return next
      .handle()
      .pipe(
        tap((data) => {
          // Registra la respuesta saliente y el tiempo de respuesta
          const response = context.switchToHttp().getResponse();
          const statusCode = response.statusCode;
          const duration = Date.now() - now;

          this.logger.log(
            `[RES] ${method} ${url} ${statusCode} - ${duration}ms`,
          );
          // Opcional: Registrar el cuerpo de la respuesta (¡con cuidado de la información sensible!)
          // this.logger.debug(`Response body: ${JSON.stringify(data)}`);
        }),
      );
  }
}