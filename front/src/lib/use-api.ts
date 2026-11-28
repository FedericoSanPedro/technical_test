"use client";

import { useCallback, useEffect, useState } from "react";
import { ApiError, apiFetch } from "./api";

interface Result<T> {
  key: string;
  data?: T;
  error?: ApiError;
}

/**
 * GET a la API con estados de carga y error, y `reload()` para reintentar.
 * El resultado se guarda junto con la clave del pedido: "cargando" es
 * simplemente "todavía no hay resultado para esta clave" (sin setState
 * sincrónico dentro del efecto).
 */
export function useApiGet<T>(path: string) {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<Result<T> | null>(null);
  const key = `${path}#${attempt}`;

  useEffect(() => {
    let cancelled = false;
    apiFetch<T>(path).then(
      (data) => !cancelled && setResult({ key, data }),
      (error: unknown) =>
        !cancelled &&
        setResult({
          key,
          error: error instanceof ApiError ? error : new ApiError(0, "Error inesperado"),
        }),
    );
    return () => {
      cancelled = true;
    };
  }, [path, key]);

  const current = result?.key === key ? result : null;
  const reload = useCallback(() => setAttempt((n) => n + 1), []);

  return { data: current?.data, error: current?.error, loading: current === null, reload };
}
