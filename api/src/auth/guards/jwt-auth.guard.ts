import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService, TokenExpiredError } from '@nestjs/jwt';
import { UserRole } from '../../generated/prisma/client';
import { AuthenticatedRequest, AuthUser } from '../auth-user';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator';
import { JwtPayload } from '../jwt-payload';

// El esquema "Bearer" no distingue mayúsculas (RFC 6750); el token es un JWT compacto.
const BEARER_REGEX = /^Bearer +([A-Za-z0-9\-_]+\.[A-Za-z0-9\-_]+\.[A-Za-z0-9\-_]*)$/i;

/**
 * Guard global: exige un JWT válido en todos los endpoints salvo los @Public().
 * El token se lee SOLO del header Authorization: Bearer (nunca del body ni de
 * la URL, donde queda en logs e historiales).
 * La verificación usa el secreto de la API y acepta únicamente HS256
 * (configurado en AuthModule).
 */
@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly jwt: JwtService,
    private readonly reflector: Reflector,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const header = request.headers.authorization;
    if (!header) {
      throw new UnauthorizedException('Falta el token de acceso (Authorization: Bearer)');
    }
    const match = BEARER_REGEX.exec(header);
    if (!match) {
      throw new UnauthorizedException('Token inválido');
    }

    let payload: JwtPayload;
    try {
      payload = await this.jwt.verifyAsync<JwtPayload>(match[1]);
    } catch (error) {
      throw new UnauthorizedException(
        error instanceof TokenExpiredError ? 'El token expiró' : 'Token inválido',
      );
    }

    request.user = toAuthUser(payload);
    return true;
  }
}

/** Valida la forma del payload aunque la firma sea correcta (defensa en profundidad). */
function toAuthUser(payload: JwtPayload): AuthUser {
  const roles = Object.values(UserRole) as string[];
  if (
    !Number.isInteger(payload?.sub) ||
    typeof payload.email !== 'string' ||
    !roles.includes(payload.role)
  ) {
    throw new UnauthorizedException('Token inválido');
  }
  return { id: payload.sub, email: payload.email, role: payload.role };
}
