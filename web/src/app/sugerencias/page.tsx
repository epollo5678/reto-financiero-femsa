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
      <PageHeader
        title="Reglas sugeridas"
        subtitle="El sistema propone reglas nuevas a partir del grafo (relaciones raras, combinaciones de grupos no contempladas y patrones que casi siempre se cumplen) y del feedback de Auditoría. Cada propuesta trae su evidencia; tú decides."
      />
      <div className="mb-4 inline-flex rounded-lg bg-secondary p-1">
        {ESTADOS.map(([v, t]) => (
          <Link key={v} href={`/sugerencias?estado=${v}`}
                className={cn("rounded-md px-3 py-1 text-[13px]", estado === v ? "bg-card font-medium shadow-sm" : "text-muted-foreground")}>{t}</Link>
        ))}
      </div>
      {sug.length === 0 ? <Empty>No hay sugerencias en este estado.</Empty> : (
        <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
          {sug.map((s) => <SugerenciaCard key={s.id} s={s} />)}
        </div>
      )}
    </>
  );
}
