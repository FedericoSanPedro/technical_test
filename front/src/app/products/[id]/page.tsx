"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { RequireAuth } from "@/components/RequireAuth";
import { ErrorMessage, Loading } from "@/components/StatusMessage";
import { formatDate } from "@/lib/format";
import type { Product } from "@/lib/types";
import { useApiGet } from "@/lib/use-api";

export default function ProductDetailPage() {
  return (
    <RequireAuth>
      <ProductDetail />
    </RequireAuth>
  );
}

function ProductDetail() {
  const { id } = useParams<{ id: string }>();
  // El id se pasa tal cual: la API valida (400 si no es un entero, 404 si no existe).
  const { data: product, error, loading, reload } = useApiGet<Product>(
    `/products/${encodeURIComponent(id)}`,
  );

  return (
    <section className="flex flex-col gap-4">
      <Link href="/products" className="text-sm text-zinc-600 hover:underline dark:text-zinc-400">
        ← Volver al listado
      </Link>

      {loading && <Loading text="Cargando producto…" />}
      {error && <ErrorMessage error={error} onRetry={reload} />}

      {product && (
        <article className="rounded-lg border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-950">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <h1 className="mb-1 text-2xl font-semibold">
              {product.upcDescription ?? <span className="italic text-zinc-400">Sin descripción</span>}
            </h1>
            <Link
              href={`/products/${product.id}/edit`}
              className="rounded-md border border-zinc-300 px-3 py-1.5 text-sm hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800"
            >
              Editar
            </Link>
          </div>
          <p className="mb-6 font-mono text-sm text-zinc-500">UPC {product.upcCode}</p>

          <dl className="grid grid-cols-1 gap-x-8 gap-y-4 text-sm sm:grid-cols-2">
            <Field label="Id">{product.id}</Field>
            <Field label="Código UPC"><span className="font-mono">{product.upcCode}</span></Field>
            <Field label="Categoría">{product.categoryName} ({product.categoryCode})</Field>
            <Field label="Subcategoría">{product.subCategoryName} ({product.subCategoryCode})</Field>
            <Field label="Fecha de alta">
              <time dateTime={product.dateAdded}>{formatDate(product.dateAdded)}</time>
            </Field>
            <Field label="Fecha de modificación">
              <time dateTime={product.updatedDate}>{formatDate(product.updatedDate)}</time>
            </Field>
            <Field label="Creado por">{product.addedBy}</Field>
            <Field label="Modificado por">{product.modifiedBy}</Field>
          </dl>
        </article>
      )}
    </section>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-xs uppercase tracking-wide text-zinc-500">{label}</dt>
      <dd className="mt-0.5">{children}</dd>
    </div>
  );
}
