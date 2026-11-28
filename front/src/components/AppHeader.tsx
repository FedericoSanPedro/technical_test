"use client";

import Link from "next/link";
import { useAuth } from "@/lib/auth";

const ROLE_LABEL = { admin: "Administrador", manager: "Manager (solo lectura)" } as const;

export function AppHeader() {
  const { user, logout } = useAuth();

  return (
    <header className="border-b border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-950">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3">
        <Link href={user ? "/products" : "/login"} className="text-lg font-semibold">
          Catálogo UPC
        </Link>
        {user && (
          <div className="flex items-center gap-4 text-sm">
            <span className="text-zinc-600 dark:text-zinc-400">
              {user.email} · {ROLE_LABEL[user.role]}
            </span>
            <button
              type="button"
              onClick={logout}
              className="rounded-md border border-zinc-300 px-3 py-1.5 hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800"
            >
              Cerrar sesión
            </button>
          </div>
        )}
      </div>
    </header>
  );
}
