import { UserRole } from '../generated/prisma/client';

/** Contenido del JWT. El rol va incluido para autorizar sin consultar la base. */
export interface JwtPayload {
  /** id del usuario */
  sub: number;
  email: string;
  role: UserRole;
}

/** Único algoritmo aceptado, al firmar y al verificar. */
export const JWT_ALGORITHM = 'HS256' as const;
