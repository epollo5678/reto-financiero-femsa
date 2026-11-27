import Link from "next/link";
import { Plus } from "lucide-react";
import { rpc } from "@/lib/db";
import { str, type SP } from "@/lib/filtros";
import { fmt } from "@/lib/utils";
import { Button } from "@/components/ui";
import { PageHeader } from "@/components/app/shell";
import { ListaReglas, type ReglaFila } from "@/components/app/lista-reglas";
import { ConstructorReglas, type Catalogos, type ReglaEdit } from "@/components/app/constructor-reglas";

const NUEVA: ReglaEdit = {
  nombre: "", riesgo: "", tipo: "no_deben_coexistir", severidad: "media", activa: true,
  definicion: { lado_a: {}, lado_b: {}, filtros: {}, excepciones: [] },
};

export default async function ReglasPage({ searchParams }: { searchParams: SP }) {
  const editar = str(searchParams.editar);
  const [reglas, cat, det] = await Promise.all([
    rpc<(ReglaFila & { riesgo: string; definicion: ReglaEdit["definicion"] })[]>("app_reglas"),
    rpc<Catalogos>("app_catalogos"),
    editar ? rpc<{ regla: (ReglaEdit & { id: string }) | null; historial: { version: number; cambiado_por: string; cambiado_en: string; accion: string; activa: boolean }[] }>("app_regla", { p_id: editar }) : null,
  ]);
  const inicial: ReglaEdit = det?.regla
    ? {
        id: det.regla.id, nombre: det.regla.nombre, riesgo: det.regla.riesgo ?? "", tipo: det.regla.tipo, severidad: det.regla.severidad,
        activa: det.regla.activa,
        definicion: { lado_a: det.regla.definicion.lado_a ?? {}, lado_b: det.regla.definicion.lado_b ?? {},
                      filtros: det.regla.definicion.filtros ?? {}, excepciones: det.regla.definicion.excepciones ?? [] },
      }
    : NUEVA;
  return (
    <>
      <PageHeader eyebrow="Constructor de reglas" title={<>Reglas que son <em className="text-signal-gradient">datos</em>, no código</>}>
        <Button asChild variant="outline"><Link href="/reglas"><Plus />Nueva regla</Link></Button>
      </PageHeader>
      <div className="grid gap-12 xl:grid-cols-[340px_1fr]">
        <div className="pl-4">
          <ListaReglas reglas={reglas} actual={editar} />
          {det?.historial && det.historial.length > 0 && (
            <div className="mt-10">
              <div className="eyebrow mb-3">Historial de {editar}</div>
              <ol className="relative space-y-3 border-l border-white/[0.08] pl-5">
                {det.historial.map((h) => (
                  <li key={h.version} className="relative text-[12px]">
                    <span className="absolute -left-[23.5px] top-1.5 h-2 w-2 rounded-full border border-white/30 bg-ink" />
                    <div><span className="font-mono text-signal-soft">v{h.version}</span> · {h.accion}{h.activa ? "" : " (inactiva)"}</div>
                    <div className="text-[11px] text-muted-foreground">{h.cambiado_por} · {fmt.fechaHora(h.cambiado_en)}</div>
                  </li>
                ))}
              </ol>
            </div>
          )}
        </div>
        <ConstructorReglas inicial={inicial} cat={cat} />
      </div>
    </>
  );
}
