import path from 'node:path';
import { config as loadEnv } from 'dotenv';
import { defineConfig, env } from 'prisma/config';

// El .env vive en la raíz del repo (lo comparten docker-compose y la API).
// Los comandos de Prisma se corren desde api/.
loadEnv({ path: path.resolve(process.cwd(), '..', '.env'), quiet: true });

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
  },
  datasource: {
    url: env('DATABASE_URL'),
  },
});
