/**
 * Guarda el JWT en localStorage, como pide el enunciado.
 *
 * Trade-off (documentado en el README): cualquier script que corra en la página
 * puede leer localStorage, así que un XSS podría robar el token. Mitigaciones:
 * el token vence (8h), React escapa el contenido por defecto y no se usa
 * dangerouslySetInnerHTML. La alternativa más segura es una cookie httpOnly
 * emitida por un route handler de Next que haga de proxy (BFF).
 *
 * Se expone como "external store" para React (useSyncExternalStore): los
 * componentes se actualizan cuando el token cambia, también desde otra pestaña.
 */

const TOKEN_KEY = "upc.accessToken";

export type Role = "admin" | "manager";

/** Datos del payload que usa la UI. La autorización real la hace la API. */
export interface SessionUser {
  id: number;
  email: string;
  role: Role;
  /** Vencimiento en ms (epoch). */
  expiresAt: number;
}

const listeners = new Set<() => void>();

function emit(): void {
  listeners.forEach((listener) => listener());
}

export function subscribeToken(listener: () => void): () => void {
  listeners.add(listener);
  // "storage" llega cuando otra pestaña cambia el token (login/logout).
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

export function readToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function saveToken(token: string): void {
  localStorage.setItem(TOKEN_KEY, token);
  emit();
}

export function clearToken(): void {
  localStorage.removeItem(TOKEN_KEY);
  emit();
}

/**
 * Decodifica el payload del JWT SIN verificar la firma (el Front no tiene ni
 * debe tener el secreto). Sirve solo para mostrar el rol y saber cuándo vence;
 * si alguien lo altera, la API lo rechaza con 401.
 */
export function decodeToken(token: string): SessionUser | null {
  try {
    const [, payload] = token.split(".");
    const base64 = payload.replace(/-/g, "+").replace(/_/g, "/");
    const json = JSON.parse(
      decodeURIComponent(
        atob(base64)
          .split("")
          .map((c) => "%" + c.charCodeAt(0).toString(16).padStart(2, "0"))
          .join(""),
      ),
    ) as { sub?: unknown; email?: unknown; role?: unknown; exp?: unknown };

    if (
      typeof json.sub !== "number" ||
      typeof json.email !== "string" ||
      (json.role !== "admin" && json.role !== "manager") ||
      typeof json.exp !== "number"
    ) {
      return null;
    }
    return { id: json.sub, email: json.email, role: json.role, expiresAt: json.exp * 1000 };
  } catch {
    return null;
  }
}
