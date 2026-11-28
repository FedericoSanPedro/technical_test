import { RejectedRow } from './csv-row.validator';

export interface CountSummary {
  created: number;
  existing: number;
  /** Total en la base después de la carga. */
  total: number;
}

export interface ImportSummary {
  sourceFile: string;
  totalRows: number;
  categories: CountSummary;
  subcategories: CountSummary;
  /** created = insertados en esta corrida; existing = ya estaban (no se sobrescriben). */
  products: CountSummary;
  users: CountSummary;
  rejections: RejectedRow[];
}

/** Texto del resumen que imprime el comando de carga. */
export function formatSummary(s: ImportSummary): string {
  const count = (c: CountSummary, nuevo: string, existente: string) =>
    `${c.total} en la base (${c.created} ${nuevo}, ${c.existing} ${existente})`;

  const lines = [
    `Carga de ${s.sourceFile}`,
    `  Filas leídas:   ${s.totalRows}`,
    `  Categorías:     ${count(s.categories, 'nuevas', 'existentes')}`,
    `  Subcategorías:  ${count(s.subcategories, 'nuevas', 'existentes')}`,
    `  Productos:      ${count(s.products, 'insertados', 'ya existentes, no se sobrescriben')}`,
    `  Usuarios:       ${count(s.users, 'creados', 'existentes')}`,
    `  Rechazos:       ${s.rejections.length} (registrados en import_rejections)`,
    ...s.rejections.map(
      (r) =>
        `    línea ${r.lineNumber} · Id ${r.rawId || '(vacío)'} · ${r.reasons.join('; ')}`,
    ),
  ];
  return lines.join('\n');
}
