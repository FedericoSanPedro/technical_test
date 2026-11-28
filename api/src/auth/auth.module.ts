import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule, JwtModuleOptions, JwtSignOptions } from '@nestjs/jwt';
import { EnvironmentVariables } from '../config/env.validation';
import { UsersModule } from '../users/users.module';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
import { RolesGuard } from './guards/roles.guard';
import { JWT_ALGORITHM } from './jwt-payload';

/**
 * El secreto viene SOLO de la configuración de la API (JWT_SECRET). Nunca se
 * recibe del cliente: si la API firmara con un secreto enviado en un header,
 * cualquiera podría fabricar tokens válidos.
 */
export function jwtOptionsFactory(
  config: ConfigService<EnvironmentVariables, true>,
): JwtModuleOptions {
  const expiresIn = config.get('JWT_EXPIRES_IN', { infer: true });
  return {
    secret: config.get('JWT_SECRET', { infer: true }),
    signOptions: {
      algorithm: JWT_ALGORITHM,
      // "3600" se interpreta como segundos; "8h", "15m"... como duración.
      // El formato ya se validó al arrancar (env.validation): el cast es seguro.
      expiresIn: (/^\d+$/.test(expiresIn)
        ? Number(expiresIn)
        : expiresIn) as JwtSignOptions['expiresIn'],
    },
    // Solo HS256: un token con otro algoritmo (o "none") se rechaza.
    verifyOptions: { algorithms: [JWT_ALGORITHM] },
  };
}

@Module({
  imports: [
    UsersModule,
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: jwtOptionsFactory,
    }),
  ],
  controllers: [AuthController],
  providers: [
    AuthService,
    // Globales y en este orden: primero autenticación (401), después rol (403).
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
  ],
  exports: [JwtModule],
})
export class AuthModule {}
