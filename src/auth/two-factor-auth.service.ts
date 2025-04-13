// src/modules/auth/two-factor-auth.service.ts
import { Injectable, BadRequestException, Logger } from '@nestjs/common';
import { PrismaService } from 'prisma.service'; // Asegúrate de que la ruta sea correcta
import { authenticator } from 'otplib';
import * as qrcode from 'qrcode';
import { User } from '@prisma/client';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class TwoFactorAuthService {
    private readonly logger = new Logger(TwoFactorAuthService.name);
    constructor(private prisma: PrismaService, private configService: ConfigService) {}

    async generateTwoFactorSecret(user: User): Promise<{ secret: string; qrCodeUrl: string }> {
        // Generar un secreto único para el usuario
        const secret = authenticator.generateSecret();
        this.logger.debug(`Generated 2FA secret for user ${user.email}: ${secret}`);

        // Generar la URL para el código QR (usando el secreto y el nombre de la app)
        const appName = this.configService.get<string>('app.twoFactorAppName');
        const otpauthUrl = authenticator.keyuri(user.email, appName, secret);
        this.logger.debug(`Generated 2FA OTP auth URL for user ${user.email}: ${otpauthUrl}`);

        // Guardar el secreto en la base de datos (asociado al usuario)
        await this.prisma.user.update({
            where: { id: user.id },
            data: { twoFactorSecret: secret, twoFactorEnabled: true }, //Habilitar el 2fa una vez generado el secreto.
        });

        // Generar el código QR como una URL de datos (data URL)
        const qrCodeUrl = await qrcode.toDataURL(otpauthUrl);
        this.logger.debug(`Generated 2FA QR code URL for user ${user.email}`);

        return { secret, qrCodeUrl };
    }

    async verifyTwoFactorToken(user: User, token: string): Promise<boolean> {
        // Recuperar el secreto del usuario de la base de datos
        const userWithSecret = await this.prisma.user.findUnique({
            where: { id: user.id },
            select: { twoFactorSecret: true, twoFactorEnabled: true },
        });

        if (!userWithSecret || !userWithSecret.twoFactorSecret) {
            this.logger.warn(`2FA verification failed for user ${user.email}: 2FA not enabled or secret not found.`);
            throw new BadRequestException('2FA is not enabled for this user');
        }
        //Si esta deshabilitado
        if(!userWithSecret.twoFactorEnabled){
            this.logger.warn(`2FA verification failed for user ${user.email}: 2FA disabled`);
            throw new BadRequestException('2FA is disabled for this user');
        }

        // Verificar el token usando el secreto y la biblioteca otplib
        const isValid = authenticator.verify({ token, secret: userWithSecret.twoFactorSecret });

        if (!isValid) {
            this.logger.warn(`2FA verification failed for user ${user.email}: Invalid token`);
        } else {
            this.logger.debug(`2FA verification successful for user ${user.email}`);
        }

        return isValid;
    }
    async disableTwoFactor(user: User): Promise<User> {
        this.logger.debug(`Disabling 2FA for user ${user.email}`);
        return this.prisma.user.update({
          where: { id: user.id },
          data: { twoFactorEnabled: false, twoFactorSecret: null },
        });
    }
}