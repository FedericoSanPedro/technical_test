/** Error de un campo concreto del request. */
export interface FieldError {
  field: string;
  message: string;
}

/**
 * Formato uniforme de todas las respuestas de error de la API.
 * `errors` aparece cuando el error se puede atribuir a campos concretos
 * (400 de validación, 409 por UPC duplicado).
 */
export interface ApiErrorBody {
  statusCode: number;
  error: string;
  message: string;
  errors?: FieldError[];
  path: string;
  timestamp: string;
}

/**
 * Payload que usan las excepciones propias para indicar campos con error.
 * Ej.: throw new ConflictException(fieldErrorPayload('Datos duplicados', [...]))
 */
export function fieldErrorPayload(
  message: string,
  errors: FieldError[],
): { message: string; errors: FieldError[] } {
  return { message, errors };
}
