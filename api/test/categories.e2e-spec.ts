import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types';
import { createTestApp, loginAs } from './utils/test-app';

describe('Categorías (e2e)', () => {
  let app: INestApplication<App>;
  let managerToken: string;

  beforeAll(async () => {
    app = await createTestApp();
    managerToken = await loginAs(app, 'manager');
  });

  afterAll(async () => {
    await app.close();
  });

  const get = (url: string) =>
    request(app.getHttpServer()).get(url).set('Authorization', `Bearer ${managerToken}`);

  it('sin token → 401', () => request(app.getHttpServer()).get('/categories').expect(401));

  it('GET /categories devuelve las 5 categorías con código y nombre', async () => {
    const res = await get('/categories').expect(200);
    expect(res.body).toHaveLength(5);
    expect(res.body).toContainEqual({ code: 'BEB', name: 'Bebidas' });
    expect(res.body.map((c: { code: string }) => c.code).sort()).toEqual([
      'BEB',
      'LAC',
      'LIM',
      'PAN',
      'SNK',
    ]);
  });

  it('GET /categories/BEB/subcategories devuelve solo las de BEB', async () => {
    const res = await get('/categories/BEB/subcategories').expect(200);
    expect(res.body).toHaveLength(4);
    expect(res.body).toContainEqual({ code: 'BEB-JUG', name: 'Jugos y néctares', categoryCode: 'BEB' });
    expect(res.body.every((s: { categoryCode: string }) => s.categoryCode === 'BEB')).toBe(true);
  });

  it('acepta el código en minúsculas', async () => {
    const res = await get('/categories/lac/subcategories').expect(200);
    expect(res.body).toHaveLength(3);
  });

  it('categoría inexistente → 404 con mensaje claro', async () => {
    const res = await get('/categories/XXX/subcategories').expect(404);
    expect(res.body).toMatchObject({ statusCode: 404, message: 'La categoría XXX no existe' });
  });
});
