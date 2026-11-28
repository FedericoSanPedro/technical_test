"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { RequireAuth } from "@/components/RequireAuth";
import { ErrorMessage, Loading } from "@/components/StatusMessage";
import { ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatDate } from "@/lib/format";
import { deleteProduct } from "@/lib/products-api";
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
  const router = useRouter();
  const { isAdmin } = useAuth();
  // El id se pasa tal cual: la API valida (400 si no es un entero, 404 si no existe).
  const { data: product, error, loading, reload } = useApiGet<Product>(
    `/products/${encodeURIComponent(id)}`,
  );

  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  async function confirmDelete(productId: number) {
    setDeleting(true);
    setDeleteError(null);
    try {
      await deleteProduct(productId);
      router.push("/products");
    } catch (e) {
      // Ej.: 404 si otro usuario ya lo eliminó, 403 si no es admin.
      setDeleteError(e instanceof ApiError ? e.message : "No se pudo eliminar el producto");
      setDeleting(false);
    }
  }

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
            {/* HU-04: el manager no ve acciones de escritura (la API igual responde 403). */}
            {isAdmin && (
              <div className="flex gap-2">
                <Link
                  href={`/products/${product.id}/edit`}
                  className="rounded-md border border-zinc-300 px-3 py-1.5 text-sm hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800"
                >
                  Editar
                </Link>
                <button
                  type="button"
                  onClick={() => {
                    setDeleteError(null);
                    setConfirming(true);
                  }}
                  className="rounded-md border border-red-300 px-3 py-1.5 text-sm text-red-700 hover:bg-red-50 dark:border-red-800 dark:text-red-400 dark:hover:bg-red-950"
                >
                  Eliminar
                </button>
              </div>
            )}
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

          {isAdmin && (
            <ConfirmDialog
              open={confirming}
              title="Eliminar producto"
              confirmLabel="Eliminar"
              busy={deleting}
              error={deleteError}
              onCancel={() => setConfirming(false)}
              onConfirm={() => confirmDelete(product.id)}
            >
              <p>
                ¿Seguro que querés eliminar{" "}
                <strong>{product.upcDescription ?? "este producto"}</strong> (UPC{" "}
                <span className="font-mono">{product.upcCode}</span>)?
              </p>
              <p className="mt-2">Esta acción no se puede deshacer.</p>
            </ConfirmDialog>
          )}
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
