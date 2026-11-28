import { formatSummary, ImportSummary } from './import-summary';

describe('formatSummary', () => {
  const summary: ImportSummary = {
    sourceFile: 'productos.csv',
    totalRows: 3,
    categories: { created: 1, existing: 0, total: 1 },
    subcategories: { created: 1, existing: 0, total: 1 },
    products: { created: 1, existing: 1, total: 2 },
    users: { created: 0, existing: 2, total: 2 },
    rejections: [
      { lineNumber: 4, rawLine: 'x', rawId: '', reasons: ['Id es obligatorio', 'UpcCode es obligatorio'] },
    ],
  };

  it('incluye las cantidades de categorías, subcategorías y productos', () => {
    const text = formatSummary(summary);
    expect(text).toContain('Filas leídas:   3');
    expect(text).toContain('Categorías:     1 en la base (1 nuevas, 0 existentes)');
    expect(text).toContain('Subcategorías:  1 en la base (1 nuevas, 0 existentes)');
    expect(text).toContain('Productos:      2 en la base (1 insertados, 1 ya existentes');
  });

  it('lista cada rechazo con línea, Id y todos sus motivos', () => {
    expect(formatSummary(summary)).toContain(
      'línea 4 · Id (vacío) · Id es obligatorio; UpcCode es obligatorio',
    );
  });
});
