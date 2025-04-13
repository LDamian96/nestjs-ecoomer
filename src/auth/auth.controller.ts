// src/modules/auth/auth.controller.ts
import { Controller, Post, Body, Res, UseGuards, Get, Req, Logger, InternalServerErrorException } from '@nestjs/common';
import { AuthService } from './auth.service';
import { LoginDto } from './dto/login.dto';
import { Public } from 'src/common/decorators/public.decorator';
import { Response } from 'express';
import { TwoFactorAuthService } from './two-factor-auth.service';
import { TwoFactorAuthDto } from './dto/two-factor-auth.dto';
import { JwtAuthGuard } from 'src/common/guards/jwt-auth.guard';
import { CurrentUser } from 'src/common/decorators/current-user.decorator';
import { Role, User } from '@prisma/client';
import { RegisterUserDto } from './dto/register-user.dto';
import { RolesGuard } from 'src/common/guards/roles.guard';
import { Roles } from 'src/common/decorators/roles.decorator';
import { CreateUserDto } from 'src/users/dto/create-user.dto';
import { randomBytes } from 'crypto'; // Importa randomBytes
import { ConfigService } from '@nestjs/config'; // Importa ConfigService


@Controller('auth')
export class AuthController {
  private readonly logger = new Logger(AuthController.name); // Logger

  constructor(
    private readonly authService: AuthService,
    private readonly twoFactorAuthService: TwoFactorAuthService,
    private readonly configService: ConfigService, // Inyecta ConfigService

  ) {}

  @Public()
  @Post('register')
  async register(@Body() registerDto: RegisterUserDto) {
    return this.authService.register(registerDto);
  }

  @Public()
  @Post('login')
  async login(@Body() loginDto: LoginDto, @Res({ passthrough: true }) response: Response) {
      this.logger.debug(`Login attempt for: ${loginDto.email}`);
      const { accessToken, refreshToken, user } = await this.authService.login(loginDto);

      // --- Cookie Access Token ---
      response.cookie('access_token', accessToken, {
          httpOnly: true,
          secure: this.configService.get<string>('app.NODE_ENV') === 'production',
          sameSite: 'strict',
          path: '/',
      });

      // --- Cookie Refresh Token ---
      const refreshTokenExpiresMs = this.configService.get<number>('jwt.JWT_REFRESH_EXPIRES_IN_MS');

      // --- LOG DE DEPURACIÓN ---
      this.logger.debug(`Refresh token expiration (ms): ${refreshTokenExpiresMs}, Type: ${typeof refreshTokenExpiresMs}`);
      // --- FIN LOG DE DEPURACIÓN ---

      if (!refreshTokenExpiresMs || typeof refreshTokenExpiresMs !== 'number' || refreshTokenExpiresMs <= 0) {
          this.logger.error("Configuración inválida o faltante para JWT_REFRESH_EXPIRES_IN_MS!");
          throw new InternalServerErrorException("Error de configuración del servidor [JWT Refresh Exp].");
      }

      // Calcula la fecha de expiración
      const expiresDate = new Date(Date.now() + refreshTokenExpiresMs);
      this.logger.debug(`Calculated expires Date object: ${expiresDate.toISOString()}`); // Log de la fecha calculada

      response.cookie('refresh_token', refreshToken, {
          httpOnly: true,
          secure: this.configService.get<string>('app.NODE_ENV') === 'production',
          sameSite: 'strict',
          path: '/',
          expires: expiresDate, // Usa el objeto Date calculado
      });

      // --- Cookie CSRF Token ---
      const csrfCookieName = this.configService.get('security.csrf.cookieName') || '_csrf';
      const csrfToken = randomBytes(64).toString('base64');
      this.logger.debug(`Setting CSRF token during login: ${csrfToken}`);
      response.cookie(csrfCookieName, csrfToken, {
          httpOnly: true,
          secure: this.configService.get<string>('app.NODE_ENV') === 'production',
          sameSite: 'strict',
          path: '/',
      });

      this.logger.log(`User ${user.email} logged in successfully`);
      return { message: 'Login successful', user, csrfToken };
  }
 

  @Public() //Debe ser publico, ya que el usuario debe refrescar el token sin estar autenticado.
  @Post('refresh')
    async refresh(@Body('refreshToken') refreshToken: string) { //Recibe el token en el body
        return this.authService.refreshAccessToken(refreshToken);
    }

     // --------- 2FA ---------
    @Post('2fa/generate')
    @UseGuards(JwtAuthGuard) // Protegido con JWT
    async generateTwoFactorSecret(@CurrentUser() user: User) {
    return this.twoFactorAuthService.generateTwoFactorSecret(user);
    }

    @Post('2fa/verify')
    @UseGuards(JwtAuthGuard) // Protegido con JWT
    async verifyTwoFactorToken(
    @CurrentUser() user: User,
    @Body() twoFactorAuthDto: TwoFactorAuthDto, // DTO con el código 2FA
    ) {
    return this.twoFactorAuthService.verifyTwoFactorToken(user, twoFactorAuthDto.code);
    }

    @Post('2fa/disable') //Deshabilitar el 2fa
    @UseGuards(JwtAuthGuard)
    async disableTwoFactor(@CurrentUser() user: User) {
    return this.twoFactorAuthService.disableTwoFactor(user)
    }
    @Post('admin')
    @UseGuards(JwtAuthGuard, RolesGuard) //  Protegido por JWT y RolesGuard
    @Roles(Role.ADMIN) //  Solo los administradores pueden acceder
    async createAdmin(@Body() createUserDto: CreateUserDto) {
      return this.authService.createAdmin(createUserDto); //  Llama a un método específico en el servicio
    }
}