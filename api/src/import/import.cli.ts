/**
 * Comando de carga inicial:  npm run db:import [-- ruta/al/archivo.csv]
 * Por defecto carga data/productos.csv de la raíz del repo.
 * Es un comando y no un endpoint: no hay forma de dispararlo desde la red.
 */
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { formatSummary } from './import-summary';
import { ImportModule } from './import.module';
import { ImportService } from './import.service';

// Desde src/import o dist/import, tres niveles arriba está la raíz del repo.
const DEFAULT_CSV = resolve(__dirname, '../../../data/productos.csv');

async function main(): Promise<void> {
  const filePath = resolve(process.argv[2] ?? DEFAULT_CSV);
  if (!existsSync(filePath)) {
    throw new Error(`No existe el archivo ${filePath}`);
  }

  const app = await NestFactory.createApplicationContext(ImportModule, {
    logger: ['error', 'warn'],
  });
  try {
    const summary = await app.get(ImportService).importCsv(filePath);
    console.log(formatSummary(summary));
  } finally {
    await app.close();
  }
}

main().catch((error: unknown) => {
  new Logger('db:import').error(
    error instanceof Error ? error.message : String(error),
  );
  process.exit(1);
});
