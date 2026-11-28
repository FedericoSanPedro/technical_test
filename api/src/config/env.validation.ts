import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import {
  IsInt,
  IsNotEmpty,
  IsString,
  Matches,
  Max,
  Min,
  MinLength,
  validateSync,
} from 'class-validator';

/**
 * Variables de entorno que necesita la API. Se validan al arrancar:
 * si falta alguna o es inválida, la aplicación no levanta.
 */
export class EnvironmentVariables {
  @IsString()
  @Matches(/^postgres(ql)?:\/\//, {
    message: 'DATABASE_URL debe ser una URL postgresql://',
  })
  DATABASE_URL: string;

  @IsInt()
  @Min(1)
  @Max(65535)
  API_PORT: number = 3000;

  /** Orígenes permitidos por CORS, separados por coma. */
  @IsString()
  @IsNotEmpty()
  CORS_ORIGIN: string;

  /** Secreto HS256. Vive solo en la API (nunca en el Front). */
  @IsString()
  @MinLength(16, { message: 'JWT_SECRET debe tener al menos 16 caracteres' })
  JWT_SECRET: string;

  /** Formato de jsonwebtoken: 3600, 15m, 8h, 1d... */
  @IsString()
  @Matches(/^\d+(ms|s|m|h|d|w|y)?$/, {
    message: 'JWT_EXPIRES_IN debe ser un número o una duración como 8h',
  })
  JWT_EXPIRES_IN: string = '8h';

  @IsInt()
  @Min(4)
  @Max(15)
  BCRYPT_ROUNDS: number = 10;
}

export function validateEnv(
  config: Record<string, unknown>,
): EnvironmentVariables {
  const validated = plainToInstance(EnvironmentVariables, config, {
    enableImplicitConversion: true,
  });
  const errors = validateSync(validated, { skipMissingProperties: false });
  if (errors.length > 0) {
    const detail = errors
      .flatMap((e) => Object.values(e.constraints ?? {}))
      .join('; ');
    throw new Error(`Configuración inválida: ${detail}`);
  }
  return validated;
}
