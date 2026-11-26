import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { rpc } from "@/lib/db";
import { filtroDe, qsDe, type SP } from "@/lib/filtros";
import { fmt } from "@/lib/utils";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, Table, TBody, TD, TH, THead, TR } from "@/components/ui";
import { DocLink, Explicacion, Kpi, Prioridad, type Evidencia } from "@/components/app/common";
import { PageHeader } from "@/components/app/shell";
import { BarrasH, PorSociedad, TendenciaMensual } from "@/components/app/charts";
import { BotonResumenPeriodo } from "@/components/app/cedula";
import { MESES } from "@/lib/utils";

interface Resumen {
  kpis: {
    documentos: number; monto_total: number; docs_excepcion: number; monto_riesgo: number; docs_alta: number;
    docs_reglas: number; revisados: number; a_investigar: number; reglas_activas: number; sugerencias_pendientes: number;
  };
  mensual: { mes: number; docs: number; docs_excepcion: number; docs_alta: number; monto_excepcion: number }[];
  por_sociedad: { pais: string; sociedad: string; sociedad_nombre: string; docs: number; docs_excepcion: number; docs_alta: number; monto_excepcion: number; pct_excepcion: number }[];
  por_regla: { id: string; nombre: string; severidad: string; docs: number; monto: number }[];
  prioridad: Record<string, number>;
  top: { doc_id: string; usuario: string; pais: string; sociedad: string; monto_mxn: number; score: number; prioridad: string; reglas_violadas: string[]; explicacion: Evidencia[] }[];
}

export default async function ResumenPage({ searchParams }: { searchParams: SP }) {
  const r = await rpc<Resumen>("app_resumen", { f: filtroDe(searchParams) });
  const k = r.kpis;
  const pctExc = k.documentos ? (100 * k.docs_excepcion) / k.documentos : 0;
  const pctMonto = k.monto_total ? (100 * k.monto_riesgo) / k.monto_total : 0;
  const qs = qsDe(searchParams);
  const f = filtroDe(searchParams);
  const alcance = [f.pais ?? "Todos los países", f.sociedad ? `sociedad ${f.sociedad}` : "todas las sociedades",
    `${MESES[f.mes_desde ?? 1]}–${MESES[f.mes_hasta ?? 9]} 2026`].join(" · ");
  return (
    <>
      <PageHeader
        title="Resumen ejecutivo"
        subtitle="El 100% de los registros de diario revisados con las reglas del socio y el score LedgerGraph. Un documento en excepción no es un error: es un caso que Auditoría debe indagar."
      >
        <BotonResumenPeriodo filtro={f as Record<string, unknown>} alcance={alcance} />
      </PageHeader>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        <Kpi label="Cobertura de la revisión" value="100%" tone="primary"
             sub={<>{fmt.int(k.documentos)} documentos · {fmt.mxn(k.monto_total)}<br />vs. muestreo tradicional</>} />
        <Kpi label="Documentos en excepción" value={fmt.int(k.docs_excepcion)} sub={<>{fmt.pct(pctExc, 2)} del universo filtrado</>} />
        <Kpi label="Monto en riesgo" value={fmt.mxn(k.monto_riesgo)} sub={<>{fmt.pct(pctMonto, 2)} del monto total</>} />
        <Kpi label="Prioridad alta (score)" value={fmt.int(k.docs_alta)} tone="critico" sub="Top 1% del universo por LedgerGraph" />
        <Kpi label="Violan reglas del socio" value={fmt.int(k.docs_reglas)}
             sub={<>{k.reglas_activas} reglas activas · {k.sugerencias_pendientes} sugeridas por revisar</>} />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-5">
        <Card className="lg:col-span-3">
          <CardHeader>
            <CardTitle>Tendencia mensual</CardTitle>
            <CardDescription>Documentos en excepción (reglas activas o prioridad alta) y documentos de prioridad alta, por mes contable.</CardDescription>
          </CardHeader>
          <CardContent><TendenciaMensual data={r.mensual} /></CardContent>
        </Card>
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Por sociedad y país</CardTitle>
            <CardDescription>Con quién escalar: documentos en excepción por sociedad (color = país).</CardDescription>
          </CardHeader>
          <CardContent><PorSociedad data={r.por_sociedad} /></CardContent>
        </Card>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-5">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Excepciones por regla</CardTitle>
            <CardDescription>Documentos que violan cada regla activa (después de las excepciones configuradas).</CardDescription>
          </CardHeader>
          <CardContent>
            <BarrasH data={r.por_regla.map((x) => ({ nombre: `${x.id} · ${x.nombre}`, valor: x.docs, extra: fmt.mxn(x.monto) }))} />
            <Link href={`/reglas${qs}`} className="mt-3 inline-flex items-center gap-1 text-[13px] text-primary hover:underline">
              Ajustar reglas <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </CardContent>
        </Card>
        <Card className="lg:col-span-3">
          <CardHeader>
            <CardTitle>Documentos más sospechosos</CardTitle>
            <CardDescription>Los primeros por score, con la evidencia que más pesa.</CardDescription>
          </CardHeader>
          <CardContent className="px-0">
            <Table>
              <THead><TR><TH>Documento</TH><TH>Usuario</TH><TH>País</TH><TH className="text-right">Monto</TH><TH>Prioridad</TH><TH>Por qué</TH></TR></THead>
              <TBody>
                {r.top.map((d) => (
                  <TR key={d.doc_id}>
                    <TD><DocLink id={d.doc_id} qs={qs} /></TD>
                    <TD className="font-medium">{d.usuario}</TD>
                    <TD>{d.pais}</TD>
                    <TD className="num text-right">{fmt.mxn(d.monto_mxn)}</TD>
                    <TD><Prioridad p={d.prioridad} /></TD>
                    <TD className="max-w-[260px]"><Explicacion items={d.explicacion} compact /></TD>
                  </TR>
                ))}
              </TBody>
            </Table>
            <div className="px-5 pt-3">
              <Link href={`/excepciones${qs}`} className="inline-flex items-center gap-1 text-[13px] text-primary hover:underline">
                Ver bandeja completa <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card className="mt-4">
        <CardHeader>
          <CardTitle>Detalle por sociedad</CardTitle>
          <CardDescription>Para decidir con quién escalar cada hallazgo.</CardDescription>
        </CardHeader>
        <CardContent className="px-0">
          <Table>
            <THead><TR><TH>País</TH><TH>Sociedad</TH><TH className="text-right">Documentos</TH><TH className="text-right">En excepción</TH><TH className="text-right">% excepción</TH><TH className="text-right">Prioridad alta</TH><TH className="text-right">Monto en excepción</TH></TR></THead>
            <TBody>
              {r.por_sociedad.map((s) => (
                <TR key={s.sociedad}>
                  <TD>{s.pais}</TD>
                  <TD><span className="font-medium">{s.sociedad}</span> <span className="text-muted-foreground">· {s.sociedad_nombre}</span></TD>
                  <TD className="num text-right">{fmt.int(s.docs)}</TD>
                  <TD className="num text-right">{fmt.int(s.docs_excepcion)}</TD>
                  <TD className="num text-right">{fmt.pct(s.pct_excepcion, 2)}</TD>
                  <TD className="num text-right">{fmt.int(s.docs_alta)}</TD>
                  <TD className="num text-right">{fmt.mxn(s.monto_excepcion)}</TD>
                </TR>
              ))}
            </TBody>
          </Table>
        </CardContent>
      </Card>
    </>
  );
}
