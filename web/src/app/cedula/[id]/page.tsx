import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, FileDown } from "lucide-react";
import { rpc } from "@/lib/db";
import { fmt } from "@/lib/utils";
import { Markdown } from "@/lib/markdown";
import { Button } from "@/components/ui";
import { BotonImprimir } from "@/components/app/imprimir";
import { Marca } from "@/components/app/shell";
import { Reveal } from "@/components/app/motion";

interface Cedula { id: number; doc_id: string | null; tipo: string; markdown: string; modelo: string; creado_en: string; auditor_nombre: string | null }

/** La cédula se presenta como una hoja de papel sobre la mesa oscura (y se imprime igual). */
export default async function CedulaPage({ params }: { params: { id: string } }) {
  const c = await rpc<Cedula | null>("app_cedula", { p_id: Number(params.id) });
  if (!c) notFound();
  return (
    <>
      <div className="mb-10 flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link href={c.doc_id ? `/documento/${encodeURIComponent(c.doc_id)}` : "/"}
              className="group inline-flex items-center gap-2 font-mono text-[10.5px] uppercase tracking-[0.14em] text-muted-foreground transition hover:text-foreground">
          <ArrowLeft className="h-3.5 w-3.5 transition group-hover:-translate-x-0.5" />{c.doc_id ? "Documento" : "Resumen"}
        </Link>
        <div className="flex gap-2">
          <BotonImprimir />
          <Button asChild variant="outline"><a href={`/api/cedula/${c.id}/docx`}><FileDown />Word</a></Button>
        </div>
      </div>
      <Reveal y={30}>
        <article className="mx-auto max-w-[820px] rounded-[6px] bg-[#f6f3ec] px-16 py-14 text-[#1a1a1a] shadow-[0_60px_120px_-40px_rgba(0,0,0,0.9),0_0_0_1px_rgba(255,255,255,0.04)] print:max-w-none print:rounded-none print:p-0 print:shadow-none
                            [&_h1]:font-serif [&_h1]:text-[34px] [&_h1]:font-normal [&_h1]:leading-tight [&_h2]:font-serif [&_h2]:text-[22px] [&_h2]:font-normal [&_h3]:font-serif [&_h3]:font-normal
                            [&_.text-muted-foreground]:text-[#6b6860] [&_td]:border-[#d9d4c7] [&_th]:border-[#d9d4c7] [&_tr]:border-[#d9d4c7]">
          <header className="mb-10 flex items-center justify-between border-b border-[#d9d4c7] pb-5">
            <div className="flex items-center gap-3">
              <div className="rounded-md bg-[#08090b] p-1.5"><Marca className="h-5 w-5" /></div>
              <div>
                <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#6b6860]">LedgerGraph · Auditoría Interna Financiera</div>
                <div className="font-serif text-[18px] leading-tight">{c.tipo === "documento" ? "Cédula de documento" : "Resumen del periodo"}</div>
              </div>
            </div>
            <div className="text-right font-mono text-[10px] uppercase tracking-[0.12em] text-[#6b6860]">
              <div>Nº {String(c.id).padStart(4, "0")}</div>
              {c.doc_id && <div className="mt-1 text-[#1a1a1a]">{c.doc_id}</div>}
            </div>
          </header>
          <Markdown texto={c.markdown} />
          <footer className="mt-12 flex justify-between border-t border-[#d9d4c7] pt-4 font-mono text-[10px] uppercase tracking-[0.12em] text-[#6b6860]">
            <span>{fmt.fechaHora(c.creado_en)}{c.auditor_nombre ? ` · ${c.auditor_nombre}` : ""}</span>
            <span>{c.modelo}</span>
          </footer>
        </article>
      </Reveal>
    </>
  );
}
