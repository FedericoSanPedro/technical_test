import { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import request from 'supertest';
import type { App } from 'supertest/types';
import { PrismaService } from '../src/prisma/prisma.service';
import { ProductsService } from '../src/products/products.service';
import { createTestApp, loginAs } from './utils/test-app';

/** Los productos de esta suite usan UPCs con este prefijo y se borran al terminar. */
const TEST_UPC_PREFIX = '99999900';
const upc = (n: number) => `${TEST_UPC_PREFIX}${String(n).padStart(4, '0')}`;
const ISO_UTC = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/;

type FieldErrors = { field: string; message: string }[];
const fields = (body: { errors?: FieldErrors }) => (body.errors ?? []).map((e) => e.field);

describe('Productos: alta, edición y baja (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let admin: string;
  let manager: string;

  const cleanup = () =>
    prisma.product.deleteMany({ where: { upcCode: { startsWith: TEST_UPC_PREFIX } } });

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
    await cleanup();
    admin = await loginAs(app, 'admin');
    manager = await loginAs(app, 'manager');
  });

  afterAll(async () => {
    await cleanup();
    await app.close();
  });

  const http = () => request(app.getHttpServer());
  const post = (body: object, token = admin) =>
    http().post('/products').set('Authorization', `Bearer ${token}`).send(body);
  const patch = (id: number, body: object, token = admin) =>
    http().patch(`/products/${id}`).set('Authorization', `Bearer ${token}`).send(body);
  const del = (id: number, token = admin) =>
    http().delete(`/products/${id}`).set('Authorization', `Bearer ${token}`);
  const getOne = (id: number) =>
    http().get(`/products/${id}`).set('Authorization', `Bearer ${admin}`);

  const valid = (n: number) => ({
    upcCode: upc(n),
    upcDescription: `Producto de prueba ${n}`,
    categoryCode: 'BEB',
    subCategoryCode: 'BEB-JUG',
  });

  describe('POST /products: validaciones', () => {
    it.each(['upcCode', 'categoryCode', 'subCategoryCode'])(
      'sin %s → 400 indicando el campo',
      async (field) => {
        const body: Record<string, unknown> = { ...valid(1) };
        delete body[field];
        const res = await post(body).expect(400);
        expect(res.body.errors).toEqual([{ field, message: `${field} es obligatorio` }]);
      },
    );

    it('body vacío → 400 con los 3 obligatorios', async () => {
      const res = await post({}).expect(400);
      expect(fields(res.body).sort()).toEqual(['categoryCode', 'subCategoryCode', 'upcCode']);
    });

    it.each([
      ['11 dígitos', '10433218194', /11 dígitos/],
      ['letra O', '32871O122691', /no son dígitos/],
      ['notación científica', '4.24E+11', /notación científica/],
    ])('UPC con %s → 400 con el motivo', async (_caso, value, reason) => {
      const res = await post({ ...valid(1), upcCode: value }).expect(400);
      expect(res.body.errors[0]).toMatchObject({ field: 'upcCode', message: expect.stringMatching(reason) });
    });

    it('UPC enviado como número → 400 (se perderían los ceros)', async () => {
      const res = await post({ ...valid(1), upcCode: 10433218194 }).expect(400);
      expect(res.body.errors).toEqual([
        {
          field: 'upcCode',
          message: 'upcCode debe enviarse como texto (como número se perderían los ceros iniciales)',
        },
      ]);
    });

    it('subcategoría de otra categoría (BEB + LAC-LEC) → 400', async () => {
      const res = await post({ ...valid(1), subCategoryCode: 'LAC-LEC' }).expect(400);
      expect(res.body.errors).toEqual([
        {
          field: 'subCategoryCode',
          message: 'La subcategoría LAC-LEC pertenece a la categoría LAC, no a BEB',
        },
      ]);
    });

    it('categoría inexistente → 400 sobre categoryCode', async () => {
      const res = await post({ ...valid(1), categoryCode: 'XXX' }).expect(400);
      expect(fields(res.body)).toEqual(['categoryCode']);
    });

    it.each(['addedBy', 'modifiedBy', 'dateAdded', 'updatedDate', 'id'])(
      'el cliente no puede enviar %s → 400',
      async (field) => {
        const res = await post({ ...valid(1), [field]: 'x' }).expect(400);
        expect(res.body.errors).toEqual([{ field, message: `El campo ${field} no está permitido` }]);
      },
    );

    it('UPC repetido (ya lo usa el Id 9) → 409 con mensaje claro', async () => {
      const res = await post({ ...valid(1), upcCode: '731135748917' }).expect(409);
      expect(res.body).toMatchObject({
        statusCode: 409,
        errors: [{ field: 'upcCode', message: 'Ya existe un producto con el UPC 731135748917 (id 9)' }],
      });
    });
  });

  describe('ciclo completo como admin', () => {
    let id: number;

    it('POST normaliza, asigna auditoría del servidor y devuelve 201', async () => {
      const before = Date.now() - 1000;
      const res = await post({
        upcCode: ` ${upc(1)} `,
        upcDescription: '  Jugo de prueba  ',
        categoryCode: 'beb',
        subCategoryCode: ' beb-jug ',
      }).expect(201);

      id = res.body.id;
      expect(res.body).toMatchObject({
        upcCode: upc(1),
        upcDescription: 'Jugo de prueba',
        categoryCode: 'BEB',
        categoryName: 'Bebidas',
        subCategoryCode: 'BEB-JUG',
        addedBy: 'admin@prueba.local',
        modifiedBy: 'admin@prueba.local',
      });
      expect(res.body.dateAdded).toMatch(ISO_UTC);
      expect(res.body.updatedDate).toBe(res.body.dateAdded);
      expect(Date.parse(res.body.dateAdded)).toBeGreaterThanOrEqual(before);
      expect(id).toBeGreaterThan(111); // la secuencia sigue después de los ids del CSV
    });

    it('GET /products/:id lo devuelve', async () => {
      await getOne(id).expect(200);
    });

    it('PATCH parcial actualiza modifiedBy/updatedDate y conserva el alta', async () => {
      const created = (await getOne(id)).body;
      const res = await patch(id, { upcDescription: 'Descripción editada' }).expect(200);
      expect(res.body).toMatchObject({
        upcDescription: 'Descripción editada',
        upcCode: upc(1),
        addedBy: 'admin@prueba.local',
        modifiedBy: 'admin@prueba.local',
        dateAdded: created.dateAdded,
      });
      expect(Date.parse(res.body.updatedDate)).toBeGreaterThanOrEqual(Date.parse(created.dateAdded));
    });

    it('PATCH con su propio UPC no es conflicto', () => patch(id, { upcCode: upc(1) }).expect(200));

    it('PATCH a un UPC de otro producto → 409', async () => {
      const res = await patch(id, { upcCode: '731135748917' }).expect(409);
      expect(fields(res.body)).toEqual(['upcCode']);
    });

    it('PATCH de subcategoría dentro de la misma categoría → 200', async () => {
      const res = await patch(id, { subCategoryCode: 'BEB-AGU' }).expect(200);
      expect(res.body).toMatchObject({ categoryCode: 'BEB', subCategoryCode: 'BEB-AGU' });
    });

    it('PATCH a una subcategoría de otra categoría sin cambiar la categoría → 400', async () => {
      const res = await patch(id, { subCategoryCode: 'LAC-LEC' }).expect(400);
      expect(fields(res.body)).toEqual(['subCategoryCode']);
    });

    it('PATCH de categoría sin subcategoría → 400', async () => {
      const res = await patch(id, { categoryCode: 'LAC' }).expect(400);
      expect(res.body.errors[0].message).toBe(
        'Al cambiar la categoría hay que indicar también la subcategoría',
      );
    });

    it('PATCH de categoría y subcategoría juntas → 200', async () => {
      const res = await patch(id, { categoryCode: 'LAC', subCategoryCode: 'LAC-LEC' }).expect(200);
      expect(res.body).toMatchObject({ categoryCode: 'LAC', subCategoryCode: 'LAC-LEC' });
    });

    it('PATCH con upcDescription "" la deja sin descripción', async () => {
      const res = await patch(id, { upcDescription: '' }).expect(200);
      expect(res.body.upcDescription).toBeNull();
    });

    it.each([
      ['body vacío', {}],
      ['upcCode null', { upcCode: null }],
      ['categoryCode ""', { categoryCode: '' }],
      ['campo de auditoría', { modifiedBy: 'otro' }],
    ])('PATCH inválido (%s) → 400', (_caso, body) => patch(id, body).expect(400));

    it('DELETE → 204, después GET → 404 y DELETE otra vez → 404', async () => {
      await del(id).expect(204);
      const res = await getOne(id).expect(404);
      expect(res.body.message).toBe(`Producto con id ${id} no encontrado`);
      await del(id).expect(404);
    });

    it('PATCH de un id inexistente → 404', () =>
      patch(999999, { upcDescription: 'x' }).expect(404));
  });

  describe('UPC único garantizado por la base (no solo por la consulta previa)', () => {
    afterEach(() => jest.restoreAllMocks());

    it('10 altas simultáneas con el mismo UPC → exactamente 1 × 201 y 9 × 409', async () => {
      const responses = await Promise.all(
        Array.from({ length: 10 }, () => post(valid(10))),
      );
      const statuses = responses.map((r) => r.status).sort();
      expect(statuses).toEqual([201, ...Array(9).fill(409)]);
      for (const r of responses.filter((r) => r.status === 409)) {
        expect(fields(r.body)).toEqual(['upcCode']);
      }
      expect(await prisma.product.count({ where: { upcCode: upc(10) } })).toBe(1);
    });

    it('si la consulta previa no lo ve (carrera), el UNIQUE de la base responde 409', async () => {
      // Simula que otro request insertó el UPC entre el chequeo y el INSERT.
      jest
        .spyOn(ProductsService.prototype as unknown as { assertUpcAvailable: () => Promise<void> }, 'assertUpcAvailable')
        .mockResolvedValue(undefined);

      const res = await post({ ...valid(11), upcCode: '731135748917' }).expect(409);
      expect(res.body).toMatchObject({
        statusCode: 409,
        errors: [{ field: 'upcCode', message: 'Ya existe un producto con ese upcCode' }],
      });
    });

    it('lo mismo al editar: el UNIQUE frena un PATCH que la consulta previa dejó pasar', async () => {
      const id = (await post(valid(12)).expect(201)).body.id;
      jest
        .spyOn(ProductsService.prototype as unknown as { assertUpcAvailable: () => Promise<void> }, 'assertUpcAvailable')
        .mockResolvedValue(undefined);

      const res = await patch(id, { upcCode: '731135748917' }).expect(409);
      expect(fields(res.body)).toEqual(['upcCode']);
    });
  });

  describe('auditoría tomada del token', () => {
    it('addedBy y modifiedBy son el email del JWT de quien escribe', async () => {
      // Token válido (firmado con el secreto de la API) de otro usuario admin.
      const otherAdmin = await app
        .get(JwtService)
        .signAsync({ sub: 9999, email: 'otro.admin@prueba.local', role: 'admin' });

      const created = await post(valid(20), otherAdmin).expect(201);
      expect(created.body).toMatchObject({
        addedBy: 'otro.admin@prueba.local',
        modifiedBy: 'otro.admin@prueba.local',
      });

      // Otro admin edita: cambia modifiedBy, addedBy se conserva.
      const edited = await patch(created.body.id, { upcDescription: 'editado' }).expect(200);
      expect(edited.body).toMatchObject({
        addedBy: 'otro.admin@prueba.local',
        modifiedBy: 'admin@prueba.local',
      });
    });

    it.each([
      ['addedBy', 21],
      ['modifiedBy', 22],
      ['dateAdded', 23],
      ['updatedDate', 24],
    ])(
      'PATCH con %s enviado por el cliente → 400 y no se modifica nada',
      async (field, n) => {
        const id = (await post(valid(n)).expect(201)).body.id;
        const before = (await getOne(id)).body;

        const res = await patch(id, { upcDescription: 'x', [field]: 'valor-del-cliente' }).expect(400);
        expect(res.body.errors).toEqual([{ field, message: `El campo ${field} no está permitido` }]);
        expect((await getOne(id)).body).toEqual(before);
      },
    );
  });

  describe('permisos: el manager solo puede leer', () => {
    let id: number;

    beforeAll(async () => {
      id = (await post(valid(2)).expect(201)).body.id;
    });

    it('POST como manager → 403', async () => {
      const res = await post(valid(3), manager).expect(403);
      expect(res.body.statusCode).toBe(403);
    });

    it('PATCH como manager → 403 y el producto no cambia', async () => {
      await patch(id, { upcDescription: 'hackeado' }, manager).expect(403);
      expect((await getOne(id)).body.upcDescription).toBe('Producto de prueba 2');
    });

    it('DELETE como manager → 403 y el producto sigue existiendo', async () => {
      await del(id, manager).expect(403);
      await getOne(id).expect(200);
    });

    it('el manager sí puede leer', () =>
      http().get(`/products/${id}`).set('Authorization', `Bearer ${manager}`).expect(200));

    it('sin token, escribir → 401', () => http().post('/products').send(valid(3)).expect(401));
  });
});
