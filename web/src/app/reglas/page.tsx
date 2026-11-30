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
  const activas = reglas.filter((r) => r.activa).length;
  const delSocio = reglas.filter((r) => r.origen === "socio").length;
  const delEquipo = reglas.filter((r) => r.origen === "equipo").length;
  return (
    <>
      <PageHeader
        eyebrow="Constructor de reglas"
        title={<>Cambia la regla.<br /><span className="text-azul-gradient">Mira el efecto.</span></>}
        subtitle={`${delSocio} reglas del socio y ${delEquipo} propuestas del equipo · ${activas} activas. Cada cambio se recalcula sobre todo el universo.`}
      >
        <Button asChild size="lg"><Link href="/reglas"><Plus />Nueva regla</Link></Button>
      </PageHeader>
      <div className="grid items-start gap-10 xl:grid-cols-[380px_1fr]">
        <aside className="space-y-10">
          <ListaReglas reglas={reglas} actual={editar} />
          {det?.historial && det.historial.length > 0 && (
            <section className="tile p-7">
              <h2 className="text-[19px] font-semibold tracking-[-0.02em] text-tinta">Historial de {editar}</h2>
              <ol className="relative mt-6 space-y-6 pl-7 before:absolute before:bottom-2 before:left-[7px] before:top-2 before:w-px before:bg-gris-linea">
                {det.historial.map((h, i) => (
                  <li key={h.version} className="relative">
                    <span className={`absolute -left-7 top-1 grid h-[15px] w-[15px] place-items-center rounded-full border-2 bg-white ${i === 0 ? "border-azul" : "border-gris-linea"}`}>
                      {i === 0 && <span className="h-[5px] w-[5px] rounded-full bg-azul" />}
                    </span>
                    <div className="flex items-baseline gap-2">
                      <span className="num text-[15px] font-semibold text-tinta">v{h.version}</span>
                      <span className="text-[15px] text-tinta">{h.accion}</span>
                      {!h.activa && <span className="rounded-full bg-black/[0.05] px-2 py-0.5 text-[12px] text-gris">inactiva</span>}
                    </div>
                    <div className="mt-0.5 text-[13px] text-gris">{h.cambiado_por} · {fmt.fechaHora(h.cambiado_en)}</div>
                  </li>
                ))}
              </ol>
            </section>
          )}
        </aside>
        <ConstructorReglas inicial={inicial} cat={cat} />
      </div>
    </>
  );
}
