import type { Metadata } from "next";
import localFont from "next/font/local";
import { Inter } from "next/font/google";
import { Suspense } from "react";
import "./globals.css";
import { rpc } from "@/lib/db";
import { auditorActual } from "@/lib/auditor";
import { Filtros, Navegacion } from "@/components/app/shell";
import { TooltipProvider } from "@/components/ui";

export const dynamic = "force-dynamic";

// Inter: la sans más legible para cifras y tablas (la más cercana a SF Pro en la web)
const inter = Inter({ subsets: ["latin"], variable: "--font-sans", display: "swap" });
const geistMono = localFont({ src: "./fonts/GeistMonoVF.woff", variable: "--font-geist-mono", weight: "100 900" });

export const metadata: Metadata = {
  title: "LedgerGraph",
  description: "Revisión del 100% de los registros de diario con reglas variables y un grafo contable explicable.",
};

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const [cat, sug] = await Promise.all([
    rpc<Parameters<typeof Filtros>[0]["cat"] & { auditores: { id: string; nombre: string }[] }>("app_catalogos"),
    rpc<unknown[]>("app_sugerencias", { p_estado: "pendiente" }),
  ]);
  return (
    <html lang="es">
      <body className={`${inter.variable} ${geistMono.variable} font-sans`}>
        <TooltipProvider>
          <header className="sticky top-0 z-40 print:hidden">
            <Suspense>
              <Navegacion pendientes={sug.length} auditores={cat.auditores} auditor={auditorActual()} />
            </Suspense>
            <Suspense>
              <Filtros cat={cat} />
            </Suspense>
          </header>
          <main className="mx-auto max-w-[1240px] px-8 pb-28 pt-14 print:p-0">{children}</main>
        </TooltipProvider>
      </body>
    </html>
  );
}
