"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { ProductForm } from "@/components/ProductForm";
import { RequireAuth } from "@/components/RequireAuth";
import { ErrorMessage, Loading } from "@/components/StatusMessage";
import type { ProductFormValues } from "@/lib/product-schema";
import { updateProduct, type ProductInput } from "@/lib/products-api";
import type { Product } from "@/lib/types";
import { useApiGet } from "@/lib/use-api";

export default function EditProductPage() {
  return (
    <RequireAuth adminOnly>
      <EditProduct />
    </RequireAuth>
  );
}

function EditProduct() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { data: product, error, loading, reload } = useApiGet<Product>(
    `/products/${encodeURIComponent(id)}`,
  );
  const [noChanges, setNoChanges] = useState(false);

  return (
    <section className="flex flex-col gap-4">
      <Link href={`/products/${id}`} className="text-sm text-zinc-600 hover:underline dark:text-zinc-400">
        ← Volver al detalle
      </Link>
      <h1 className="text-2xl font-semibold">Editar producto</h1>

      {loading && <Loading text="Cargando producto…" />}
      {error && <ErrorMessage error={error} onRetry={reload} />}
      {noChanges && <p className="text-sm text-zinc-500">No hay cambios para guardar.</p>}

      {product && (
        <ProductForm
          defaultValues={toFormValues(product)}
          submitLabel="Guardar cambios"
          cancelHref={`/products/${product.id}`}
          onSubmit={async (values, dirty) => {
            const changes = changedFields(values, dirty);
            if (Object.keys(changes).length === 0) {
              setNoChanges(true);
              return;
            }
            await updateProduct(product.id, changes);
            router.push(`/products/${product.id}`);
          }}
        />
      )}
    </section>
  );
}

function toFormValues(p: Product): ProductFormValues {
  return {
    upcCode: p.upcCode,
    upcDescription: p.upcDescription ?? "",
    categoryCode: p.categoryCode,
    subCategoryCode: p.subCategoryCode,
  };
}

/**
 * PATCH parcial: solo los campos modificados. Categoría y subcategoría van
 * juntas si cambia cualquiera de las dos (la API valida que correspondan).
 */
function changedFields(
  values: ProductFormValues,
  dirty: Partial<Record<keyof ProductFormValues, boolean>>,
): Partial<ProductInput> {
  const changes: Partial<ProductInput> = {};
  if (dirty.upcCode) changes.upcCode = values.upcCode;
  if (dirty.upcDescription) changes.upcDescription = values.upcDescription || null;
  if (dirty.categoryCode || dirty.subCategoryCode) {
    changes.categoryCode = values.categoryCode;
    changes.subCategoryCode = values.subCategoryCode;
  }
  return changes;
}
