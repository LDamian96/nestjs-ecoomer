// src/common/config/app.config.ts
//Este archivo ya no tendra la responsabilidad de aplicar CsrfInterceptor
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { HttpExceptionFilter } from '../filters/http-exception.filter';
import { LoggingInterceptor } from '../interceptors/logging.interceptor';
import { TimeoutInterceptor } from '../interceptors/timeout.interceptor';
//import { CsrfInterceptor } from '../interceptors/csrf.interceptor'; // Ya no se importa aquí
import helmet from 'helmet';
import { rateLimit } from 'express-rate-limit';
import { ConfigService } from '@nestjs/config';

export function configureApp(app: INestApplication) {
  const configService = app.get(ConfigService);

  // Global Prefix
  const globalPrefix = configService.get<string>('app.globalPrefix');
  if (globalPrefix) {
    app.setGlobalPrefix(globalPrefix);
  }

  // CORS
    const corsConfig = configService.get('security.cors');
    app.enableCors(corsConfig);

  // Security Middlewares
  app.use(helmet());

    // Rate Limiting
    const rateLimitConfig = configService.get('security.rateLimit')
    app.use(
        rateLimit({
            windowMs: rateLimitConfig.ttl * 1000, //  milisegundos
            max: rateLimitConfig.limit, //  peticiones por IP en la ventana de tiempo
            message:'Too many requests from this IP, please try again later.', // Mensaje personalizado
        }),
    );

  // Global Interceptors
  app.useGlobalInterceptors(new LoggingInterceptor());
  app.useGlobalInterceptors(new TimeoutInterceptor());
  // app.useGlobalInterceptors(new CsrfInterceptor(configService)); //  ¡ELIMINADO!

  // Global Filters
  app.useGlobalFilters(new HttpExceptionFilter());

  // Global Pipes
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: {
        enableImplicitConversion: true,
      },
    }),
  );
}