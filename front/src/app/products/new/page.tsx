"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ProductForm } from "@/components/ProductForm";
import { RequireAuth } from "@/components/RequireAuth";
import { EMPTY_PRODUCT } from "@/lib/product-schema";
import { createProduct } from "@/lib/products-api";

export default function NewProductPage() {
  const router = useRouter();

  return (
    <RequireAuth adminOnly>
      <section className="flex flex-col gap-4">
        <Link href="/products" className="text-sm text-zinc-600 hover:underline dark:text-zinc-400">
          ← Volver al listado
        </Link>
        <h1 className="text-2xl font-semibold">Nuevo producto</h1>
        <ProductForm
          defaultValues={EMPTY_PRODUCT}
          submitLabel="Crear producto"
          cancelHref="/products"
          onSubmit={async (values) => {
            const created = await createProduct({
              ...values,
              upcDescription: values.upcDescription || null,
            });
            router.push(`/products/${created.id}`);
          }}
        />
      </section>
    </RequireAuth>
  );
}
