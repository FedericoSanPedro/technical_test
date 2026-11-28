import type { ApiError } from "@/lib/api";

export function Loading({ text = "Cargando…" }: { text?: string }) {
  return <p className="py-8 text-center text-zinc-500">{text}</p>;
}

/** Muestra el mensaje de la API (401 ya redirige al login antes de llegar acá). */
export function ErrorMessage({ error, onRetry }: { error: ApiError; onRetry?: () => void }) {
  return (
    <div
      role="alert"
      className="flex items-center justify-between gap-4 rounded-md bg-red-50 px-4 py-3 text-sm text-red-700 dark:bg-red-950 dark:text-red-300"
    >
      {/* Si la API indica errores por campo, esos son el detalle útil. */}
      {error.errors.length > 0 ? (
        <ul className="list-inside list-disc">
          {error.errors.map((e) => (
            <li key={`${e.field}:${e.message}`}>{e.message}</li>
          ))}
        </ul>
      ) : (
        <span>{error.message}</span>
      )}
      {onRetry && error.status !== 404 && (
        <button type="button" onClick={onRetry} className="font-medium underline">
          Reintentar
        </button>
      )}
    </div>
  );
}
