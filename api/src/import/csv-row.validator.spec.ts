import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { buildCatalogIndex, CATEGORIES, SUBCATEGORIES } from './catalog';
import { analyzeCsv, CsvAnalysis, parseCsv, validateRow } from './csv-row.validator';

const HEADER =
  'Id,UpcDescription,UpcCode,CategoryCode,SubCategoryCode,DateAdded,UpdatedDate,AddedBy,ModifiedBy';
const catalog = buildCatalogIndex();

/** Arma un CSV de una sola fila de datos y devuelve su validación. */
function validateLine(line: string) {
  const [row] = parseCsv(`${HEADER}\n${line}\n`);
  return validateRow(row, catalog);
}

const OK_LINE =
  '1,Leche Entera 1L,778100434956,LAC,LAC-LEC,2026-01-19T13:52:50Z,2026-01-31T14:36:50Z,mrivera,kmartinez';

describe('catálogo maestro', () => {
  it('tiene 5 categorías y 17 subcategorías, todas con categoría existente', () => {
    expect(CATEGORIES).toHaveLength(5);
    expect(SUBCATEGORIES).toHaveLength(17);
    const codes = new Set(CATEGORIES.map((c) => c.code));
    for (const s of SUBCATEGORIES) {
      expect(codes.has(s.categoryCode)).toBe(true);
      expect(s.code.startsWith(`${s.categoryCode}-`)).toBe(true);
    }
  });
});

describe('parseCsv', () => {
  it('rechaza un encabezado inesperado', () => {
    expect(() => parseCsv('Id,Upc\n1,2\n')).toThrow(/Encabezado inesperado/);
  });

  it('conserva la línea original y el número de línea físico', () => {
    const [row] = parseCsv(`${HEADER}\r\n${OK_LINE}\r\n`);
    expect(row.lineNumber).toBe(2);
    expect(row.rawLine).toBe(OK_LINE);
  });
});

describe('validateRow', () => {
  it('acepta una fila válida y devuelve fechas UTC', () => {
    const r = validateLine(OK_LINE);
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.value.dateAdded.toISOString()).toBe('2026-01-19T13:52:50.000Z');
      expect(r.value.upcCode).toBe('778100434956');
    }
  });

  it('junta todos los motivos de una fila, no solo el primero', () => {
    const r = validateLine(',,ABC,,,mal,mal,,');
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.reasons).toEqual(
        expect.arrayContaining([
          'Id es obligatorio',
          'CategoryCode es obligatorio',
          'SubCategoryCode es obligatorio',
          'AddedBy es obligatorio',
          'ModifiedBy es obligatorio',
        ]),
      );
      expect(r.reasons.length).toBeGreaterThanOrEqual(8);
    }
  });

  it('rechaza un código de categoría que no está en el catálogo', () => {
    const r = validateLine(OK_LINE.replace('LAC,LAC-LEC', 'XXX,LAC-LEC'));
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reasons).toContain('CategoryCode "XXX" no existe en el catálogo');
  });
});

describe('analyzeCsv con data/productos.csv', () => {
  let result: CsvAnalysis;

  beforeAll(() => {
    const csv = readFileSync(resolve(__dirname, '../../../data/productos.csv'));
    result = analyzeCsv(csv, catalog);
  });

  const validById = (id: number) => result.valid.find((v) => v.id === id);
  const rejectedAt = (line: number) => result.rejected.find((r) => r.lineNumber === line);

  it('lee 120 filas: 107 válidas y 13 rechazadas', () => {
    expect(result.totalRows).toBe(120);
    expect(result.valid).toHaveLength(107);
    expect(result.rejected).toHaveLength(13);
  });

  it('ninguna fila se pierde: válidas + rechazadas = leídas', () => {
    expect(result.valid.length + result.rejected.length).toBe(result.totalRows);
  });

  it('las válidas no tienen Id ni UPC repetidos', () => {
    expect(new Set(result.valid.map((v) => v.id)).size).toBe(107);
    expect(new Set(result.valid.map((v) => v.upcCode)).size).toBe(107);
  });

  // [línea, Id crudo, motivo esperado]
  const expected: [number, string, RegExp][] = [
    [11, '101', /UpcCode 731135748917 duplicado: ya aparece en la línea 10/],
    [17, '2', /Id 2 duplicado: ya aparece en la línea 3/],
    [32, '103', /tiene 11 dígitos: posible cero inicial perdido/],
    [39, '104', /notación científica/],
    [45, '105', /"32871O122691" contiene caracteres que no son dígitos/],
    [81, '112', /"LAC-LEC" pertenece a la categoría LAC, no a BEB/],
    [86, '113', /^CategoryCode es obligatorio$/],
    [91, '114', /^SubCategoryCode es obligatorio$/],
    [96, '50', /Id 50 duplicado: ya aparece en la línea 59/],
    [101, '115', /DateAdded "2026-02-30T10:00:00Z" no es una fecha válida/],
    [106, '116', /DateAdded "15\/03\/2026 10:00" no es una fecha válida/],
    [111, '117', /UpdatedDate .* es anterior a DateAdded/],
    [116, '118', /La fila tiene 10 columnas; se esperaban 9/],
  ];

  it.each(expected)('línea %i (Id %s) se rechaza por: %s', (line, rawId, reason) => {
    const rejection = rejectedAt(line);
    expect(rejection).toBeDefined();
    expect(rejection!.rawId).toBe(rawId);
    expect(rejection!.reasons.some((r) => reason.test(r))).toBe(true);
  });

  it('la segunda aparición de Id 2 también se marca con UPC duplicado', () => {
    expect(rejectedAt(17)!.reasons).toHaveLength(2);
  });

  it('guarda la fila original tal cual en el rechazo', () => {
    expect(rejectedAt(116)!.rawLine).toBe(
      '118,Cereal Maíz Azucarado 500g, Pack 2,930103105183,SNK,SNK-GAL,2026-03-10T15:20:00Z,2026-04-02T18:45:00Z,jlopez,jlopez',
    );
  });

  it('gana la primera aparición: Id 9 conserva el UPC 731135748917 y Id 50 la bebida energizante', () => {
    expect(validById(9)!.upcCode).toBe('731135748917');
    expect(validById(50)!.upcDescription).toBe('Bebida Energizante 250ml Pack 6');
  });

  it('normaliza lo no ambiguo: trim del UPC (107) y mayúsculas en códigos (108)', () => {
    expect(validById(107)!.upcCode).toBe('863794026546');
    expect(validById(108)).toMatchObject({ categoryCode: 'LAC', subCategoryCode: 'LAC-YOG' });
  });

  it('conserva el cero inicial del UPC (102)', () => {
    expect(validById(102)!.upcCode).toBe('010433218194');
  });

  it('parsea comas y comillas escapadas dentro de campos (109, 110)', () => {
    expect(validById(109)!.upcDescription).toBe('Galletas de Avena, Pasas y Miel 300g');
    expect(validById(110)!.upcDescription).toBe('Agua "Premium" Alcalina 600ml');
  });

  it('acepta descripción vacía como null (111)', () => {
    expect(validById(111)!.upcDescription).toBeNull();
  });

  it('usa los 5 códigos de categoría y los 17 de subcategoría del catálogo', () => {
    expect(new Set(result.valid.map((v) => v.categoryCode)).size).toBe(5);
    expect(new Set(result.valid.map((v) => v.subCategoryCode)).size).toBe(17);
  });
});
