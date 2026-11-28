/** Tipos de las respuestas de la API (ver contrato en el README). */

export interface Product {
  id: number;
  upcDescription: string | null;
  /** Siempre texto de 12 dígitos: conserva ceros iniciales. */
  upcCode: string;
  categoryCode: string;
  categoryName: string;
  subCategoryCode: string;
  subCategoryName: string;
  /** ISO 8601 UTC: YYYY-MM-DDTHH:mm:ssZ */
  dateAdded: string;
  updatedDate: string;
  addedBy: string;
  modifiedBy: string;
}

export interface ProductPage {
  data: Product[];
  total: number;
  page: number;
  pageSize: number;
}

export interface Category {
  code: string;
  name: string;
}

export interface Subcategory {
  code: string;
  name: string;
  categoryCode: string;
}
