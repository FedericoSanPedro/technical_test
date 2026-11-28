"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useAuth } from "@/lib/auth";

/** Redirige al listado si hay sesión, o al login si no. */
export default function Home() {
  const { user, ready } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (ready) router.replace(user ? "/products" : "/login");
  }, [ready, user, router]);

  return <p className="p-8 text-center text-zinc-500">Cargando…</p>;
}
