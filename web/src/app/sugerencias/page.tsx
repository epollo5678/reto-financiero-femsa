import Link from "next/link";
import { rpc } from "@/lib/db";
import { str, type SP } from "@/lib/filtros";
import { cn } from "@/lib/utils";
import { PageHeader } from "@/components/app/shell";
import { Empty } from "@/components/app/common";
import { SugerenciaCard, type Sugerencia } from "@/components/app/sugerencia-card";

const ESTADOS = [["pendiente", "Pendientes"], ["aceptada", "Aceptadas"], ["rechazada", "Rechazadas"], ["todas", "Todas"]];

export default async function SugerenciasPage({ searchParams }: { searchParams: SP }) {
  const estado = str(searchParams.estado) ?? "pendiente";
  const sug = await rpc<Sugerencia[]>("app_sugerencias", { p_estado: estado });
  return (
    <>
      <PageHeader eyebrow="Reglas sugeridas" title={<>El grafo <em className="text-signal-gradient">propone</em>.<br />Tú decides.</>}>
        <div className="flex h-9 items-center rounded-full border border-white/[0.07] bg-white/[0.02] p-1">
          {ESTADOS.map(([v, t]) => (
            <Link key={v} href={`/sugerencias?estado=${v}`}
                  className={cn("h-7 rounded-full px-3.5 text-[12.5px] leading-7 transition", estado === v ? "bg-bone text-ink" : "text-muted-foreground hover:text-foreground")}>{t}</Link>
          ))}
        </div>
      </PageHeader>
      {sug.length === 0 ? <Empty>Nada en este estado.</Empty> : (
        <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
          {sug.map((s, i) => <SugerenciaCard key={s.id} s={s} i={i} />)}
        </div>
      )}
    </>
  );
}
