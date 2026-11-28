import { NestExpressApplication } from '@nestjs/platform-express';
import { ConfigService } from '@nestjs/config';
import { EnvironmentVariables } from './config/env.validation';

/**
 * Configuración HTTP de la aplicación. Se usa en main.ts y en los tests e2e,
 * así ambos levantan la API igual. (El ValidationPipe y el filtro global se
 * registran como providers en AppModule.)
 */
export function setupApp(app: NestExpressApplication): void {
  const config = app.get(ConfigService<EnvironmentVariables, true>);

  // CORS restringido a los orígenes configurados (el Front), no a cualquiera.
  const origins = config
    .get('CORS_ORIGIN', { infer: true })
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);

  app.enableCors({
    origin: origins,
    methods: ['GET', 'POST', 'PATCH', 'DELETE'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    // El token va en el header Authorization, no en cookies.
    credentials: false,
    maxAge: 600,
  });

  // No anunciar la tecnología del servidor.
  app.disable('x-powered-by');
}
