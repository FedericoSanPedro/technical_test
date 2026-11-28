import {
  ArgumentsHost,
  BadRequestException,
  InternalServerErrorException,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '../../generated/prisma/client';
import { AllExceptionsFilter } from './all-exceptions.filter';

/** Host HTTP falso que captura el status y el body enviados. */
function mockHost() {
  const sent: { status?: number; body?: Record<string, unknown> } = {};
  const res = {
    status(code: number) {
      sent.status = code;
      return this;
    },
    json(body: Record<string, unknown>) {
      sent.body = body;
      return this;
    },
  };
  const host = {
    switchToHttp: () => ({
      getRequest: () => ({ method: 'POST', url: '/products' }),
      getResponse: () => res,
    }),
  } as unknown as ArgumentsHost;
  return { host, sent };
}

/** Error de Prisma con el `meta` que devuelve el adapter pg (observado en la base real). */
function prismaError(code: string, cause: Record<string, unknown>) {
  return new Prisma.PrismaClientKnownRequestError('mensaje técnico con SQL', {
    code,
    clientVersion: '7.10.1',
    meta: { modelName: 'Product', driverAdapterError: { name: 'DriverAdapterError', cause } },
  });
}

describe('AllExceptionsFilter', () => {
  const filter = new AllExceptionsFilter();
  let logSpy: jest.SpyInstance;

  beforeEach(() => {
    logSpy = jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
  });
  afterEach(() => logSpy.mockRestore());

  it('respeta las HttpException con formato uniforme', () => {
    const { host, sent } = mockHost();
    filter.catch(new NotFoundException('Producto con id 5 no encontrado'), host);

    expect(sent.status).toBe(404);
    expect(sent.body).toMatchObject({
      statusCode: 404,
      error: 'Not Found',
      message: 'Producto con id 5 no encontrado',
      path: '/products',
    });
    expect(sent.body!.timestamp).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/);
    expect(sent.body).not.toHaveProperty('errors');
  });

  it('conserva los errores por campo de un 400', () => {
    const { host, sent } = mockHost();
    filter.catch(
      new BadRequestException({
        message: 'Datos inválidos',
        errors: [{ field: 'upcCode', message: 'upcCode es obligatorio' }],
      }),
      host,
    );
    expect(sent.status).toBe(400);
    expect(sent.body!.errors).toEqual([{ field: 'upcCode', message: 'upcCode es obligatorio' }]);
  });

  it('convierte el UNIQUE del UPC (P2002) en 409 indicando el campo', () => {
    const { host, sent } = mockHost();
    filter.catch(
      prismaError('P2002', {
        originalCode: '23505',
        kind: 'UniqueConstraintViolation',
        constraint: { index: 'products_upc_code_key' },
      }),
      host,
    );
    expect(sent.status).toBe(409);
    expect(sent.body!.errors).toEqual([
      { field: 'upcCode', message: 'Ya existe un producto con ese upcCode' },
    ]);
  });

  it('convierte un CHECK violado (P2039 / 23514) en 400 sin exponer la fila', () => {
    const { host, sent } = mockHost();
    filter.catch(
      prismaError('P2039', {
        originalCode: '23514',
        originalMessage:
          'new row for relation "products" violates check constraint "products_upc_code_format_chk"',
        detail: 'Failing row contains (114, ABC, ...)',
      }),
      host,
    );
    expect(sent.status).toBe(400);
    expect(sent.body!.errors).toEqual([
      { field: 'upcCode', message: 'upcCode debe tener exactamente 12 dígitos' },
    ]);
    expect(JSON.stringify(sent.body)).not.toContain('Failing row');
  });

  it('convierte P2025 (registro inexistente) en 404', () => {
    const { host, sent } = mockHost();
    filter.catch(
      new Prisma.PrismaClientKnownRequestError('x', { code: 'P2025', clientVersion: '7.10.1' }),
      host,
    );
    expect(sent.status).toBe(404);
  });

  it('un error inesperado da 500 genérico y el detalle solo va al log', () => {
    const { host, sent } = mockHost();
    filter.catch(new Error('connect ECONNREFUSED 127.0.0.1:5433 password=secreto'), host);

    expect(sent.status).toBe(500);
    expect(sent.body!.message).toBe('Error interno del servidor');
    expect(JSON.stringify(sent.body)).not.toMatch(/ECONNREFUSED|secreto/);
    expect(logSpy).toHaveBeenCalledWith(
      'POST /products → 500',
      expect.stringContaining('ECONNREFUSED'),
    );
  });

  it('una HttpException 5xx también oculta su mensaje', () => {
    const { host, sent } = mockHost();
    filter.catch(new InternalServerErrorException('detalle interno'), host);
    expect(sent.body!.message).toBe('Error interno del servidor');
  });
});
