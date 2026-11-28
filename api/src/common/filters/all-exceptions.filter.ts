import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { STATUS_CODES } from 'node:http';
import type { Request, Response } from 'express';
import { Prisma } from '../../generated/prisma/client';
import { ApiErrorBody, FieldError } from '../errors/api-error';
import { formatIsoUtc } from '../utils/iso-date';

/**
 * Restricciones de la base → campo de la API. Prisma 7 con driver adapter
 * informa el nombre de la restricción (no el campo) en
 * meta.driverAdapterError.cause.
 */
const CONSTRAINT_FIELDS: Record<string, { field: string; message: string }> = {
  products_upc_code_key: { field: 'upcCode', message: 'Ya existe un producto con ese upcCode' },
  users_email_key: { field: 'email', message: 'Ya existe un usuario con ese email' },
  products_subcategory_code_fkey: {
    field: 'subCategoryCode',
    message: 'La subcategoría no existe o tiene productos asociados',
  },
  products_upc_code_format_chk: { field: 'upcCode', message: 'upcCode debe tener exactamente 12 dígitos' },
  products_dates_order_chk: {
    field: 'updatedDate',
    message: 'La fecha de modificación no puede ser anterior a la de alta',
  },
};

interface Normalized {
  status: number;
  message: string;
  errors?: FieldError[];
}

/**
 * Filtro global: toda respuesta de error tiene el mismo formato (ApiErrorBody).
 * Los 500 devuelven un mensaje genérico y el detalle técnico se loguea en el
 * servidor; nunca se expone el stack ni el SQL al cliente.
 */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger('ExceptionFilter');

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const request = ctx.getRequest<Request>();
    const response = ctx.getResponse<Response>();

    const normalized = this.normalize(exception);

    if (normalized.status >= 500) {
      this.logger.error(
        `${request.method} ${request.url} → ${normalized.status}`,
        exception instanceof Error ? exception.stack : String(exception),
      );
    }

    const body: ApiErrorBody = {
      statusCode: normalized.status,
      error: STATUS_CODES[normalized.status] ?? 'Error',
      message: normalized.message,
      ...(normalized.errors?.length ? { errors: normalized.errors } : {}),
      path: request.url,
      timestamp: formatIsoUtc(new Date()),
    };

    response.status(normalized.status).json(body);
  }

  private normalize(exception: unknown): Normalized {
    if (exception instanceof HttpException) {
      return this.fromHttpException(exception);
    }
    if (exception instanceof Prisma.PrismaClientKnownRequestError) {
      return this.fromPrisma(exception);
    }
    return internalError();
  }

  private fromHttpException(exception: HttpException): Normalized {
    const status = exception.getStatus();
    if (status >= 500) return internalError(status);

    const res = exception.getResponse();
    if (typeof res === 'string') return { status, message: res };

    const { message, errors } = res as { message?: unknown; errors?: FieldError[] };
    return {
      status,
      // Nest usa string[] para algunos mensajes; se unifican en un string.
      message: Array.isArray(message)
        ? message.join('; ')
        : typeof message === 'string'
          ? message
          : exception.message,
      errors,
    };
  }

  private fromPrisma(e: Prisma.PrismaClientKnownRequestError): Normalized {
    const constraint = constraintName(e);
    const known = constraint ? CONSTRAINT_FIELDS[constraint] : undefined;
    const errors = known ? [{ field: known.field, message: known.message }] : undefined;

    switch (e.code) {
      case 'P2002': // UNIQUE
        return { status: HttpStatus.CONFLICT, message: 'El recurso ya existe', errors };
      case 'P2003': // FOREIGN KEY
        return { status: HttpStatus.CONFLICT, message: 'La operación viola una relación existente', errors };
      case 'P2025': // registro inexistente
        return { status: HttpStatus.NOT_FOUND, message: 'El recurso no existe' };
      default:
        // CHECK (llega como P2039 con código 23514 de PostgreSQL)
        if (originalCode(e) === '23514') {
          return { status: HttpStatus.BAD_REQUEST, message: 'Datos inválidos', errors };
        }
        return internalError();
    }
  }
}

function internalError(status: number = HttpStatus.INTERNAL_SERVER_ERROR): Normalized {
  return { status, message: 'Error interno del servidor' };
}

type AdapterCause = { originalCode?: string; originalMessage?: string; constraint?: { index?: string } };

function adapterCause(e: Prisma.PrismaClientKnownRequestError): AdapterCause | undefined {
  const meta = e.meta as { driverAdapterError?: { cause?: AdapterCause } } | undefined;
  return meta?.driverAdapterError?.cause;
}

function originalCode(e: Prisma.PrismaClientKnownRequestError): string | undefined {
  return adapterCause(e)?.originalCode;
}

/** Nombre de la restricción violada (UNIQUE/FK lo traen; CHECK solo en el mensaje). */
function constraintName(e: Prisma.PrismaClientKnownRequestError): string | undefined {
  const cause = adapterCause(e);
  return (
    cause?.constraint?.index ??
    /constraint "([^"]+)"/.exec(cause?.originalMessage ?? '')?.[1]
  );
}
