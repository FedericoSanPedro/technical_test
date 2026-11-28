import { BadRequestException, Injectable, PipeTransform } from '@nestjs/common';
import { fieldErrorPayload } from '../errors/api-error';

const MAX_INT4 = 2_147_483_647;

/**
 * Valida un id de ruta: entero positivo dentro del rango de `integer` de
 * PostgreSQL. A diferencia de ParseIntPipe, un valor fuera de rango da 400 en
 * vez de llegar a la base y terminar en un 500.
 */
@Injectable()
export class ParseIdPipe implements PipeTransform<string, number> {
  transform(value: string): number {
    const id = Number(value);
    if (!/^\d+$/.test(value) || id < 1 || id > MAX_INT4) {
      throw new BadRequestException(
        fieldErrorPayload('Datos inválidos', [
          { field: 'id', message: 'id debe ser un entero positivo' },
        ]),
      );
    }
    return id;
  }
}
