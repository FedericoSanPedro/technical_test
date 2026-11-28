import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types';
import { createTestApp, loginAs } from './utils/test-app';

const ISO_UTC = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/;

describe('Productos: listado y detalle (e2e)', () => {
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

  it('sin token → 401', () => request(app.getHttpServer()).get('/products').expect(401));

  describe('GET /products', () => {
    it('sin parámetros devuelve TODOS los productos, con el total', async () => {
      const res = await get('/products').expect(200);
      expect(res.body.total).toBeGreaterThanOrEqual(107);
      expect(res.body.data).toHaveLength(res.body.total);
      expect(res.body).toMatchObject({ page: 1, pageSize: res.body.total });
    });

    it('con solo page usa pageSize 20', async () => {
      const res = await get('/products?page=1').expect(200);
      expect(res.body).toMatchObject({ page: 1, pageSize: 20 });
      expect(res.body.data).toHaveLength(20);
    });

    it('con solo pageSize usa page 1', async () => {
      const res = await get('/products?pageSize=7').expect(200);
      expect(res.body).toMatchObject({ page: 1, pageSize: 7 });
      expect(res.body.data).toHaveLength(7);
    });

    it('la última página trae el resto', async () => {
      const all = (await get('/products').expect(200)).body.total as number;
      const res = await get(`/products?page=2&pageSize=100`).expect(200);
      expect(res.body.data).toHaveLength(all - 100);
    });

    it('cada item tiene los campos del listado, con fechas ISO UTC', async () => {
      const res = await get('/products?pageSize=1').expect(200);
      const [item] = res.body.data;
      expect(Object.keys(item).sort()).toEqual(
        [
          'addedBy',
          'categoryCode',
          'categoryName',
          'dateAdded',
          'id',
          'modifiedBy',
          'subCategoryCode',
          'subCategoryName',
          'upcCode',
          'upcDescription',
          'updatedDate',
        ].sort(),
      );
      expect(item.dateAdded).toMatch(ISO_UTC);
      expect(item.updatedDate).toMatch(ISO_UTC);
    });

    it('respeta page y pageSize, ordenado por id', async () => {
      const p1 = await get('/products?page=1&pageSize=5').expect(200);
      const p2 = await get('/products?page=2&pageSize=5').expect(200);
      const ids = [...p1.body.data, ...p2.body.data].map((p: { id: number }) => p.id);
      expect(ids).toEqual([...ids].sort((a, b) => a - b));
      expect(new Set(ids).size).toBe(10);
    });

    it.each([
      ['page=0', 'page'],
      ['page=abc', 'page'],
      ['pageSize=101', 'pageSize'],
      ['pageSize=0', 'pageSize'],
    ])('?%s → 400 indicando %s', async (qs, field) => {
      const res = await get(`/products?${qs}`).expect(400);
      expect(res.body.errors.map((e: { field: string }) => e.field)).toContain(field);
    });

    it('un parámetro desconocido → 400', () => get('/products?foo=1').expect(400));
  });

  describe('GET /products/:id', () => {
    it('devuelve el detalle, con el UPC como texto y su cero inicial', async () => {
      const res = await get('/products/102').expect(200);
      expect(res.body).toMatchObject({
        id: 102,
        upcCode: '010433218194',
        upcDescription: 'Agua Mineral 1.5L',
        categoryCode: 'BEB',
        categoryName: 'Bebidas',
        subCategoryCode: 'BEB-AGU',
        subCategoryName: 'Aguas',
        dateAdded: '2026-03-10T15:20:00Z',
        updatedDate: '2026-04-02T18:45:00Z',
      });
    });

    it('id inexistente → 404 con mensaje claro', async () => {
      const res = await get('/products/999999').expect(404);
      expect(res.body.message).toBe('Producto con id 999999 no encontrado');
    });

    it.each(['abc', '0', '99999999999'])('id inválido "%s" → 400', async (id) => {
      const res = await get(`/products/${id}`).expect(400);
      expect(res.body.errors).toEqual([{ field: 'id', message: 'id debe ser un entero positivo' }]);
    });
  });
});
