"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useAuth } from "@/lib/auth";

/**
 * Muestra el contenido solo con sesión; si no hay, redirige a /login.
 * Es comodidad de UI: la protección real la aplica la API (401/403).
 */
export function RequireAuth({ children }: { children: React.ReactNode }) {
  const { user, ready } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (ready && !user) router.replace("/login");
  }, [ready, user, router]);

  if (!ready || !user) {
    return <p className="p-8 text-center text-zinc-500">Cargando…</p>;
  }
  return <>{children}</>;
}
