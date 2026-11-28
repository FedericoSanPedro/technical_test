/**
 * URL pública de la API. No es un secreto: NEXT_PUBLIC_ la incluye en el
 * JavaScript del navegador. Se referencia literal para que Next la reemplace
 * en el build.
 */
export const API_URL = (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3000").replace(
  /\/+$/,
  "",
);
