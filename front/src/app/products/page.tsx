"use client";

import { RequireAuth } from "@/components/RequireAuth";

// Página protegida mínima para el flujo de login. El listado llega en el paso 16.
export default function ProductsPage() {
  return (
    <RequireAuth>
      <h1 className="text-2xl font-semibold">Productos</h1>
    </RequireAuth>
  );
}
