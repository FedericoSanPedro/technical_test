import { Prisma } from '../generated/prisma/client';
import { formatIsoUtc } from '../common/utils/iso-date';

/** Relaciones que se cargan para armar la respuesta (categoría vía subcategoría). */
export const PRODUCT_INCLUDE = {
  subcategory: { include: { category: true } },
} satisfies Prisma.ProductInclude;

export type ProductWithRelations = Prisma.ProductGetPayload<{
  include: typeof PRODUCT_INCLUDE;
}>;

/** Forma pública de un producto en la API (camelCase, fechas ISO UTC sin ms). */
export interface ProductResponse {
  id: number;
  upcDescription: string | null;
  upcCode: string;
  categoryCode: string;
  categoryName: string;
  subCategoryCode: string;
  subCategoryName: string;
  dateAdded: string;
  updatedDate: string;
  addedBy: string;
  modifiedBy: string;
}

export function toProductResponse(p: ProductWithRelations): ProductResponse {
  return {
    id: p.id,
    upcDescription: p.upcDescription,
    upcCode: p.upcCode,
    categoryCode: p.subcategory.category.code,
    categoryName: p.subcategory.category.name,
    subCategoryCode: p.subcategory.code,
    subCategoryName: p.subcategory.name,
    dateAdded: formatIsoUtc(p.dateAdded),
    updatedDate: formatIsoUtc(p.updatedDate),
    addedBy: p.addedBy,
    modifiedBy: p.modifiedBy,
  };
}
