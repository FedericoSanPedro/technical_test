import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  // En el paso 4 el puerto pasa a leerse de la configuración validada.
  await app.listen(process.env.API_PORT ?? 3000);
}
void bootstrap();
