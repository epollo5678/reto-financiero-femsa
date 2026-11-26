import Link from "next/link";
import { Plus } from "lucide-react";
import { rpc } from "@/lib/db";
import { str, type SP } from "@/lib/filtros";
import { fmt } from "@/lib/utils";
import { Button, Card, CardContent, CardHeader, CardTitle } from "@/components/ui";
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
      <PageHeader
        title="Constructor de reglas"
        subtitle="Las reglas del socio y las que agregue Auditoría viven como datos en Supabase. Al guardar, la base de datos versiona la regla y recalcula sus excepciones en menos de un segundo."
      >
        <Button asChild><Link href="/reglas"><Plus />Nueva regla</Link></Button>
      </PageHeader>
      <div className="grid gap-4 xl:grid-cols-[320px_1fr]">
        <div>
          <ListaReglas reglas={reglas} actual={editar} />
          {det?.historial && det.historial.length > 0 && (
            <Card className="mt-3">
              <CardHeader className="pb-2"><CardTitle className="text-[13px]">Historial de {editar}</CardTitle></CardHeader>
              <CardContent>
                <ul className="space-y-1 text-[12px]">
                  {det.historial.map((h) => (
                    <li key={h.version} className="flex justify-between gap-2 border-b py-1">
                      <span>v{h.version} · {h.accion}{h.activa ? "" : " (inactiva)"}</span>
                      <span className="text-muted-foreground">{h.cambiado_por} · {fmt.fechaHora(h.cambiado_en)}</span>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          )}
        </div>
        <ConstructorReglas inicial={inicial} cat={cat} />
      </div>
    </>
  );
}
