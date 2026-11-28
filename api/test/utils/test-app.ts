import { INestApplication, Type } from '@nestjs/common';
import { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types';
import { AppModule } from '../../src/app.module';
import { setupApp } from '../../src/app.setup';

/**
 * Levanta la app real (mismo AppModule y misma configuración HTTP que main.ts)
 * contra la base del docker-compose. Requiere la carga inicial (`npm run db:import`).
 */
export async function createTestApp(
  extraControllers: Type[] = [],
): Promise<INestApplication<App>> {
  const moduleRef = await Test.createTestingModule({
    imports: [AppModule],
    controllers: extraControllers,
  }).compile();
  const app = moduleRef.createNestApplication<NestExpressApplication>();
  setupApp(app);
  await app.init();
  return app as INestApplication<App>;
}

export const CREDENTIALS = {
  admin: { email: 'admin@prueba.local', password: 'Admin123!' },
  manager: { email: 'manager@prueba.local', password: 'Manager123!' },
} as const;

export async function loginAs(
  app: INestApplication<App>,
  role: keyof typeof CREDENTIALS,
): Promise<string> {
  const res = await request(app.getHttpServer())
    .post('/auth/login')
    .send(CREDENTIALS[role])
    .expect(200);
  return res.body.accessToken as string;
}
