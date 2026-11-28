/**
 * Fechas en UTC con el formato del enunciado: YYYY-MM-DDTHH:mm:ssZ.
 * Se usan en la carga del CSV y en las respuestas de la API.
 */

const ISO_UTC_REGEX = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})Z$/;

/**
 * Parsea una fecha en formato estricto YYYY-MM-DDTHH:mm:ssZ.
 * Devuelve null si el formato no coincide o si la fecha no existe
 * (por ejemplo 2026-02-30). No usa el parser laxo de `Date`, que
 * acepta otros formatos y "corrige" fechas inválidas pasándolas al mes siguiente.
 */
export function parseIsoUtc(value: string): Date | null {
  const match = ISO_UTC_REGEX.exec(value);
  if (!match) return null;

  const [, y, mo, d, h, mi, s] = match.map(Number);
  const date = new Date(Date.UTC(y, mo - 1, d, h, mi, s));

  // Round-trip: si Date "corrigió" algún componente, la fecha no existía.
  const roundTrip =
    date.getUTCFullYear() === y &&
    date.getUTCMonth() === mo - 1 &&
    date.getUTCDate() === d &&
    date.getUTCHours() === h &&
    date.getUTCMinutes() === mi &&
    date.getUTCSeconds() === s;

  return roundTrip ? date : null;
}

/** Formatea en YYYY-MM-DDTHH:mm:ssZ (UTC, sin milisegundos). */
export function formatIsoUtc(date: Date): string {
  return date.toISOString().replace(/\.\d{3}Z$/, 'Z');
}
