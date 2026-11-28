import { ExecutionContext, ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { UserRole } from '../../generated/prisma/client';
import { AuthUser } from '../auth-user';
import { RolesGuard } from './roles.guard';

function contextFor(user: AuthUser | undefined): ExecutionContext {
  return {
    getHandler: () => undefined,
    getClass: () => undefined,
    switchToHttp: () => ({ getRequest: () => ({ user }) }),
  } as unknown as ExecutionContext;
}

describe('RolesGuard', () => {
  const reflector = new Reflector();
  const guard = new RolesGuard(reflector);
  const admin: AuthUser = { id: 1, email: 'a@x', role: UserRole.admin };
  const manager: AuthUser = { id: 2, email: 'm@x', role: UserRole.manager };

  const requireRoles = (roles: UserRole[] | undefined) =>
    jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(roles);

  afterEach(() => jest.restoreAllMocks());

  it('sin @Roles deja pasar a cualquier usuario autenticado', () => {
    requireRoles(undefined);
    expect(guard.canActivate(contextFor(manager))).toBe(true);
  });

  it('con @Roles(admin) deja pasar al admin', () => {
    requireRoles([UserRole.admin]);
    expect(guard.canActivate(contextFor(admin))).toBe(true);
  });

  it('con @Roles(admin) rechaza al manager con 403', () => {
    requireRoles([UserRole.admin]);
    expect(() => guard.canActivate(contextFor(manager))).toThrow(ForbiddenException);
  });

  it('nunca autoriza sin usuario (401)', () => {
    requireRoles([UserRole.admin]);
    expect(() => guard.canActivate(contextFor(undefined))).toThrow(UnauthorizedException);
  });
});
