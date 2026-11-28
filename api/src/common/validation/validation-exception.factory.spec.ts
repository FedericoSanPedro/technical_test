import { BadRequestException, ValidationPipe } from '@nestjs/common';
import { IsNotEmpty, IsString } from 'class-validator';
import { validationExceptionFactory } from './validation-exception.factory';

class SampleDto {
  @IsString({ message: 'upcCode debe ser texto' })
  @IsNotEmpty({ message: 'upcCode es obligatorio' })
  upcCode: string;
}

const pipe = new ValidationPipe({
  whitelist: true,
  forbidNonWhitelisted: true,
  transform: true,
  exceptionFactory: validationExceptionFactory,
});

async function errorsFor(body: unknown) {
  try {
    await pipe.transform(body, { type: 'body', metatype: SampleDto });
  } catch (e) {
    expect(e).toBeInstanceOf(BadRequestException);
    return (e as BadRequestException).getResponse() as {
      message: string;
      errors: { field: string; message: string }[];
    };
  }
  throw new Error('se esperaba un 400');
}

describe('validationExceptionFactory', () => {
  it('si falta un campo obligatorio informa solo ese mensaje', async () => {
    const res = await errorsFor({});
    expect(res.message).toBe('Datos inválidos');
    expect(res.errors).toEqual([{ field: 'upcCode', message: 'upcCode es obligatorio' }]);
  });

  it('si el campo está presente pero es inválido informa esa regla', async () => {
    const res = await errorsFor({ upcCode: 123 });
    expect(res.errors).toEqual([{ field: 'upcCode', message: 'upcCode debe ser texto' }]);
  });

  it('rechaza campos no permitidos (ej. auditoría enviada por el cliente)', async () => {
    const res = await errorsFor({ upcCode: '010433218194', addedBy: 'hacker' });
    expect(res.errors).toEqual([
      { field: 'addedBy', message: 'El campo addedBy no está permitido' },
    ]);
  });
});
