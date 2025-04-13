// src/main.ts
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import helmet from 'helmet';
import { rateLimit } from 'express-rate-limit';
// import { CsrfInterceptor } from './common/interceptors/csrf.interceptor'; // Ya no se importa aquí
import * as cookieParser from 'cookie-parser'; // Importa cookie-parser
import { LoggingInterceptor } from './common/interceptors/logging.interceptor';
import { TimeoutInterceptor } from './common/interceptors/timeout.interceptor';
import { HttpExceptionFilter } from './common/filters/http-exception.filter';
import { CsrfInterceptor } from './common/interceptors/csrf.interceptor';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  const configService = app.get(ConfigService);
  const port = configService.get<number>('app.port');
  const globalPrefix = configService.get<string>('app.globalPrefix');
  const appUrl = configService.get<string>('app.appUrl');

  if (globalPrefix) {
    app.setGlobalPrefix(globalPrefix);
  }

    // Validación global de DTOs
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

    // CORS
    const corsConfig = configService.get('security.cors');
    app.enableCors(corsConfig);

    // Helmet (encabezados de seguridad)
    app.use(helmet());

    //Throttler
    // const rateLimitConfig = configService.get('security.rateLimit')  // Ya no se necesita obtenerlo así
    app.use(
        rateLimit({
            windowMs: (configService.get('security.rateLimit.ttl') || 60) * 1000, //  Valor por defecto: 60 segundos
            max: configService.get('security.rateLimit.limit') || 100, // Valor por defecto: 100 peticiones
            message:'Too many requests from this IP, please try again later.',
        }),
    );
    app.use(cookieParser()); //  ¡Importante!  Para usar req.cookies
    //app.useGlobalInterceptors(new CsrfInterceptor(configService)); //  QUITAR: No se usa globalmente
    app.useGlobalInterceptors(new LoggingInterceptor());
    app.useGlobalInterceptors(new TimeoutInterceptor());
    app.useGlobalFilters(new HttpExceptionFilter());
    console.log('--- DEBUG ---');
    console.log('app.port:', configService.get('app.port'));
    console.log('app.globalPrefix:', configService.get('app.globalPrefix'));
    console.log('app.appUrl:', configService.get('app.appUrl'));
    console.log('process.env.APP_URL:', process.env.APP_URL);
    console.log('process.env.GLOBAL_PREFIX:', process.env.GLOBAL_PREFIX);
    console.log('--- END DEBUG ---');

  await app.listen(port);
  console.log(`Application is running on: <span class="math-inline">\{appUrl\}</span>{globalPrefix}`);
}
bootstrap();