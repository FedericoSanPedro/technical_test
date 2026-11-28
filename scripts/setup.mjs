/**
 * npm run setup (desde la raíz del repo)
 *
 * Crea los archivos de entorno a partir de los ejemplos versionados, SOLO si no
 * existen: nunca pisa un .env que ya tengas. No instala nada ni toca la red.
 *
 *   .env.example        → .env               (base de datos y API)
 *   front/.env.example  → front/.env.local   (URL de la API para el Front)
 */
import { constants, copyFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

const FILES = [
  ['.env.example', '.env'],
  ['front/.env.example', 'front/.env.local'],
];

let failed = false;

for (const [example, target] of FILES) {
  const from = join(root, example);
  const to = join(root, target);

  if (!existsSync(from)) {
    console.error(`✗ No existe ${example}`);
    failed = true;
    continue;
  }
  if (existsSync(to)) {
    console.log(`· ${target} ya existe: no se modifica`);
    continue;
  }
  // COPYFILE_EXCL: falla en vez de pisar si el archivo apareció entre medio.
  copyFileSync(from, to, constants.COPYFILE_EXCL);
  console.log(`✓ ${target} creado a partir de ${example}`);
}

if (failed) process.exit(1);

console.log(`
Siguientes pasos:
  docker compose up -d
  cd api   && npm install && npm run db:import && npm run start:dev
  cd front && npm install && npm run dev        (en otra terminal)`);
