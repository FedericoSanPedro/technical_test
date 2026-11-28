import { BadRequestException, ValidationError } from '@nestjs/common';
import { fieldErrorPayload, FieldError } from '../errors/api-error';

/**
 * Convierte los errores de class-validator en un 400 que indica cada campo.
 * Los DTOs definen sus mensajes en español; el único mensaje que genera
 * class-validator por su cuenta es el de campo no permitido (whitelist), que
 * se traduce acá.
 */
export function validationExceptionFactory(
  errors: ValidationError[],
): BadRequestException {
  return new BadRequestException(
    fieldErrorPayload('Datos inválidos', flatten(errors)),
  );
}

function flatten(errors: ValidationError[], parent?: string): FieldError[] {
  return errors.flatMap((e) => {
    const field = parent ? `${parent}.${e.property}` : e.property;
    const own = Object.entries(e.constraints ?? {}).map(([key, message]) => ({
      field,
      message:
        key === 'whitelistValidation'
          ? `El campo ${field} no está permitido`
          : message,
    }));
    return [...own, ...flatten(e.children ?? [], field)];
  });
}
