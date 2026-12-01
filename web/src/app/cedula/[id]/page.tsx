import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft, FileDown } from "lucide-react";
import { rpc } from "@/lib/db";
import { fmt } from "@/lib/utils";
import { Markdown } from "@/lib/markdown";
import { Button } from "@/components/ui";
import { BotonImprimir } from "@/components/app/imprimir";
import { Marca } from "@/components/app/shell";
import { Reveal } from "@/components/app/motion";

interface Cedula { id: number; doc_id: string | null; tipo: string; markdown: string; modelo: string; creado_en: string; auditor_nombre: string | null }

/** La cédula se presenta como una hoja blanca sobre un fondo gris (y se imprime limpia, sin fondos). */
export default async function CedulaPage({ params }: { params: { id: string } }) {
  const c = await rpc<Cedula | null>("app_cedula", { p_id: Number(params.id) });
  if (!c) notFound();
  const titulo = c.tipo === "documento" ? "Cédula de documento" : "Resumen del periodo";
  return (
    <>
      <div className="mb-8 flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link href={c.doc_id ? `/documento/${encodeURIComponent(c.doc_id)}` : "/"}
              className="group inline-flex items-center gap-1 text-[15px] text-azul-texto hover:underline">
          <ChevronLeft className="h-4 w-4 transition group-hover:-translate-x-0.5" />{c.doc_id ? "Documento" : "Resumen"}
        </Link>
        <div className="flex gap-2">
          <BotonImprimir />
          <Button asChild variant="secondary"><a href={`/api/cedula/${c.id}/docx`}><FileDown />Word</a></Button>
        </div>
      </div>

      <div className="rounded-[36px] bg-gris-fondo px-4 py-12 md:px-10 md:py-20 print:rounded-none print:bg-transparent print:p-0">
        <Reveal y={24} className="print:!transform-none print:!opacity-100">
          <article className="mx-auto max-w-[820px] rounded-3xl bg-white px-8 py-12 text-tinta shadow-flota md:px-16 md:py-16
                              print:max-w-none print:rounded-none print:px-0 print:py-0 print:shadow-none
                              [&_.text-muted-foreground]:text-gris">
            <header className="mb-12 flex items-start justify-between gap-6 border-b border-black/[0.08] pb-8">
              <div className="flex items-center gap-3.5">
                <div className="grid h-11 w-11 place-items-center rounded-xl bg-gris-fondo print:border print:border-black/[0.12]"><Marca n={6} className="h-6 w-6" /></div>
                <div>
                  <div className="text-[13px] font-medium text-gris">Argus Audit · Auditoría Interna Financiera</div>
                  <div className="mt-0.5 text-[24px] font-semibold leading-tight tracking-[-0.025em] text-tinta">{titulo}</div>
                </div>
              </div>
              <div className="shrink-0 text-right">
                <div className="text-[13px] text-gris">Nº <span className="num font-semibold text-tinta">{String(c.id).padStart(4, "0")}</span></div>
                {c.doc_id && <div className="mt-1.5 rounded-full bg-black/[0.05] px-2.5 py-0.5 font-mono text-[13px] text-tinta print:bg-transparent print:px-0">{c.doc_id}</div>}
              </div>
            </header>
            <Markdown texto={c.markdown} />
            <footer className="mt-14 flex flex-wrap justify-between gap-2 border-t border-black/[0.08] pt-5 text-[13px] text-gris">
              <span>{fmt.fechaHora(c.creado_en)}{c.auditor_nombre ? ` · ${c.auditor_nombre}` : ""}</span>
              <span>{c.modelo}</span>
            </footer>
          </article>
        </Reveal>
      </div>
    </>
  );
}
