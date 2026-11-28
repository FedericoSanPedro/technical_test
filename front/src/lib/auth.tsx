"use client";

import { useRouter } from "next/navigation";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useSyncExternalStore,
} from "react";
import { apiFetch, SESSION_EXPIRED_EVENT } from "./api";
import {
  clearToken,
  decodeToken,
  readToken,
  saveToken,
  subscribeToken,
  type SessionUser,
} from "./token-storage";

interface AuthContextValue {
  user: SessionUser | null;
  /** false durante el render del servidor y la hidratación (todavía no se leyó localStorage). */
  ready: boolean;
  isAdmin: boolean;
  login(email: string, password: string): Promise<void>;
  logout(): void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const MAX_TIMEOUT_MS = 2 ** 31 - 1;

/** En el servidor no hay localStorage: `undefined` significa "todavía no se sabe". */
const serverSnapshot = (): undefined => undefined;

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const token = useSyncExternalStore(subscribeToken, readToken, serverSnapshot);
  const ready = token !== undefined;
  const user = useMemo(() => (token ? decodeToken(token) : null), [token]);

  const logout = useCallback(() => {
    clearToken();
    router.replace("/login");
  }, [router]);

  // Token guardado pero ilegible (alterado o de otra versión): se descarta.
  useEffect(() => {
    if (token && !user) clearToken();
  }, [token, user]);

  // Si la API responde 401, el cliente ya borró el token: volver al login.
  useEffect(() => {
    const onExpired = () => router.replace("/login");
    window.addEventListener(SESSION_EXPIRED_EVENT, onExpired);
    return () => window.removeEventListener(SESSION_EXPIRED_EVENT, onExpired);
  }, [router]);

  // Cierre automático al vencer el token (si ya venció, ms = 0: cierra al cargar).
  // setTimeout desborda por encima de 2^31-1 ms (~24 días) y dispararía al
  // instante: en ese caso no se programa (la API igual responde 401 al vencer).
  useEffect(() => {
    if (!user) return;
    const ms = Math.max(user.expiresAt - Date.now(), 0);
    if (ms > MAX_TIMEOUT_MS) return;
    const timer = setTimeout(logout, ms);
    return () => clearTimeout(timer);
  }, [user, logout]);

  const login = useCallback(async (email: string, password: string) => {
    const { accessToken } = await apiFetch<{ accessToken: string }>("/auth/login", {
      method: "POST",
      body: { email, password },
      auth: false,
    });
    if (!decodeToken(accessToken)) throw new Error("La API devolvió un token inesperado");
    saveToken(accessToken);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({ user, ready, isAdmin: user?.role === "admin", login, logout }),
    [user, ready, login, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth debe usarse dentro de <AuthProvider>");
  return ctx;
}
