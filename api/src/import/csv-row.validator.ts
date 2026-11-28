/**
 * Parseo y validación del CSV de productos. Funciones puras: no tocan la base
 * de datos, así se pueden testear sin infraestructura. El paso de persistencia
 * (import.service) recibe el resultado de `analyzeCsv`.
 *
 * Reglas (documentadas en el README):
 * - Se usa un parser CSV real (csv-parse), nunca split(',').
 * - Se normaliza solo lo que no es ambiguo: trim de todos los campos y
 *   mayúsculas en los códigos de categoría y subcategoría.
 * - Lo que no es válido no se descarta en silencio: se devuelve como rechazo
 *   con la fila original y TODOS sus motivos.
 * - Duplicados de Id o de UPC: gana la primera aparición válida en el archivo.
 */
import { parse } from 'csv-parse/sync';
import { parseIsoUtc } from '../common/utils/iso-date';
import { describeUpcProblem } from '../common/utils/upc';
import { CatalogIndex } from './catalog';

export const CSV_COLUMNS = [
  'Id',
  'UpcDescription',
  'UpcCode',
  'CategoryCode',
  'SubCategoryCode',
  'DateAdded',
  'UpdatedDate',
  'AddedBy',
  'ModifiedBy',
] as const;

const MAX_INT4 = 2_147_483_647;
const MAX_DESCRIPTION = 255;
const MAX_USER = 100;

/** Forma de cada registro de csv-parse con las opciones `raw` e `info`. */
interface ParsedRecord {
  record: string[];
  raw: string;
  info: { lines: number };
}

/** Fila tal como sale del parser, antes de validar. */
export interface CsvRawRow {
  /** Línea física del archivo (el header es la línea 1). */
  lineNumber: number;
  /** Texto original de la fila, sin el salto de línea final. */
  rawLine: string;
  fields: string[];
}

export interface ValidProductRow {
  lineNumber: number;
  /** Se conserva por si la fila se rechaza después contra la base (UPC ya usado). */
  rawLine: string;
  id: number;
  upcCode: string;
  upcDescription: string | null;
  categoryCode: string;
  subCategoryCode: string;
  dateAdded: Date;
  updatedDate: Date;
  addedBy: string;
  modifiedBy: string;
}

export interface RejectedRow {
  lineNumber: number;
  rawLine: string;
  /** Id tal como venía (puede ser inválido o vacío); solo informativo. */
  rawId: string;
  reasons: string[];
}

export type RowValidation =
  | { ok: true; value: ValidProductRow }
  | { ok: false; reasons: string[] };

export interface CsvAnalysis {
  /** Filas de datos leídas (sin contar el header). */
  totalRows: number;
  valid: ValidProductRow[];
  rejected: RejectedRow[];
}

/**
 * Parsea el contenido del CSV. Falla (excepción) solo si el archivo en sí es
 * inválido: CSV mal formado o encabezado distinto del esperado. Las filas con
 * una cantidad de columnas incorrecta NO fallan acá: se rechazan en la validación.
 */
export function parseCsv(content: string | Buffer): CsvRawRow[] {
  // Con `raw` + `info`, csv-parse devuelve { record, raw, info } por fila,
  // pero sus tipos declaran siempre string[][]: de ahí la conversión explícita.
  const records = parse(content, {
    bom: true,
    relax_column_count: true,
    skip_empty_lines: true,
    raw: true,
    info: true,
  }) as unknown as ParsedRecord[];

  if (records.length === 0) {
    throw new Error('El CSV está vacío');
  }

  const [header, ...rows] = records;
  const headerFields = header.record.map((h) => h.trim());
  if (
    headerFields.length !== CSV_COLUMNS.length ||
    headerFields.some((h, i) => h !== CSV_COLUMNS[i])
  ) {
    throw new Error(
      `Encabezado inesperado: "${headerFields.join(',')}". Se esperaba "${CSV_COLUMNS.join(',')}"`,
    );
  }

  return rows.map((r) => ({
    lineNumber: r.info.lines,
    // Quita el fin de línea, sea LF o CRLF (CSV editado en Windows).
    rawLine: r.raw.replace(/[\r\n]+$/, ''),
    fields: r.record,
  }));
}

