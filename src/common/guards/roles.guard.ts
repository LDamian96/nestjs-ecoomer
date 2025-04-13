// src/common/guards/roles.guard.ts
import { Injectable, CanActivate, ExecutionContext, ForbiddenException, Logger } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ROLES_KEY, Roles } from '../decorators/roles.decorator';
import { Role } from '@prisma/client';


@Injectable()
export class RolesGuard implements CanActivate {
  private readonly logger = new Logger(RolesGuard.name); //  Logger

  constructor(
    private reflector: Reflector,
    ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const requiredRoles = this.reflector.getAllAndOverride<Role[]>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    this.logger.debug(`Roles requeridos: ${JSON.stringify(requiredRoles)}`);

    if (!requiredRoles) {
      return true;
    }

    const request = context.switchToHttp().getRequest();
    const user = request.user;
    this.logger.debug(`Usuario en RolesGuard: ${JSON.stringify(user)}`);

    if (!user) {
      throw new ForbiddenException('User not authenticated');
    }

    //Verifica si el usuario tiene un array de roles.
    if (!Array.isArray(user.roles) || !requiredRoles.some((role) => user.roles.includes(role))) {
      throw new ForbiddenException('Insufficient roles');
    }

    return true;
  }
}