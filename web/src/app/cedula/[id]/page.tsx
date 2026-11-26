import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, FileDown } from "lucide-react";
import { rpc } from "@/lib/db";
import { fmt } from "@/lib/utils";
import { Markdown } from "@/lib/markdown";
import { Button, Card } from "@/components/ui";
import { BotonImprimir } from "@/components/app/imprimir";

interface Cedula { id: number; doc_id: string | null; tipo: string; markdown: string; modelo: string; creado_en: string; auditor_nombre: string | null }

export default async function CedulaPage({ params }: { params: { id: string } }) {
  const c = await rpc<Cedula | null>("app_cedula", { p_id: Number(params.id) });
  if (!c) notFound();
  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 print:hidden">
        <Link href={c.doc_id ? `/documento/${encodeURIComponent(c.doc_id)}` : "/"} className="inline-flex items-center gap-1 text-[13px] text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-3.5 w-3.5" />{c.doc_id ? "Volver al documento" : "Volver al resumen"}
        </Link>
        <div className="flex gap-2">
          <BotonImprimir />
          <Button asChild variant="outline"><a href={`/api/cedula/${c.id}/docx`}><FileDown />Word (.docx)</a></Button>
        </div>
      </div>
      <Card className="mx-auto max-w-3xl p-8 print:max-w-none print:border-0 print:p-0 print:shadow-none">
        <div className="mb-4 flex items-center justify-between text-[11px] uppercase tracking-wide text-muted-foreground">
          <span>LedgerGraph · Auditoría Interna Financiera</span>
          <span>{c.tipo === "documento" ? "Cédula de documento" : "Resumen del periodo"} #{c.id}</span>
        </div>
        <Markdown texto={c.markdown} />
        <div className="mt-6 text-[11px] text-muted-foreground">
          Generada el {fmt.fechaHora(c.creado_en)}{c.auditor_nombre ? ` por ${c.auditor_nombre}` : ""} · modelo {c.modelo}
        </div>
      </Card>
    </>
  );
}
