import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { UserRole } from '../../generated/prisma/client';
import { AuthenticatedRequest } from '../auth-user';
import { ROLES_KEY } from '../decorators/roles.decorator';

/**
 * Guard global de roles (corre después de JwtAuthGuard). Los permisos se
 * aplican acá, en la API: ocultar botones en el Front es solo comodidad.
 * Usuario autenticado sin el rol requerido → 403.
 */
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const required = this.reflector.getAllAndOverride<UserRole[] | undefined>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!required || required.length === 0) return true;

    const { user } = context.switchToHttp().getRequest<AuthenticatedRequest>();
    if (!user) {
      // No debería pasar (JwtAuthGuard corre antes), pero nunca se autoriza sin usuario.
      throw new UnauthorizedException('Falta el token de acceso (Authorization: Bearer)');
    }
    if (!required.includes(user.role)) {
      throw new ForbiddenException('No tiene permisos para realizar esta acción');
    }
    return true;
  }
}
