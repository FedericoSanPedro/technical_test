import { UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { hashSync } from 'bcryptjs';
import { EnvironmentVariables } from '../config/env.validation';
import { User, UserRole } from '../generated/prisma/client';
import { UsersService } from '../users/users.service';
import { jwtOptionsFactory } from './auth.module';
import { AuthService, INVALID_CREDENTIALS } from './auth.service';

const SECRET = 'secreto-de-test-de-al-menos-16';

const admin: User = {
  id: 1,
  email: 'admin@prueba.local',
  passwordHash: hashSync('Admin123!', 4),
  role: UserRole.admin,
  createdAt: new Date(),
};

function decode(token: string) {
  const [header, payload] = token
    .split('.')
    .slice(0, 2)
    .map((p) => JSON.parse(Buffer.from(p, 'base64url').toString()));
  return { header, payload };
}

describe('AuthService', () => {
  let service: AuthService;
  let jwt: JwtService;

  beforeEach(async () => {
    const env: Partial<EnvironmentVariables> = {
      JWT_SECRET: SECRET,
      JWT_EXPIRES_IN: '8h',
      BCRYPT_ROUNDS: 4,
    };
    const config = {
      get: (key: keyof EnvironmentVariables) => env[key],
    } as unknown as ConfigService<EnvironmentVariables, true>;
    jwt = new JwtService(jwtOptionsFactory(config));

    const users = {
      findByEmail: (email: string) =>
        Promise.resolve(email.trim().toLowerCase() === admin.email ? admin : null),
    };

    const moduleRef = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: UsersService, useValue: users },
        { provide: JwtService, useValue: jwt },
        { provide: ConfigService, useValue: config },
      ],
    }).compile();
    service = moduleRef.get(AuthService);
  });

  it('con credenciales válidas devuelve un JWT HS256 con el rol y vencimiento', async () => {
    const { accessToken } = await service.login('admin@prueba.local', 'Admin123!');
    const { header, payload } = decode(accessToken);

    expect(header.alg).toBe('HS256');
    expect(payload).toMatchObject({ sub: 1, email: 'admin@prueba.local', role: 'admin' });
    expect(payload.exp - payload.iat).toBe(8 * 60 * 60);
    await expect(jwt.verifyAsync(accessToken)).resolves.toMatchObject({ role: 'admin' });
  });

  it('el email no distingue mayúsculas', async () => {
    await expect(service.login('ADMIN@Prueba.Local', 'Admin123!')).resolves.toHaveProperty(
      'accessToken',
    );
  });

  it.each([
    ['contraseña incorrecta', 'admin@prueba.local', 'otra'],
    ['usuario inexistente', 'nadie@prueba.local', 'Admin123!'],
  ])('%s → 401 con el mismo mensaje genérico', async (_caso, email, password) => {
    const error = await service.login(email, password).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(UnauthorizedException);
    expect((error as UnauthorizedException).message).toBe(INVALID_CREDENTIALS);
  });

  it('un token firmado con otro secreto no verifica', async () => {
    const forged = new JwtService({ secret: 'otro-secreto-cualquiera-123' }).sign({
      sub: 1,
      role: 'admin',
    });
    await expect(jwt.verifyAsync(forged)).rejects.toThrow();
  });

  it('un token con alg "none" no verifica', async () => {
    const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url');
    const none = `${b64({ alg: 'none', typ: 'JWT' })}.${b64({ sub: 1, role: 'admin' })}.`;
    await expect(jwt.verifyAsync(none)).rejects.toThrow();
  });
});
