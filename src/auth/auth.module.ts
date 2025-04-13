// src/modules/auth/auth.module.ts
import { Module } from '@nestjs/common';
import { AuthService } from './auth.service';
import { AuthController } from './auth.controller';
import { PassportModule } from '@nestjs/passport';
import { JwtModule, JwtModuleOptions } from '@nestjs/jwt'; // Importa JwtModuleOptions
import { ConfigModule, ConfigService } from '@nestjs/config';
import { PrismaService } from 'prisma.service';
import { TwoFactorAuthService } from './two-factor-auth.service';
import { JwtStrategy } from 'src/common/strategies/jwt.strategy';
import passport from 'passport';

@Module({
  imports: [
    PassportModule.register({ defaultStrategy: 'jwt' }), // Registrar estrategia por defecto (opcional pero buena práctica)
    ConfigModule, // Necesario para ConfigService
    JwtModule.registerAsync({
      imports: [ConfigModule], // Importar ConfigModule para usar ConfigService
      inject: [ConfigService],
      useFactory: async (configService: ConfigService): Promise<JwtModuleOptions> => { // Tipar el retorno
        const secret = configService.get<string>('jwt.JWT_SECRET'); // Usa MAYÚSCULAS aquí si así está en tu .env y config
        const expiresIn = configService.get<string>('jwt.JWT_EXPIRES_IN'); // Usa MAYÚSCULAS aquí
        if (!secret) {
          throw new Error('JWT_SECRET not configured'); // Lanza error si no hay secreto
        }
        return {
          secret: secret,
          signOptions: { expiresIn: expiresIn },
        };
      },
    }),
    // No importes UsersModule aquí si no lo necesitas directamente en este módulo
  ],
  controllers: [AuthController],
  providers: [
    AuthService,
    JwtStrategy, // La estrategia se declara aquí
    TwoFactorAuthService,
    PrismaService,
    // Proveedor personalizado para inyectar las opciones en la estrategia
    {
      provide: 'JWT_OPTIONS', // Token de inyección personalizado
      useFactory: (configService: ConfigService): JwtModuleOptions => ({
        secret: configService.get<string>('jwt.JWT_SECRET'), // Usa MAYÚSCULAS
        signOptions: { expiresIn: configService.get<string>('jwt.JWT_EXPIRES_IN') }, // Usa MAYÚSCULAS
      }),
      inject: [ConfigService],
    },
  ],
  exports: [AuthService, JwtModule, 'JWT_OPTIONS',PassportModule,], //  Exporta AuthService, JwtModule y el token personalizado
})
export class AuthModule {}