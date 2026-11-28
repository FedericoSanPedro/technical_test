import { SetMetadata } from '@nestjs/common';
import { UserRole } from '../../generated/prisma/client';

export const ROLES_KEY = 'roles';

/** Restringe un endpoint a ciertos roles. Sin @Roles, cualquier usuario autenticado accede. */
export const Roles = (...roles: UserRole[]) => SetMetadata(ROLES_KEY, roles);
