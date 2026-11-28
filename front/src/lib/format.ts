const DATE_FORMAT = new Intl.DateTimeFormat("es-AR", {
  timeZone: "UTC",
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

/**
 * "2025-11-26T17:03:38Z" → "26/11/2025, 17:03 UTC".
 * Se muestra en UTC (como la guarda y la devuelve la API) y se aclara la zona,
 * para que no haya ambigüedad con la hora local del navegador.
 */
export function formatDate(iso: string): string {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? iso : `${DATE_FORMAT.format(date)} UTC`;
}
