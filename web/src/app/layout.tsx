import type { Metadata } from "next";
import localFont from "next/font/local";
import { Suspense } from "react";
import "./globals.css";
import { rpc } from "@/lib/db";
import { auditorActual } from "@/lib/auditor";
import { Filtros, Sidebar } from "@/components/app/shell";
import { TooltipProvider } from "@/components/ui";

export const dynamic = "force-dynamic";

const geistSans = localFont({ src: "./fonts/GeistVF.woff", variable: "--font-geist-sans", weight: "100 900" });
const geistMono = localFont({ src: "./fonts/GeistMonoVF.woff", variable: "--font-geist-mono", weight: "100 900" });

export const metadata: Metadata = {
  title: "LedgerGraph · Auditoría de registros de diario",
  description: "Revisión del 100% de los registros de diario con reglas variables y un grafo contable explicable.",
};

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const [cat, sug] = await Promise.all([
    rpc<Parameters<typeof Filtros>[0]["cat"]>("app_catalogos"),
    rpc<unknown[]>("app_sugerencias", { p_estado: "pendiente" }),
  ]);
  return (
    <html lang="es">
      <body className={`${geistSans.variable} ${geistMono.variable} font-sans`}>
        <TooltipProvider>
          <Suspense>
            <Sidebar pendientes={sug.length} />
          </Suspense>
          <div className="pl-60 print:pl-0">
            <header className="sticky top-0 z-20 border-b bg-background/85 px-8 py-3 backdrop-blur print:hidden">
              <Suspense>
                <Filtros cat={cat} auditor={auditorActual()} />
              </Suspense>
            </header>
            <main className="px-8 py-6 print:p-0">{children}</main>
          </div>
        </TooltipProvider>
      </body>
    </html>
  );
}
