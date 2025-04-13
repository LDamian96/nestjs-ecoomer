import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { JwtPayload } from 'src/auth/interfaces/jwt-payload.interface';

    export const CurrentUser = createParamDecorator(
    (data: unknown, context: ExecutionContext): JwtPayload | null => { //  Devuelve JwtPayload o null
        const request = context.switchToHttp().getRequest();
        return request.user ?? null; //  Devuelve el payload (que ya es la información del usuario)
    },
    );