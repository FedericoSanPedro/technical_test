import type { Request } from 'express';
import { UserRole } from '../generated/prisma/client';

/** Usuario autenticado, tomado del JWT verificado. */
export interface AuthUser {
  id: number;
  email: string;
  role: UserRole;
}

export interface AuthenticatedRequest extends Request {
  user?: AuthUser;
}
