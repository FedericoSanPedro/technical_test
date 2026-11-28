/**
 * e2e de autenticación y roles contra la app real (base del docker-compose con
 * la carga inicial hecha: `npm run db:import`).
 * Usa un controller de prueba que existe solo en este archivo.
 */
import { Body, Controller, Get, INestApplication, Post } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { setupApp } from '../src/app.setup';
import type { AuthUser } from '../src/auth/auth-user';
import { CurrentUser } from '../src/auth/decorators/current-user.decorator';
import { Public } from '../src/auth/decorators/public.decorator';
import { Roles } from '../src/auth/decorators/roles.decorator';
import { UserRole } from '../src/generated/prisma/client';

@Controller('probe')
class ProbeController {
  @Public()
  @Get('public')
  open() {
    return { ok: true };
  }

  @Get('me')
  me(@CurrentUser() user: AuthUser) {
    return user;
  }

  @Roles(UserRole.admin)
  @Post()
  write(@Body() body: unknown) {
    return { written: body };
  }
}

describe('Autenticación y roles (e2e)', () => {
  let app: INestApplication<App>;
  let jwt: JwtService;
  let adminToken: string;
  let managerToken: string;

  const login = async (email: string, password: string) =>
    (await request(app.getHttpServer()).post('/auth/login').send({ email, password }).expect(200))
      .body.accessToken as string;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
      controllers: [ProbeController],
    }).compile();
    app = moduleRef.createNestApplication<NestExpressApplication>();
    setupApp(app as NestExpressApplication);
    await app.init();

    jwt = app.get(JwtService);
    adminToken = await login('admin@prueba.local', 'Admin123!');
    managerToken = await login('manager@prueba.local', 'Manager123!');
  });

  afterAll(async () => {
    await app.close();
  });

  const http = () => request(app.getHttpServer());

  describe('401 sin token o con token inválido', () => {
    it('un endpoint @Public no pide token', () => http().get('/probe/public').expect(200));

    it('sin header Authorization → 401', async () => {
      const res = await http().get('/probe/me').expect(401);
      expect(res.body).toMatchObject({
        statusCode: 401,
        message: 'Falta el token de acceso (Authorization: Bearer)',
      });
    });

    it('token con firma de otro secreto → 401', async () => {
      const forged = new JwtService({ secret: 'secreto-del-atacante-1234' }).sign({
        sub: 1,
        email: 'admin@prueba.local',
        role: 'admin',
      });
      await http().get('/probe/me').set('Authorization', `Bearer ${forged}`).expect(401);
    });

    it('token con alg "none" → 401', async () => {
      const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url');
      const none = `${b64({ alg: 'none', typ: 'JWT' })}.${b64({ sub: 1, email: 'a', role: 'admin' })}.`;
      await http().get('/probe/me').set('Authorization', `Bearer ${none}`).expect(401);
    });

    it('token vencido → 401 "El token expiró"', async () => {
      const expired = await jwt.signAsync(
        { sub: 1, email: 'admin@prueba.local', role: 'admin' },
        { expiresIn: -10 },
      );
      const res = await http()
        .get('/probe/me')
        .set('Authorization', `Bearer ${expired}`)
        .expect(401);
      expect(res.body.message).toBe('El token expiró');
    });

    it('firma válida pero payload con rol inexistente → 401', async () => {
      const weird = await jwt.signAsync({ sub: 1, email: 'x', role: 'superadmin' });
      await http().get('/probe/me').set('Authorization', `Bearer ${weird}`).expect(401);
    });

    it('esquema distinto de Bearer → 401', () =>
      http().get('/probe/me').set('Authorization', `Basic ${adminToken}`).expect(401));

    it('el token en el body NO autentica (solo vale el header) → 401', () =>
      http().post('/probe').send({ accessToken: adminToken }).expect(401));
  });

  describe('con token válido', () => {
    it('expone el usuario autenticado (para la auditoría)', async () => {
      const res = await http()
        .get('/probe/me')
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);
      expect(res.body).toEqual({ id: expect.any(Number), email: 'admin@prueba.local', role: 'admin' });
    });

    it('acepta el esquema "bearer" en minúsculas', () =>
      http().get('/probe/me').set('Authorization', `bearer ${managerToken}`).expect(200));
  });

  describe('403 por rol', () => {
    it('el manager puede leer', () =>
      http().get('/probe/me').set('Authorization', `Bearer ${managerToken}`).expect(200));

    it('el manager NO puede escribir → 403', async () => {
      const res = await http()
        .post('/probe')
        .set('Authorization', `Bearer ${managerToken}`)
        .send({ a: 1 })
        .expect(403);
      expect(res.body).toMatchObject({ statusCode: 403, error: 'Forbidden' });
    });

    it('el admin puede escribir', () =>
      http().post('/probe').set('Authorization', `Bearer ${adminToken}`).send({ a: 1 }).expect(201));
  });
});
