import Link from "next/link";
import { rpc } from "@/lib/db";
import { str, type SP } from "@/lib/filtros";
import { cn, fmt } from "@/lib/utils";
import { PageHeader } from "@/components/app/shell";
import { Empty } from "@/components/app/common";
import { SugerenciaCard, type Sugerencia } from "@/components/app/sugerencia-card";

const ESTADOS = [["pendiente", "Pendientes"], ["aceptada", "Aceptadas"], ["rechazada", "Rechazadas"], ["todas", "Todas"]];

export default async function SugerenciasPage({ searchParams }: { searchParams: SP }) {
  const estado = str(searchParams.estado) ?? "pendiente";
  const sug = await rpc<Sugerencia[]>("app_sugerencias", { p_estado: estado });
  const docs = sug.reduce((s, x) => s + (x.evidencia?.soporte_docs ?? 0), 0);
  return (
    <>
      <PageHeader
        centrado
        eyebrow="Reglas sugeridas"
        title={<>El grafo <span className="text-azul-gradient">propone</span>.<br />Tú decides.</>}
        subtitle={sug.length > 0 ? `${fmt.int(sug.length)} ${sug.length === 1 ? "sugerencia" : "sugerencias"} · ${fmt.int(docs)} documentos de soporte.` : undefined}
      >
        <nav className="mx-auto mt-2 inline-flex rounded-full bg-black/[0.05] p-1" aria-label="Estado">
          {ESTADOS.map(([v, t]) => (
            <Link key={v} href={`/sugerencias?estado=${v}`} aria-current={estado === v ? "page" : undefined}
                  className={cn("rounded-full px-5 py-2 text-[14px] font-medium transition-all",
                    estado === v ? "bg-white text-tinta shadow-sm" : "text-gris hover:text-tinta")}>{t}</Link>
          ))}
        </nav>
      </PageHeader>
      {sug.length === 0 ? <Empty>Nada en este estado.</Empty> : (
        <div className="grid gap-5 md:grid-cols-2 2xl:grid-cols-3">
          {sug.map((s, i) => <SugerenciaCard key={s.id} s={s} i={i} />)}
        </div>
      )}
    </>
  );
}
