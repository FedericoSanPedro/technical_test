"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useAuth } from "@/lib/auth";

/**
 * Muestra el contenido solo con sesión; si no hay, redirige a /login.
 * Con `adminOnly`, un manager ve un aviso en lugar del contenido.
 * Es comodidad de UI: la protección real la aplica la API (401/403).
 */
export function RequireAuth({
  children,
  adminOnly = false,
}: {
  children: React.ReactNode;
  adminOnly?: boolean;
}) {
  const { user, ready, isAdmin } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (ready && !user) router.replace("/login");
  }, [ready, user, router]);

  if (!ready || !user) {
    return <p className="p-8 text-center text-zinc-500">Cargando…</p>;
  }
  if (adminOnly && !isAdmin) {
    return (
      <div className="flex flex-col items-center gap-3 p-8 text-center">
        <p>Tu usuario es de solo lectura: no puede crear ni modificar productos.</p>
        <Link href="/products" className="text-sm underline">Volver al listado</Link>
      </div>
    );
  }
  return <>{children}</>;
}
