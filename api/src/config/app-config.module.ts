import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { validateEnv } from './env.validation';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      cache: true,
      // .env de la raíz del repo (compartido con docker-compose); un api/.env
      // opcional tiene prioridad. Las variables del entorno real ganan siempre.
      envFilePath: ['.env', '../.env'],
      validate: validateEnv,
    }),
  ],
})
export class AppConfigModule {}
