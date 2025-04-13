// src/modules/auth/auth.service.ts
import { Injectable, UnauthorizedException, Logger, BadRequestException, ForbiddenException, InternalServerErrorException } from '@nestjs/common';
import { PrismaService } from 'prisma.service';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcrypt';
import { LoginDto } from './dto/login.dto';
import { User, Role } from '@prisma/client'; // Importa Role
import { JwtPayload } from './interfaces/jwt-payload.interface';
import { RegisterUserDto } from './dto/register-user.dto';
import { CreateUserDto } from 'src/users/dto/create-user.dto';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { UserRegisteredEvent } from 'src/common/events/user-registered.event';

@Injectable()
export class AuthService {
    private readonly logger = new Logger(AuthService.name);

    constructor(
        private prisma: PrismaService,
        private jwtService: JwtService,
        private configService: ConfigService,
        private eventEmitter: EventEmitter2// <-- Inyecta EventEmitter2

    ) {}

    async createAdmin(createUserDto: CreateUserDto): Promise<User> {
        this.logger.debug(`Creating admin user: ${JSON.stringify(createUserDto)}`);
    
        // 1. Verificar si YA existe un administrador
        const adminCount = await this.prisma.user.count({
          where: {
            roles: {
              has: Role.ADMIN, //  Busca usuarios que tengan el rol ADMIN
            },
          },
        });
    
        if (adminCount > 0) {
          this.logger.warn('Attempted to create multiple admin users.');
          throw new ForbiddenException('An admin user already exists.'); //  403 Forbidden
        }
    
        // 2. Si no existe un administrador, crear el nuevo usuario con el rol ADMIN
        const hashedPassword = await bcrypt.hash(createUserDto.password, 10);
        const newUser = await this.prisma.user.create({
          data: {
            ...createUserDto, //  Usa el DTO proporcionado (que DEBE incluir el rol)
            password: hashedPassword,
            roles: { set: [Role.ADMIN] }
          },
        });
    
        this.logger.log(`Admin user created with email: ${newUser.email}`);
        delete newUser.password
        return newUser;
      }

    async register(registerDto: RegisterUserDto): Promise<User> {
        this.logger.debug(`Attempting to register user with email: ${registerDto.email}`);

        const existingUser = await this.prisma.user.findUnique({
            where: { email: registerDto.email },
        });

        if (existingUser) {
            this.logger.warn(`Registration failed: User with email ${registerDto.email} already exists`);
            throw new BadRequestException('User with this email already exists');
        }
        const hashedPassword = await bcrypt.hash(registerDto.password, 10);

        // ASIGNAR ROL 'USER' POR DEFECTO:
        const newUser = await this.prisma.user.create({
            data: {
                email: registerDto.email,
                password: hashedPassword,
                firstName: registerDto.firstName,
                lastName: registerDto.lastName,
                roles: { set: [Role.USER] }, //  Asigna el rol USER
            },
        });
        this.logger.log(`Created new user with email: ${registerDto.email}`);
        try {
          const eventPayload = new UserRegisteredEvent({
              id: newUser.id,
              email: newUser.email,
              firstName: newUser.firstName,
              lastName: newUser.lastName,
          });
          this.eventEmitter.emit('user.registered', eventPayload); // Usa 'this.eventEmitter.emit'
          this.logger.log(`Evento user.registered emitido para ${newUser.email}`);
      } catch (eventError) {
          this.logger.error(`Error emitiendo evento user.registered: ${eventError.message}`, eventError.stack);
      }
        delete newUser.password;
        return newUser;
    }

