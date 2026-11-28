"use client";

import Link from "next/link";
import { RequireAuth } from "@/components/RequireAuth";
import { ErrorMessage, Loading } from "@/components/StatusMessage";
import { useAuth } from "@/lib/auth";
import { formatDate } from "@/lib/format";
import type { ProductPage } from "@/lib/types";
import { useApiGet } from "@/lib/use-api";

export default function ProductsPage() {
  return (
    <RequireAuth>
      <ProductsTable />
    </RequireAuth>
  );
}

/**
 * Tabla con TODOS los productos del catálogo (HU-02): GET /products sin
 * parámetros devuelve el catálogo completo, y el total queda a la vista.
 */
function ProductsTable() {
  const { isAdmin } = useAuth();
  const { data, error, loading, reload } = useApiGet<ProductPage>("/products");

  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h1 className="text-2xl font-semibold">Productos</h1>
        <div className="flex items-center gap-4">
          {data && (
            <p className="text-sm text-zinc-600 dark:text-zinc-400">
              {data.total} {data.total === 1 ? "producto" : "productos"}
            </p>
          )}
          {/* HU-04: el manager no ve acciones de escritura (la API igual responde 403). */}
          {isAdmin ? (
            <Link
              href="/products/new"
              className="rounded-md bg-zinc-900 px-3 py-1.5 text-sm font-medium text-white hover:bg-zinc-700 dark:bg-zinc-100 dark:text-zinc-900"
            >
              Nuevo producto
            </Link>
          ) : (
            <span className="rounded-md bg-zinc-100 px-2 py-1 text-xs text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400">
              Modo solo lectura
            </span>
          )}
        </div>
      </div>

      {loading && <Loading text="Cargando productos…" />}
      {error && <ErrorMessage error={error} onRetry={reload} />}
      {data && data.data.length === 0 && (
        <p className="py-8 text-center text-zinc-500">No hay productos cargados.</p>
      )}

      {data && data.data.length > 0 && (
        <div className="overflow-x-auto rounded-lg border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-950">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-zinc-200 bg-zinc-50 text-xs uppercase tracking-wide text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900">
              <tr>
                <th scope="col" className="px-3 py-2">Descripción</th>
                <th scope="col" className="px-3 py-2">UPC</th>
                <th scope="col" className="px-3 py-2">Categoría</th>
                <th scope="col" className="px-3 py-2">Subcategoría</th>
                <th scope="col" className="px-3 py-2 whitespace-nowrap">Fecha de alta</th>
                <th scope="col" className="px-3 py-2 whitespace-nowrap">Fecha de modificación</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
              {data.data.map((p) => (
                <tr key={p.id} className="hover:bg-zinc-50 dark:hover:bg-zinc-900">
                  <td className="px-3 py-2">
                    <Link href={`/products/${p.id}`} className="font-medium hover:underline">
                      {p.upcDescription ?? <span className="italic text-zinc-400">Sin descripción</span>}
                    </Link>
                  </td>
                  <td className="px-3 py-2 font-mono">{p.upcCode}</td>
                  <td className="px-3 py-2" title={p.categoryCode}>{p.categoryName}</td>
                  <td className="px-3 py-2" title={p.subCategoryCode}>{p.subCategoryName}</td>
                  <td className="px-3 py-2 whitespace-nowrap" title={p.dateAdded}>{formatDate(p.dateAdded)}</td>
                  <td className="px-3 py-2 whitespace-nowrap" title={p.updatedDate}>{formatDate(p.updatedDate)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
