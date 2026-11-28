import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // create-next-app 16 activa Cache Components y Partial Prefetching por
  // defecto. Este Front renderiza del lado del cliente (el token vive en el
  // navegador), así que se desactivan para no agregar cacheo en el servidor.
  cacheComponents: false,
  partialPrefetching: false,
  // No anunciar la tecnología del servidor.
  poweredByHeader: false,
  // `next dev` crea un AGENTS.md con instrucciones para agentes de IA cuando
  // detecta uno en la sesión. El proyecto no lo necesita: se desactiva.
  agentRules: false,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
