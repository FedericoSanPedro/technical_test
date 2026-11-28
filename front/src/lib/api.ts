import { API_URL } from "./config";
import { clearToken, readToken } from "./token-storage";

/** Error de un campo, tal como lo devuelve la API. */
export interface FieldError {
  field: string;
  message: string;
}

/** Error de la API con su formato uniforme { statusCode, message, errors? }. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly errors: FieldError[] = [],
  ) {
    super(message);
    this.name = "ApiError";
  }

  /** Mensaje del primer error de un campo, si lo hay. */
  fieldMessage(field: string): string | undefined {
    return this.errors.find((e) => e.field === field)?.message;
  }
}

/** Evento que dispara el cliente cuando la API responde 401 (token inválido o vencido). */
export const SESSION_EXPIRED_EVENT = "upc:session-expired";

interface RequestOptions {
  method?: "GET" | "POST" | "PATCH" | "DELETE";
  body?: unknown;
  /** false solo para el login. */
  auth?: boolean;
}

/**
 * fetch a la API. El token va SIEMPRE en el header Authorization: Bearer
 * (también en POST/PATCH/DELETE), nunca en el body ni en la URL.
 */
export async function apiFetch<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = "GET", body, auth = true } = options;
  const headers: Record<string, string> = { Accept: "application/json" };
  if (body !== undefined) headers["Content-Type"] = "application/json";

  if (auth) {
    const token = readToken();
    if (token) headers.Authorization = `Bearer ${token}`;
  }

  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, "No se pudo conectar con la API. ¿Está levantada?");
  }

  if (response.status === 204) return undefined as T;

  const data: unknown = await response.json().catch(() => null);

  if (!response.ok) {
    const { message, errors } = (data ?? {}) as { message?: string; errors?: FieldError[] };
    if (response.status === 401 && auth) {
      // Token vencido o inválido: se descarta y la app vuelve al login.
      clearToken();
      window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT));
    }
    throw new ApiError(response.status, message ?? `Error ${response.status}`, errors ?? []);
  }

  return data as T;
}
