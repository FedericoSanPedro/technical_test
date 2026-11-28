import { apiFetch } from "./api";
import type { Product } from "./types";

/**
 * Datos que el Front envía al crear o editar. Las fechas y los usuarios de
 * auditoría NO se envían: los asigna la API a partir del usuario del token.
 */
export interface ProductInput {
  upcCode: string;
  upcDescription: string | null;
  categoryCode: string;
  subCategoryCode: string;
}

export function createProduct(input: ProductInput): Promise<Product> {
  return apiFetch<Product>("/products", { method: "POST", body: input });
}

export function updateProduct(id: number, changes: Partial<ProductInput>): Promise<Product> {
  return apiFetch<Product>(`/products/${id}`, { method: "PATCH", body: changes });
}

/** DELETE /products/:id (no GET /products/:id/delete: un GET nunca debe modificar datos). */
export function deleteProduct(id: number): Promise<void> {
  return apiFetch<void>(`/products/${id}`, { method: "DELETE" });
}