/** Valida una fila de forma aislada (sin mirar duplicados). */
export function validateRow(
  row: CsvRawRow,
  catalog: CatalogIndex,
): RowValidation {
  if (row.fields.length !== CSV_COLUMNS.length) {
    // Con columnas de más o de menos los campos quedan corridos: validar el
    // resto daría motivos engañosos, así que este es el único motivo.
    return {
      ok: false,
      reasons: [
        `La fila tiene ${row.fields.length} columnas; se esperaban ${CSV_COLUMNS.length} (posible coma sin comillas en un campo)`,
      ],
    };
  }

  const [
    rawId,
    rawDescription,
    rawUpc,
    rawCategory,
    rawSubcategory,
    rawDateAdded,
    rawUpdatedDate,
    rawAddedBy,
    rawModifiedBy,
  ] = row.fields.map((f) => f.trim());

  const reasons: string[] = [];

  // Id
  let id = NaN;
  if (rawId === '') {
    reasons.push('Id es obligatorio');
  } else if (!/^\d+$/.test(rawId) || Number(rawId) < 1 || Number(rawId) > MAX_INT4) {
    reasons.push(`Id "${rawId}" no es un entero positivo válido`);
  } else {
    id = Number(rawId);
  }

  // UpcDescription (opcional)
  const upcDescription = rawDescription === '' ? null : rawDescription;
  if (upcDescription && upcDescription.length > MAX_DESCRIPTION) {
    reasons.push(`UpcDescription supera los ${MAX_DESCRIPTION} caracteres`);
  }

  // UpcCode
  const upcProblem = describeUpcProblem(rawUpc);
  if (upcProblem) reasons.push(upcProblem);

  // CategoryCode / SubCategoryCode (normalizados a mayúsculas)
  const categoryCode = rawCategory.toUpperCase();
  const subCategoryCode = rawSubcategory.toUpperCase();
  const categoryKnown = categoryCode !== '' && catalog.categoryCodes.has(categoryCode);
  const subcategoryParent = catalog.subcategoryParent.get(subCategoryCode);

  if (categoryCode === '') {
    reasons.push('CategoryCode es obligatorio');
  } else if (!categoryKnown) {
    reasons.push(`CategoryCode "${categoryCode}" no existe en el catálogo`);
  }

  if (subCategoryCode === '') {
    reasons.push('SubCategoryCode es obligatorio');
  } else if (subcategoryParent === undefined) {
    reasons.push(`SubCategoryCode "${subCategoryCode}" no existe en el catálogo`);
  } else if (categoryKnown && subcategoryParent !== categoryCode) {
    reasons.push(
      `SubCategoryCode "${subCategoryCode}" pertenece a la categoría ${subcategoryParent}, no a ${categoryCode}`,
    );
  }

  // Fechas
  const dateAdded = parseDateField('DateAdded', rawDateAdded, reasons);
  const updatedDate = parseDateField('UpdatedDate', rawUpdatedDate, reasons);
  if (dateAdded && updatedDate && updatedDate < dateAdded) {
    reasons.push(
      `UpdatedDate (${rawUpdatedDate}) es anterior a DateAdded (${rawDateAdded})`,
    );
  }

  // Usuarios de auditoría
  checkUserField('AddedBy', rawAddedBy, reasons);
  checkUserField('ModifiedBy', rawModifiedBy, reasons);

  if (reasons.length > 0) return { ok: false, reasons };

  return {
    ok: true,
    value: {
      lineNumber: row.lineNumber,
      rawLine: row.rawLine,
      id,
      upcCode: rawUpc,
      upcDescription,
      categoryCode,
      subCategoryCode,
      dateAdded: dateAdded!,
      updatedDate: updatedDate!,
      addedBy: rawAddedBy,
      modifiedBy: rawModifiedBy,
    },
  };
}

/**
 * Parsea y valida el CSV completo, incluyendo duplicados dentro del archivo.
 * Regla de duplicados: gana la primera aparición VÁLIDA (en orden de archivo);
 * las siguientes se rechazan indicando la línea que ganó.
 */
export function analyzeCsv(
  content: string | Buffer,
  catalog: CatalogIndex,
): CsvAnalysis {
  const rows = parseCsv(content);
  const valid: ValidProductRow[] = [];
  const rejected: RejectedRow[] = [];
  const lineById = new Map<number, number>();
  const lineByUpc = new Map<string, number>();

  for (const row of rows) {
    const rawId = (row.fields[0] ?? '').trim();
    const result = validateRow(row, catalog);

    if (!result.ok) {
      rejected.push({ ...pick(row), rawId, reasons: result.reasons });
      continue;
    }

    const { id, upcCode } = result.value;
    const reasons: string[] = [];
    const idLine = lineById.get(id);
    if (idLine !== undefined) {
      reasons.push(`Id ${id} duplicado: ya aparece en la línea ${idLine}`);
    }
    const upcLine = lineByUpc.get(upcCode);
    if (upcLine !== undefined) {
      reasons.push(`UpcCode ${upcCode} duplicado: ya aparece en la línea ${upcLine}`);
    }

    if (reasons.length > 0) {
      rejected.push({ ...pick(row), rawId, reasons });
      continue;
    }

    lineById.set(id, row.lineNumber);
    lineByUpc.set(upcCode, row.lineNumber);
    valid.push(result.value);
  }

  return { totalRows: rows.length, valid, rejected };
}

function pick(row: CsvRawRow): Pick<CsvRawRow, 'lineNumber' | 'rawLine'> {
  return { lineNumber: row.lineNumber, rawLine: row.rawLine };
}

function parseDateField(
  name: string,
  raw: string,
  reasons: string[],
): Date | null {
  if (raw === '') {
    reasons.push(`${name} es obligatorio`);
    return null;
  }
  const date = parseIsoUtc(raw);
  if (!date) {
    reasons.push(
      `${name} "${raw}" no es una fecha válida en formato YYYY-MM-DDTHH:mm:ssZ`,
    );
  }
  return date;
}

function checkUserField(name: string, raw: string, reasons: string[]): void {
  if (raw === '') {
    reasons.push(`${name} es obligatorio`);
  } else if (raw.length > MAX_USER) {
    reasons.push(`${name} supera los ${MAX_USER} caracteres`);
  }
}
