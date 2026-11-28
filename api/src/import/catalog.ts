/**
 * Catálogo maestro de categorías y subcategorías.
 *
 * El CSV solo trae códigos, sin nombres. Este catálogo versionado define los
 * nombres legibles y es la fuente de verdad: la carga lo upsertea y rechaza
 * las filas cuyo código no figura acá o cuya subcategoría no pertenece a la
 * categoría indicada.
 */

export interface CategoryDef {
  code: string;
  name: string;
}

export interface SubcategoryDef {
  code: string;
  categoryCode: string;
  name: string;
}

export const CATEGORIES: readonly CategoryDef[] = [
  { code: 'BEB', name: 'Bebidas' },
  { code: 'LAC', name: 'Lácteos' },
  { code: 'LIM', name: 'Limpieza' },
  { code: 'PAN', name: 'Panadería' },
  { code: 'SNK', name: 'Snacks' },
];

export const SUBCATEGORIES: readonly SubcategoryDef[] = [
  { code: 'BEB-AGU', categoryCode: 'BEB', name: 'Aguas' },
  { code: 'BEB-ENE', categoryCode: 'BEB', name: 'Energizantes e hidratantes' },
  { code: 'BEB-GAS', categoryCode: 'BEB', name: 'Gaseosas' },
  { code: 'BEB-JUG', categoryCode: 'BEB', name: 'Jugos y néctares' },

  { code: 'LAC-LEC', categoryCode: 'LAC', name: 'Leches' },
  { code: 'LAC-QUE', categoryCode: 'LAC', name: 'Quesos' },
  { code: 'LAC-YOG', categoryCode: 'LAC', name: 'Yogures' },

  { code: 'LIM-DES', categoryCode: 'LIM', name: 'Desinfectantes' },
  { code: 'LIM-DET', categoryCode: 'LIM', name: 'Detergentes' },
  { code: 'LIM-PAP', categoryCode: 'LIM', name: 'Papel y descartables' },

  { code: 'PAN-DUL', categoryCode: 'PAN', name: 'Pan dulce' },
  { code: 'PAN-MOL', categoryCode: 'PAN', name: 'Pan de molde' },
  { code: 'PAN-TOR', categoryCode: 'PAN', name: 'Tortillas y tostadas' },

  { code: 'SNK-DUL', categoryCode: 'SNK', name: 'Dulces y golosinas' },
  { code: 'SNK-GAL', categoryCode: 'SNK', name: 'Galletas' },
  { code: 'SNK-NUE', categoryCode: 'SNK', name: 'Frutos secos' },
  { code: 'SNK-PAP', categoryCode: 'SNK', name: 'Papas y frituras' },
];

/** Índice para validar códigos en O(1). */
export interface CatalogIndex {
  categoryCodes: ReadonlySet<string>;
  /** subcategoría → categoría a la que pertenece */
  subcategoryParent: ReadonlyMap<string, string>;
}

export function buildCatalogIndex(
  categories: readonly CategoryDef[] = CATEGORIES,
  subcategories: readonly SubcategoryDef[] = SUBCATEGORIES,
): CatalogIndex {
  return {
    categoryCodes: new Set(categories.map((c) => c.code)),
    subcategoryParent: new Map(
      subcategories.map((s) => [s.code, s.categoryCode]),
    ),
  };
}
