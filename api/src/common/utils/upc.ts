/**
 * Código UPC-A: exactamente 12 dígitos, guardado como texto.
 * Nunca se trata como número: se perderían los ceros iniciales y no es una cantidad.
 *
 * El dígito verificador NO se valida: los UPC del CSV de referencia no lo
 * cumplen (por ejemplo 795106933306 debería terminar en 0), así que validarlo
 * rechazaría el catálogo entero.
 */
export const UPC_REGEX = /^\d{12}$/;

const SCIENTIFIC_NOTATION_REGEX = /^\d+(\.\d+)?e[+-]?\d+$/i;

/**
 * Devuelve el motivo por el que el UPC (ya sin espacios en los extremos)
 * no es válido, o null si es válido. No intenta corregir nada.
 */
export function describeUpcProblem(upc: string, field = 'UpcCode'): string | null {
  if (UPC_REGEX.test(upc)) return null;

  if (upc === '') return `${field} es obligatorio`;

  if (SCIENTIFIC_NOTATION_REGEX.test(upc)) {
    return `${field} "${upc}" está en notación científica: se perdieron dígitos y no se puede reconstruir`;
  }

  if (/\D/.test(upc)) {
    return `${field} "${upc}" contiene caracteres que no son dígitos`;
  }

  if (upc.length === 11) {
    return `${field} "${upc}" tiene 11 dígitos: posible cero inicial perdido; no se completa automáticamente porque es ambiguo`;
  }

  return `${field} "${upc}" tiene ${upc.length} dígitos; se esperaban 12`;
}
