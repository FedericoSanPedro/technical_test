/**
 * Decoradores de validación de los campos de producto, compartidos por el alta
 * (todos los obligatorios) y la edición (todos opcionales, pero nunca null).
 * Normalizan igual que la carga del CSV: trim y códigos en mayúsculas.
 */
import { applyDecorators } from '@nestjs/common';
import { Transform } from 'class-transformer';
import {
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
  registerDecorator,
  ValidateIf,
  ValidationArguments,
} from 'class-validator';
import { describeUpcProblem } from '../../common/utils/upc';

const trim = Transform(({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value,
);
const trimUpper = Transform(({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim().toUpperCase() : value,
);

/**
 * En el alta el campo es obligatorio. En la edición puede omitirse, pero si
 * viene no puede ser null ni vacío (a diferencia de IsOptional, que deja pasar null).
 */
const presence = (optional: boolean) =>
  optional ? ValidateIf((_o, v: unknown) => v !== undefined) : ValidateIf(() => true);

/** UPC válido según las mismas reglas que la carga, con el motivo concreto. */
function IsUpc(): PropertyDecorator {
  return (target, propertyKey) => {
    const propertyName = String(propertyKey);
    registerDecorator({
      name: 'isUpc',
      target: target.constructor,
      propertyName,
      validator: {
        // Lo que no es texto lo informa IsString: acá solo se valida el contenido.
        validate: (value: unknown) =>
          typeof value !== 'string' || describeUpcProblem(value, propertyName) === null,
        defaultMessage: (args: ValidationArguments) =>
          describeUpcProblem(String(args.value), propertyName) ?? 'upcCode inválido',
      },
    });
  };
}

export function UpcCodeField(optional = false) {
  return applyDecorators(
    trim,
    presence(optional),
    IsNotEmpty({ message: 'upcCode es obligatorio' }),
    IsString({
      message: 'upcCode debe enviarse como texto (como número se perderían los ceros iniciales)',
    }),
    IsUpc(),
  );
}

export function CategoryCodeField(optional = false) {
  return applyDecorators(
    trimUpper,
    presence(optional),
    IsNotEmpty({ message: 'categoryCode es obligatorio' }),
    IsString({ message: 'categoryCode debe ser texto' }),
    MaxLength(10, { message: 'categoryCode supera los 10 caracteres' }),
  );
}

export function SubCategoryCodeField(optional = false) {
  return applyDecorators(
    trimUpper,
    presence(optional),
    IsNotEmpty({ message: 'subCategoryCode es obligatorio' }),
    IsString({ message: 'subCategoryCode debe ser texto' }),
    MaxLength(20, { message: 'subCategoryCode supera los 20 caracteres' }),
  );
}

/** Opcional en alta y edición; "" se guarda como null (sin descripción). */
export function UpcDescriptionField() {
  return applyDecorators(
    Transform(({ value }: { value: unknown }) => {
      if (typeof value !== 'string') return value;
      const trimmed = value.trim();
      return trimmed === '' ? null : trimmed;
    }),
    IsOptional(),
    IsString({ message: 'upcDescription debe ser texto' }),
    MaxLength(255, { message: 'upcDescription supera los 255 caracteres' }),
  );
}
