import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { rpc } from "@/lib/db";
import { qsDe, type SP } from "@/lib/filtros";
import { fmt } from "@/lib/utils";
import { Badge, Card, CardContent, CardDescription, CardHeader, CardTitle, Table, TBody, TD, TH, THead, TR } from "@/components/ui";
import { DocLink, Explicacion, Prioridad, Reglas, type Evidencia } from "@/components/app/common";
import { LineaMensual, UsuarioVsPares } from "@/components/app/charts";

interface Det {
  usuario: { usuario: string; usuario_nombre: string; area: string; usuario_sociedad: string; tipo_usuario: string; estatus: string; fecha_baja: string | null } | null;
  perfil: { distancia_pares: number | null; n_pares: number | null; combinaciones_exclusivas: number; docs_exclusivos: number } | null;
  pares: string[];
  cuentas: { cuenta: string; cuenta_desc: string; grupo_analisis: string; pct_usuario: number | null; pct_pares: number | null }[];
  mensual: { mes: number; docs: number; docs_excepcion: number }[];
  top: { doc_id: string; fecha_contable: string; sociedad: string; monto_mxn: number; score: number; prioridad: string; reglas_violadas: string[]; explicacion: Evidencia[] }[];
}

export default async function UsuarioPage({ params, searchParams }: { params: { id: string }; searchParams: SP }) {
  const id = decodeURIComponent(params.id);
  const d = await rpc<Det>("app_usuario", { p_usuario: id });
  if (!d.usuario) notFound();
  const u = d.usuario;
  const qs = qsDe(searchParams);
  const distintas = d.cuentas.filter((c) => (c.pct_usuario ?? 0) > 0 && (c.pct_pares ?? 0) < 1).length;
  return (
    <>
      <Link href={`/usuarios${qs}`} className="mb-3 inline-flex items-center gap-1 text-[13px] text-muted-foreground hover:text-foreground"><ArrowLeft className="h-3.5 w-3.5" />Riesgo por usuario</Link>
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-semibold tracking-tight">{u.usuario}</h1>
            {u.estatus === "Baja" && <Badge variant="critico">Baja desde {fmt.fecha(u.fecha_baja)}</Badge>}
            {u.tipo_usuario === "Genérico" && <Badge variant="critico">Usuario genérico</Badge>}
          </div>
          <p className="mt-1 text-[13px] text-muted-foreground">{u.usuario_nombre} · {u.area} · {u.tipo_usuario} · sociedad de alta {u.usuario_sociedad}</p>
        </div>
        <div className="flex gap-6 text-right">
          <div><div className="text-[12px] text-muted-foreground">Distancia a pares</div><div className="num text-xl font-semibold">{d.perfil?.distancia_pares == null ? "n/a" : fmt.dec2(d.perfil.distancia_pares)}</div><div className="text-[11px] text-muted-foreground">{d.pares.length} pares en su área</div></div>
          <div><div className="text-[12px] text-muted-foreground">Combinaciones exclusivas</div><div className="num text-xl font-semibold">{d.perfil?.combinaciones_exclusivas ?? 0}</div><div className="text-[11px] text-muted-foreground">{d.perfil?.docs_exclusivos ?? 0} documentos</div></div>
        </div>
      </div>
      <div className="grid gap-4 xl:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Cómo usa las cuentas vs. sus pares</CardTitle>
            <CardDescription>% de sus documentos que tocan cada cuenta, contra el promedio de su área ({d.pares.join(", ") || "sin pares"}). {distintas > 0 && `${distintas} cuenta(s) que sus pares casi no usan.`}</CardDescription>
          </CardHeader>
          <CardContent><UsuarioVsPares data={d.cuentas} /></CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Actividad mensual</CardTitle><CardDescription>Documentos registrados y cuántos quedaron en excepción.</CardDescription></CardHeader>
          <CardContent><LineaMensual data={d.mensual} /></CardContent>
        </Card>
      </div>
      <Card className="mt-4">
        <CardHeader><CardTitle>Sus documentos más sospechosos</CardTitle></CardHeader>
        <CardContent className="px-0">
          <Table>
            <THead><TR><TH>Documento</TH><TH>Fecha</TH><TH>Sociedad</TH><TH className="text-right">Monto</TH><TH>Prioridad</TH><TH>Reglas</TH><TH>Por qué</TH></TR></THead>
            <TBody>
              {d.top.map((t) => (
                <TR key={t.doc_id}>
                  <TD><DocLink id={t.doc_id} qs={qs} /></TD><TD>{fmt.fecha(t.fecha_contable)}</TD><TD>{t.sociedad}</TD>
                  <TD className="num text-right">{fmt.mxnFull(t.monto_mxn)}</TD><TD><Prioridad p={t.prioridad} /></TD>
                  <TD><Reglas ids={t.reglas_violadas} /></TD><TD className="max-w-[320px]"><Explicacion items={t.explicacion} compact /></TD>
                </TR>
              ))}
            </TBody>
          </Table>
        </CardContent>
      </Card>
    </>
  );
}
