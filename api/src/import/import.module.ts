import { Module } from '@nestjs/common';
import { AppConfigModule } from '../config/app-config.module';
import { PrismaModule } from '../prisma/prisma.module';
import { ImportService } from './import.service';

/**
 * Módulo standalone para el comando de carga. No se importa en AppModule:
 * la carga no se expone como endpoint (se corre con `npm run db:import`).
 */
@Module({
  imports: [AppConfigModule, PrismaModule],
  providers: [ImportService],
})
export class ImportModule {}
