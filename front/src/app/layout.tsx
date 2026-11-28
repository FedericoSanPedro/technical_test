import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Catálogo UPC",
  description: "Catálogo de productos con código UPC",
};

// Se usan las fuentes del sistema (ver globals.css): next/font/google
// descargaría las fuentes de Google en cada build.
export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es" className="h-full antialiased">
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
