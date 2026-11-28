import { z } from "zod";

/**
 * Validación del formulario de producto en el Front. Replica las reglas de la
 * API (que vuelve a validar todo): UPC de 12 dígitos como texto, categoría y
 * subcategoría obligatorias, descripción opcional de hasta 255 caracteres.
 */
export const productSchema = z.object({
  upcCode: z
    .string()
    .trim()
    .min(1, "El código UPC es obligatorio")
    .regex(/^\d{12}$/, "El código UPC debe tener exactamente 12 dígitos (solo números)"),
  upcDescription: z.string().trim().max(255, "La descripción no puede superar 255 caracteres"),
  categoryCode: z.string().trim().toUpperCase().min(1, "Elegí una categoría"),
  subCategoryCode: z.string().trim().toUpperCase().min(1, "Elegí una subcategoría"),
});

export type ProductFormValues = z.infer<typeof productSchema>;

export const EMPTY_PRODUCT: ProductFormValues = {
  upcCode: "",
  upcDescription: "",
  categoryCode: "",
  subCategoryCode: "",
};