    async login(loginDto: LoginDto): Promise<{ accessToken: string; refreshToken: string; user: Partial<User> }> {
        this.logger.debug(`Attempting login for user: ${loginDto.email}`);
    
        const user = await this.prisma.user.findUnique({
          where: { email: loginDto.email },
          select: {
            id: true,
            password: true,
            email: true,
            firstName: true,
            lastName: true,
            roles: true,
            twoFactorEnabled: true,
          },
        });
    
        if (!user) {
          this.logger.warn(`Login attempt failed: User not found for email ${loginDto.email}`);
          throw new UnauthorizedException('Invalid credentials');
        }
    
        const passwordValid = await bcrypt.compare(loginDto.password, user.password);
    
        if (!passwordValid) {
          this.logger.warn(`Login attempt failed: Invalid password for user ${loginDto.email}`);
          throw new UnauthorizedException('Invalid credentials');
        }
    
        this.logger.debug(`User ${loginDto.email} authenticated successfully.`);
    
        if (user.twoFactorEnabled) {
          this.logger.debug(`2FA enabled for user ${loginDto.email}. Returning partial token.`);
          throw new UnauthorizedException('2FA is enabled for this user');
        }
    
        const payload: JwtPayload = { sub: user.id, email: user.email, roles: user.roles, twoFAEnabled: user.twoFactorEnabled };
    
        // Generar el token de acceso (expiresIn puede ser string o número en segundos)
        const accessToken = this.jwtService.sign(payload, {
          secret: this.configService.get('jwt.JWT_SECRET'),
          expiresIn: this.configService.get('jwt.JWT_EXPIRES_IN'), // '1h', '60s', etc.
        });
    
        this.logger.log(`Generated Access Token for user: ${user.email}`);
    
        // --- CORRECCIÓN AQUÍ ---
        // Generar el refresh token (convertir milisegundos a segundos para expiresIn)
        const refreshTokenExpiresMs = this.configService.get<number>('jwt.JWT_REFRESH_EXPIRES_IN_MS');
        if (!refreshTokenExpiresMs) {
             this.logger.error("JWT_REFRESH_EXPIRES_IN_MS no está configurado!");
             throw new InternalServerErrorException("Error de configuración del servidor.");
        }
        const refreshTokenExpiresInSeconds = Math.floor(refreshTokenExpiresMs / 1000); // Dividir por 1000
    
        const refreshToken = this.jwtService.sign(payload, {
          secret: this.configService.get('jwt.JWT_REFRESH_SECRET'),
          expiresIn: refreshTokenExpiresInSeconds, // <-- Usar el valor en SEGUNDOS
        });
        // --- FIN CORRECCIÓN ---
    
        this.logger.log(`Generated Refresh Token for user: ${user.email}`);
    
        const userWithoutPassword = { ...user };
        delete userWithoutPassword.password;
    
        return { accessToken, refreshToken, user: userWithoutPassword };
      }


    async refreshAccessToken(refreshToken: string): Promise<{ accessToken: string }> {
        this.logger.debug(`Attempting to refresh access token with refresh token: ${refreshToken}`);
        try {
            const refreshSecret = this.configService.get<string>('jwt.refreshSecret');
            const payload = await this.jwtService.verifyAsync(refreshToken, { secret: refreshSecret });

            // Generar un *nuevo* token de acceso
            const accessToken = this.jwtService.sign(
                { sub: payload.sub, email: payload.email, roles: payload.roles },
                {
                    secret: this.configService.get('jwt.secret'),
                    expiresIn: this.configService.get('jwt.expiresIn'),
                }
            );

            this.logger.log(`Refreshed access token for user ID: ${payload.sub}`);
            return { accessToken };

        } catch (error) {
             this.logger.error(`Failed to refresh access token: ${error.message}`);
            throw new UnauthorizedException('Invalid refresh token');
        }
    }

    //  getUserWithRoles (CORREGIDO - Opción 1):
    async getUserWithRoles(userId: string): Promise<User | null> { //Retorna un User, o null
        const user = await this.prisma.user.findUnique({
            where: { id: userId },
            //Ya no se usa el select, porque en la estrategia usamos el objeto completo.
        });
        if(!user){
            return null;
        }
        return user;
    }
}