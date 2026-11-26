import { rpc } from "@/lib/db";
import { fmt } from "@/lib/utils";
import { Badge, Card, CardContent, CardDescription, CardHeader, CardTitle, Table, TBody, TD, TH, THead, TR } from "@/components/ui";
import { PageHeader } from "@/components/app/shell";
import { Kpi } from "@/components/app/common";
import { PrAucBarras } from "@/components/app/charts";

interface Modelo {
  metodo: string; nombre: string; pr_auc: number; pr_auc_sd: number; p_at_50: number; p_at_100: number; p_at_500: number;
  r_at_50: number; r_at_100: number; r_at_500: number; roc_auc: number; segundos: number; explicabilidad: number;
  docs_para_90: number | null; elegido: boolean; recall_por_tipo: Record<string, number>;
  casos_conocidos: Record<string, { "R@100": number; "R@500": number; "R@1000": number }>;
}
interface Lab {
  modelos: Modelo[];
  fase3: {
    decision: Record<string, number | string>;
    meta: { semillas_ajuste: number[]; semillas_reporte: number[]; n_por_tipo: number; tipos: string[]; minutos: number };
    loto: Record<string, { pesos_con_todos: number; pesos_iguales: number; pesos_sin_este_tipo: number; perdida_por_no_verlo: number }>;
    ablacion: { variante: string; "PR-AUC_reporte": number; "PR-AUC_sd": number; "casos_dados_R@500": number; "casos_descubiertos_R@500": number; componentes_apagados: number }[];
  } | null;
  calibracion_feedback: { componente: string; revisados: number; a_investigar: number; pct_a_investigar: number }[];
}

const TIPOS: Record<string, string> = {
  combinacion_prohibida: "Combinación prohibida", usuario_fuera_de_area: "Usuario fuera de su área", manual_fin_de_semana: "Manual en fin de semana",
  usuario_baja: "Usuario de baja", monto_redondo_atipico: "Monto redondo atípico", rezago_extremo: "Rezago extremo", combinacion_nunca_vista: "Combinación nunca vista",
};

function celda(v: number) {
  const a = Math.max(0, Math.min(1, v));
  const bg = `rgba(28, 92, 171, ${0.08 + 0.85 * a})`;
  return <td className="num border border-white px-2 py-1.5 text-center text-[12px]" style={{ background: bg, color: a > 0.55 ? "white" : "#1f2937" }}>{fmt.dec2(v)}</td>;
}

