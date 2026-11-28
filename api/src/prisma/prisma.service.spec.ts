import { ConfigService } from '@nestjs/config';
import { PrismaService } from './prisma.service';
import { EnvironmentVariables } from '../config/env.validation';

// Verifica que el cliente de Prisma 7 (ESM) se carga bien desde este
// proyecto CommonJS bajo Jest. No abre conexión a la base.
describe('PrismaService', () => {
  it('se instancia con el adapter de PostgreSQL', () => {
    const config = {
      get: () => 'postgresql://u:p@localhost:5432/db',
    } as unknown as ConfigService<EnvironmentVariables, true>;

    // PrismaClient 7 devuelve un objeto envuelto desde su constructor, por eso
    // no se usa toBeInstanceOf: se verifica que exponga la API del cliente.
    const prisma = new PrismaService(config);
    expect(typeof prisma.$connect).toBe('function');
    expect(typeof prisma.$queryRaw).toBe('function');
    expect(typeof prisma.onModuleInit).toBe('function');
  });
});
