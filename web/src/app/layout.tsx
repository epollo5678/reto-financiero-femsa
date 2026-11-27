import type { Metadata } from "next";
import localFont from "next/font/local";
import { Instrument_Serif } from "next/font/google";
import { Suspense } from "react";
import "./globals.css";
import { rpc } from "@/lib/db";
import { auditorActual } from "@/lib/auditor";
import { Filtros, Sidebar } from "@/components/app/shell";
import { TooltipProvider } from "@/components/ui";

export const dynamic = "force-dynamic";

const geistSans = localFont({ src: "./fonts/GeistVF.woff", variable: "--font-geist-sans", weight: "100 900" });
const geistMono = localFont({ src: "./fonts/GeistMonoVF.woff", variable: "--font-geist-mono", weight: "100 900" });
const serif = Instrument_Serif({ subsets: ["latin"], weight: "400", style: ["normal", "italic"], variable: "--font-serif" });

export const metadata: Metadata = {
  title: "LedgerGraph",
  description: "Revisión del 100% de los registros de diario con reglas variables y un grafo contable explicable.",
};

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const [cat, sug] = await Promise.all([
    rpc<Parameters<typeof Filtros>[0]["cat"]>("app_catalogos"),
    rpc<unknown[]>("app_sugerencias", { p_estado: "pendiente" }),
  ]);
  return (
    <html lang="es">
      <body className={`${geistSans.variable} ${geistMono.variable} ${serif.variable} font-sans`}>
        <TooltipProvider>
          <Suspense>
            <Sidebar pendientes={sug.length} />
          </Suspense>
          <div className="pl-[76px] print:pl-0">
            <header className="sticky top-0 z-30 border-b border-white/[0.05] bg-[#08090b]/70 px-10 py-3.5 backdrop-blur-xl print:hidden">
              <Suspense>
                <Filtros cat={cat} auditor={auditorActual()} />
              </Suspense>
            </header>
            <main className="mx-auto max-w-[1480px] px-10 pb-24 pt-12 print:p-0">{children}</main>
          </div>
        </TooltipProvider>
      </body>
    </html>
  );
}