export default async function LaboratorioPage() {
  const lab = await rpc<Lab>("app_laboratorio");
  const ms = lab.modelos;
  const el = ms.find((m) => m.elegido)!;
  const reglas = ms.find((m) => m.metodo === "reglas_ajustadas")!;
  const ae = ms.find((m) => m.metodo === "autoencoder");
  const f3 = lab.fase3;
  return (
    <>
      <PageHeader
        title="Laboratorio de modelos"
        subtitle={`Probamos ${ms.length} métodos para ordenar los documentos del más al menos sospechoso. Verdad de referencia: ${f3?.meta.tipos.length ?? 7} tipos de anomalía inyectados × ${f3?.meta.n_por_tipo ?? 30} documentos, en ${(f3?.meta.semillas_ajuste.length ?? 5) + (f3?.meta.semillas_reporte.length ?? 10)} copias del universo (semillas 0–4 para ajustar, 5–14 solo para reportar), más los casos sospechosos conocidos.`}
      />
      <div className="grid gap-4 md:grid-cols-4">
        <Kpi label="Método elegido" value={el.nombre.replace(" (pesos ajustados)", "")} tone="primary" sub="Mayor PR-AUC con explicabilidad 5/5" />
        <Kpi label="PR-AUC (10 semillas)" value={`${fmt.dec2(el.pr_auc)} ± ${fmt.dec2(el.pr_auc_sd)}`} sub={<>Reglas del socio: {fmt.dec2(reglas.pr_auc)} ({fmt.dec1(el.pr_auc / reglas.pr_auc)}× mejor)</>} />
        <Kpi label="Para capturar el 90%" value={`${fmt.int(el.docs_para_90)} docs`} sub={<>Reglas: {fmt.int(reglas.docs_para_90)} · muestreo: ~90% del universo</>} />
        <Kpi label="Casos dados en top 500" value={fmt.pct(100 * (el.casos_conocidos?.dados?.["R@500"] ?? 0), 0)} sub="FTREJO, SAP_SOPORTE, RMORALESC (universo real)" />
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>PR-AUC por método</CardTitle>
            <CardDescription>Área bajo la curva precisión–recall (media de 10 semillas de reporte). Azul = elegido, verde = reglas del socio.</CardDescription>
          </CardHeader>
          <CardContent><PrAucBarras data={ms.map((m) => ({ nombre: m.nombre, pr_auc: m.pr_auc, pr_auc_sd: m.pr_auc_sd, elegido: m.elegido, explicabilidad: m.explicabilidad }))} /></CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>¿Por qué LedgerGraph?</CardTitle>
            <CardDescription>Elegimos un método explicable aunque una caja negra estuviera cerca.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-[13.5px] leading-relaxed">
            <p><b>Qué es:</b> suma la <i>sorpresa</i> (en bits) de cada evidencia: si viola una regla del socio, qué tan rara es la combinación de cuentas en el grafo, si es rara para ese usuario, si el usuario estaba de baja, si el monto es atípico o redondo, el rezago, etc. Cada documento se explica con esos puntos.</p>
            <p><b>Resultado:</b> PR-AUC {fmt.dec2(el.pr_auc)} vs {fmt.dec2(reglas.pr_auc)} de las reglas solas. Con {fmt.int(el.docs_para_90)} documentos revisados ({fmt.pct((100 * (el.docs_para_90 ?? 0)) / 84893, 1)} del universo) se captura el 90% de las anomalías inyectadas.</p>
            {ae && <p><b>Límite honesto:</b> casi no detecta un asiento típico capturado por un usuario de otra área (recall@500 {fmt.dec2(el.recall_por_tipo.usuario_fuera_de_area ?? 0)}); el autoencoder sí ({fmt.dec2(ae.recall_por_tipo.usuario_fuera_de_area ?? 0)}), por eso se muestra como <i>segunda opinión</i> en la bandeja.</p>}
            <p><b>Diseño:</b> ninguna evidencia se puede apagar (peso mínimo 0.5): las reglas del socio siempre cuentan.</p>
          </CardContent>
        </Card>
      </div>

      <Card className="mt-4">
        <CardHeader><CardTitle>Tabla de clasificación</CardTitle><CardDescription>Semillas de reporte (5–14). P@k = precisión en los k primeros; R@k = fracción de anomalías encontradas en los k primeros.</CardDescription></CardHeader>
        <CardContent className="px-0">
          <Table>
            <THead><TR><TH>Método</TH><TH className="text-right">PR-AUC</TH><TH className="text-right">ROC-AUC</TH><TH className="text-right">P@50</TH><TH className="text-right">P@100</TH><TH className="text-right">P@500</TH><TH className="text-right">R@500</TH><TH className="text-right">Docs para 90%</TH><TH className="text-right">Seg.</TH><TH>Explicabilidad</TH></TR></THead>
            <TBody>
              {ms.map((m) => (
                <TR key={m.metodo} className={m.elegido ? "bg-accent/60" : ""}>
                  <TD className="font-medium">{m.nombre} {m.elegido && <Badge className="ml-1">Elegido</Badge>}</TD>
                  <TD className="num text-right">{fmt.dec2(m.pr_auc)} <span className="text-muted-foreground">± {fmt.dec2(m.pr_auc_sd)}</span></TD>
                  <TD className="num text-right">{fmt.dec2(m.roc_auc)}</TD>
                  <TD className="num text-right">{fmt.dec2(m.p_at_50)}</TD><TD className="num text-right">{fmt.dec2(m.p_at_100)}</TD><TD className="num text-right">{fmt.dec2(m.p_at_500)}</TD>
                  <TD className="num text-right">{fmt.dec2(m.r_at_500)}</TD>
                  <TD className="num text-right">{m.docs_para_90 ? fmt.int(m.docs_para_90) : "—"}</TD>
                  <TD className="num text-right">{fmt.dec1(m.segundos)}</TD>
                  <TD>{"●".repeat(m.explicabilidad ?? 0)}<span className="text-border">{"●".repeat(5 - (m.explicabilidad ?? 0))}</span></TD>
                </TR>
              ))}
            </TBody>
          </Table>
        </CardContent>
      </Card>

      <div className="mt-4 grid gap-4 xl:grid-cols-[1.4fr_1fr]">
        <Card>
          <CardHeader><CardTitle>Recall por tipo de anomalía (top 500)</CardTitle><CardDescription>Qué encuentra cada método si el auditor revisa 500 documentos. Ninguno es perfecto: por eso se combinan reglas, grafo y segunda opinión.</CardDescription></CardHeader>
          <CardContent className="overflow-auto">
            <table className="w-full border-collapse text-[12px]">
              <thead><tr><th className="p-1 text-left font-medium text-muted-foreground">Método</th>{Object.values(TIPOS).map((t) => <th key={t} className="w-[11%] p-1 text-center font-medium text-muted-foreground">{t}</th>)}</tr></thead>
              <tbody>
                {ms.map((m) => (
                  <tr key={m.metodo}><td className="whitespace-nowrap py-1 pr-2">{m.nombre}</td>{Object.keys(TIPOS).map((t) => <Fragmentless key={t} v={m.recall_por_tipo?.[t] ?? 0} />)}</tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
        <div className="space-y-4">
          <Card>
            <CardHeader><CardTitle>¿Generaliza? (leave-one-type-out)</CardTitle><CardDescription>Recall@500 de cada tipo cuando los pesos se ajustan SIN haber visto ese tipo.</CardDescription></CardHeader>
            <CardContent className="px-0">
              <Table>
                <THead><TR><TH>Tipo</TH><TH className="text-right">Con todos</TH><TH className="text-right">Sin este tipo</TH><TH className="text-right">Pérdida</TH></TR></THead>
                <TBody>
                  {f3 && Object.entries(f3.loto).map(([t, v]) => (
                    <TR key={t}><TD>{TIPOS[t] ?? t}</TD><TD className="num text-right">{fmt.dec2(v.pesos_con_todos)}</TD><TD className="num text-right">{fmt.dec2(v.pesos_sin_este_tipo)}</TD>
                      <TD className={`num text-right ${v.perdida_por_no_verlo > 0.1 ? "font-semibold text-[#b02a2a]" : ""}`}>{fmt.dec2(v.perdida_por_no_verlo)}</TD></TR>
                  ))}
                </TBody>
              </Table>
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle>Ablación del diseño</CardTitle><CardDescription>Por qué el piso de peso 0.5.</CardDescription></CardHeader>
            <CardContent className="px-0">
              <Table>
                <THead><TR><TH>Variante</TH><TH className="text-right">PR-AUC</TH><TH className="text-right">Casos descub. R@500</TH><TH className="text-right">Apagados</TH></TR></THead>
                <TBody>
                  {f3?.ablacion.map((a) => (
                    <TR key={a.variante}><TD>{a.variante}</TD><TD className="num text-right">{fmt.dec2(a["PR-AUC_reporte"])}</TD><TD className="num text-right">{fmt.dec2(a["casos_descubiertos_R@500"])}</TD><TD className="num text-right">{a.componentes_apagados}</TD></TR>
                  ))}
                </TBody>
              </Table>
            </CardContent>
          </Card>
        </div>
      </div>

      <Card className="mt-4">
        <CardHeader>
          <CardTitle>Calibración con el feedback de Auditoría</CardTitle>
          <CardDescription>Para cada evidencia principal: de los documentos revisados, qué fracción resultó &quot;a investigar&quot;. Es la señal para re-ajustar los pesos con casos reales.</CardDescription>
        </CardHeader>
        <CardContent>
          {lab.calibracion_feedback.length === 0 ? (
            <div className="text-[13px] text-muted-foreground">Aún no hay veredictos registrados. Cada vez que marques un documento como &quot;esperado&quot; o &quot;a investigar&quot;, aparecerá aquí.</div>
          ) : (
            <Table>
              <THead><TR><TH>Evidencia principal</TH><TH className="text-right">Revisados</TH><TH className="text-right">A investigar</TH><TH className="text-right">% a investigar</TH></TR></THead>
              <TBody>{lab.calibracion_feedback.map((c) => <TR key={c.componente}><TD>{c.componente}</TD><TD className="num text-right">{c.revisados}</TD><TD className="num text-right">{c.a_investigar}</TD><TD className="num text-right">{fmt.pct(c.pct_a_investigar, 0)}</TD></TR>)}</TBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </>
  );
}

function Fragmentless({ v }: { v: number }) {
  return celda(v);
}
