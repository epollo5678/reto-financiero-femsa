import { rpc } from "@/lib/db";
import { fmt } from "@/lib/utils";
import { PageHeader } from "@/components/app/shell";
import { PrAucBarras } from "@/components/app/charts";
import { Bar, InView, Num } from "@/components/app/motion";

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
  combinacion_prohibida: "Combinación prohibida", usuario_fuera_de_area: "Fuera de su área", manual_fin_de_semana: "Manual fin de semana",
  usuario_baja: "Usuario de baja", monto_redondo_atipico: "Monto redondo", rezago_extremo: "Rezago extremo", combinacion_nunca_vista: "Nunca vista",
};

const UNIVERSO = 84893;

function Titulo({ n, t }: { n: string; t: string }) {
  return <div className="mb-8 flex items-baseline gap-4"><span className="font-mono text-[11px] text-signal">{n}</span><h2 className="display text-[30px] leading-none">{t}</h2></div>;
}

/** Celda del mapa de calor: rampa de tinta a rojo de señal. */
function Celda({ v }: { v: number }) {
  const a = Math.max(0, Math.min(1, v));
  return (
    <td className="p-[3px]">
      <div className="num grid h-10 place-items-center rounded-md font-mono text-[11px]"
           style={{ background: `rgba(255,90,54,${0.04 + 0.86 * a * a})`, color: a > 0.55 ? "#fff" : a > 0.2 ? "#ffb39f" : "#5c5b57",
                    boxShadow: a > 0.8 ? "0 0 18px rgba(255,90,54,0.35)" : "none" }}>
        {fmt.dec2(v)}
      </div>
    </td>
  );
}

export default async function LaboratorioPage() {
  const lab = await rpc<Lab>("app_laboratorio");
  const ms = lab.modelos;
  const el = ms.find((m) => m.elegido)!;
  const reglas = ms.find((m) => m.metodo === "reglas_ajustadas")!;
  const ae = ms.find((m) => m.metodo === "autoencoder");
  const f3 = lab.fase3;
  const nSemillas = (f3?.meta.semillas_ajuste.length ?? 5) + (f3?.meta.semillas_reporte.length ?? 10);
  const esfuerzo = [
    { t: "LedgerGraph", v: el.docs_para_90 ?? 0, c: "#ff5a36" },
    { t: "Reglas del socio", v: reglas.docs_para_90 ?? 0, c: "#5fe0a8" },
    { t: "Muestreo aleatorio", v: Math.round(UNIVERSO * 0.9), c: "#3a3c44" },
  ];
  return (
    <>
      <PageHeader eyebrow="Laboratorio de modelos" title={<>{ms.length} métodos.<br />Ganó el <em className="text-signal-gradient">explicable</em>.</>}>
        <div className="max-w-xs font-mono text-[10.5px] uppercase leading-relaxed tracking-[0.1em] text-muted-foreground">
          {f3?.meta.tipos.length ?? 7} tipos de anomalía × {f3?.meta.n_por_tipo ?? 30} docs, escondidos en {nSemillas} copias del universo
        </div>
      </PageHeader>

      {/* ── Cifras clave ─────────────────────────────────────── */}
      <InView className="mb-24 grid grid-cols-2 gap-10 border-y border-white/[0.06] py-12 lg:grid-cols-4">
        <div>
          <div className="eyebrow">PR-AUC</div>
          <div className="display num mt-3 text-[56px] leading-none text-signal-gradient"><Num value={el.pr_auc} format="dec2" /></div>
          <div className="mt-2 font-mono text-[11px] text-muted-foreground">± {fmt.dec2(el.pr_auc_sd)} · reglas {fmt.dec2(reglas.pr_auc)}</div>
        </div>
        <div>
          <div className="eyebrow">Mejor que las reglas</div>
          <div className="display num mt-3 text-[56px] leading-none text-gradient"><Num value={el.pr_auc / reglas.pr_auc} format="dec1" />×</div>
          <div className="mt-2 font-mono text-[11px] text-muted-foreground">misma verdad de referencia</div>
        </div>
        <div>
          <div className="eyebrow">Para hallar el 90%</div>
          <div className="display num mt-3 text-[56px] leading-none text-gradient"><Num value={el.docs_para_90 ?? 0} /></div>
          <div className="mt-2 font-mono text-[11px] text-muted-foreground">{fmt.pct((100 * (el.docs_para_90 ?? 0)) / UNIVERSO, 1)} del universo</div>
        </div>
        <div>
          <div className="eyebrow">Casos dados en top 500</div>
          <div className="display num mt-3 text-[56px] leading-none text-gradient"><Num value={100 * (el.casos_conocidos?.dados?.["R@500"] ?? 0)} format="pct" /></div>
          <div className="mt-2 font-mono text-[11px] text-muted-foreground">FTREJO · SAP_SOPORTE · RMORALESC</div>
        </div>
      </InView>

      {/* ── Esfuerzo ─────────────────────────────────────────── */}
      <InView className="mb-24">
        <Titulo n="01" t="Cuánto hay que revisar para encontrar el 90%" />
        <div className="space-y-6">
          {esfuerzo.map((e, i) => (
            <div key={e.t} className="grid grid-cols-[180px_1fr_110px] items-center gap-6">
              <span className={`text-[14px] ${i === 0 ? "text-foreground" : "text-muted-foreground"}`}>{e.t}</span>
              <Bar pct={(100 * e.v) / UNIVERSO} color={e.c} delay={i * 0.15} className="h-3 w-full overflow-hidden rounded-full bg-white/[0.04]" />
              <span className="num text-right font-mono text-[13px]">{fmt.int(e.v)}</span>
            </div>
          ))}
        </div>
        <div className="mt-4 text-right font-mono text-[10px] uppercase tracking-[0.12em] text-muted-foreground/70">escala = 84,893 documentos</div>
      </InView>

      {/* ── Leaderboard + por qué ─────────────────────────────── */}
      <div className="mb-24 grid gap-16 xl:grid-cols-[1.4fr_1fr]">
        <InView>
          <Titulo n="02" t="PR-AUC por método" />
          <PrAucBarras data={ms.map((m) => ({ nombre: m.nombre, pr_auc: m.pr_auc, pr_auc_sd: m.pr_auc_sd, elegido: m.elegido, explicabilidad: m.explicabilidad }))} />
          <div className="mt-5 flex gap-6 font-mono text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
            <span className="flex items-center gap-2"><span className="h-2 w-2 rounded-full bg-signal" />Elegido</span>
            <span className="flex items-center gap-2"><span className="h-2 w-2 rounded-full bg-mint" />Reglas del socio</span>
            <span>Línea = ± 1 d.e.</span>
          </div>
        </InView>
        <InView delay={0.1}>
          <Titulo n="03" t="Por qué este" />
          <ol className="divide-y divide-white/[0.06] border-y border-white/[0.06]">
            {[
              <>Suma la <em className="font-serif text-[18px]">sorpresa</em> de cada evidencia, en bits. Cada punto del score se puede leer.</>,
              <>Las reglas del socio <b className="font-medium text-foreground">siempre cuentan</b>: ningún peso baja de 0.5.</>,
              ae ? <>Punto ciego honesto: usuario fuera de su área (recall {fmt.dec2(el.recall_por_tipo.usuario_fuera_de_area ?? 0)}). El autoencoder lo ve ({fmt.dec2(ae.recall_por_tipo.usuario_fuera_de_area ?? 0)}): va como <b className="font-medium text-foreground">segunda opinión</b>.</> : null,
            ].filter(Boolean).map((t, i) => (
              <li key={i} className="grid grid-cols-[32px_1fr] gap-3 py-5 text-[14.5px] leading-relaxed text-muted-foreground">
                <span className="font-mono text-[11px] text-signal">{String(i + 1).padStart(2, "0")}</span><span>{t}</span>
              </li>
            ))}
          </ol>
        </InView>
      </div>

      {/* ── Mapa de calor ─────────────────────────────────────── */}
      <InView className="mb-24">
        <Titulo n="04" t="Qué encuentra cada uno (recall en top 500)" />
        <div className="overflow-auto">
          <table className="w-full border-separate border-spacing-0">
            <thead>
              <tr>
                <th className="w-[230px]" />
                {Object.values(TIPOS).map((t) => <th key={t} className="px-1 pb-3 text-center font-mono text-[9.5px] font-normal uppercase tracking-[0.1em] text-muted-foreground">{t}</th>)}
              </tr>
            </thead>
            <tbody>
              {ms.map((m) => (
                <tr key={m.metodo}>
                  <td className={`whitespace-nowrap pr-4 text-[12.5px] ${m.elegido ? "text-signal-soft" : "text-muted-foreground"}`}>{m.nombre}</td>
                  {Object.keys(TIPOS).map((t) => <Celda key={t} v={m.recall_por_tipo?.[t] ?? 0} />)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </InView>

      {/* ── Robustez ──────────────────────────────────────────── */}
      <div className="mb-24 grid gap-16 xl:grid-cols-2">
        <InView>
          <Titulo n="05" t="¿Generaliza?" />
          <div className="mb-3 grid grid-cols-[1fr_80px_80px_80px] gap-3 font-mono text-[9.5px] uppercase tracking-[0.12em] text-muted-foreground">
            <span>Tipo no visto al ajustar</span><span className="text-right">Con todos</span><span className="text-right">Sin él</span><span className="text-right">Pérdida</span>
          </div>
          <ul className="border-t border-white/[0.06]">
            {f3 && Object.entries(f3.loto).map(([t, v]) => (
              <li key={t} className="grid grid-cols-[1fr_80px_80px_80px] gap-3 border-b border-white/[0.04] py-3 text-[13px]">
                <span>{TIPOS[t] ?? t}</span>
                <span className="num text-right font-mono text-[12px] text-muted-foreground">{fmt.dec2(v.pesos_con_todos)}</span>
                <span className="num text-right font-mono text-[12px] text-muted-foreground">{fmt.dec2(v.pesos_sin_este_tipo)}</span>
                <span className={`num text-right font-mono text-[12px] ${v.perdida_por_no_verlo > 0.1 ? "text-signal" : "text-mint"}`}>{fmt.dec2(v.perdida_por_no_verlo)}</span>
              </li>
            ))}
          </ul>
        </InView>
        <InView delay={0.1}>
          <Titulo n="06" t="Ablación del diseño" />
          <div className="mb-3 grid grid-cols-[1fr_80px_100px_80px] gap-3 font-mono text-[9.5px] uppercase tracking-[0.12em] text-muted-foreground">
            <span>Variante</span><span className="text-right">PR-AUC</span><span className="text-right">Descub. R@500</span><span className="text-right">Apagados</span>
          </div>
          <ul className="border-t border-white/[0.06]">
            {f3?.ablacion.map((a) => (
              <li key={a.variante} className="grid grid-cols-[1fr_80px_100px_80px] gap-3 border-b border-white/[0.04] py-3 text-[13px]">
                <span>{a.variante}</span>
                <span className="num text-right font-mono text-[12px]">{fmt.dec2(a["PR-AUC_reporte"])}</span>
                <span className="num text-right font-mono text-[12px] text-muted-foreground">{fmt.dec2(a["casos_descubiertos_R@500"])}</span>
                <span className={`num text-right font-mono text-[12px] ${a.componentes_apagados > 0 ? "text-signal" : "text-muted-foreground"}`}>{a.componentes_apagados}</span>
              </li>
            ))}
          </ul>
        </InView>
      </div>

      {/* ── Tabla completa + calibración ─────────────────────── */}
      <InView className="mb-24">
        <Titulo n="07" t="Tabla completa" />
        <div className="overflow-auto">
          <table className="w-full text-[12.5px]">
            <thead>
              <tr className="border-b border-white/[0.06] font-mono text-[9.5px] uppercase tracking-[0.12em] text-muted-foreground">
                {["Método", "PR-AUC", "ROC-AUC", "P@50", "P@100", "P@500", "R@500", "Docs 90%", "Seg.", "Explicable"].map((h, i) => (
                  <th key={h} className={`pb-3 font-normal ${i === 0 ? "text-left" : "text-right"}`}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {ms.map((m) => (
                <tr key={m.metodo} className={`border-b border-white/[0.04] ${m.elegido ? "text-foreground" : "text-muted-foreground"}`}>
                  <td className="py-3">{m.nombre}{m.elegido && <span className="ml-2 font-mono text-[10px] text-signal">● elegido</span>}</td>
                  <td className="num py-3 text-right font-mono">{fmt.dec2(m.pr_auc)}</td>
                  <td className="num py-3 text-right font-mono">{fmt.dec2(m.roc_auc)}</td>
                  <td className="num py-3 text-right font-mono">{fmt.dec2(m.p_at_50)}</td>
                  <td className="num py-3 text-right font-mono">{fmt.dec2(m.p_at_100)}</td>
                  <td className="num py-3 text-right font-mono">{fmt.dec2(m.p_at_500)}</td>
                  <td className="num py-3 text-right font-mono">{fmt.dec2(m.r_at_500)}</td>
                  <td className="num py-3 text-right font-mono">{m.docs_para_90 ? fmt.int(m.docs_para_90) : "—"}</td>
                  <td className="num py-3 text-right font-mono">{fmt.dec1(m.segundos)}</td>
                  <td className="py-3 text-right tracking-[0.2em]"><span className="text-foreground">{"●".repeat(m.explicabilidad ?? 0)}</span><span className="text-white/10">{"●".repeat(5 - (m.explicabilidad ?? 0))}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </InView>

      <InView>
        <Titulo n="08" t="Calibración con Auditoría" />
        {lab.calibracion_feedback.length === 0 ? (
          <div className="text-[14px] text-muted-foreground">Aún sin veredictos. Cada uno que registres aparece aquí.</div>
        ) : (
          <ul className="space-y-5">
            {lab.calibracion_feedback.map((c, i) => (
              <li key={c.componente} className="grid grid-cols-[1fr_2fr_120px] items-center gap-6">
                <span className="text-[13.5px]">{c.componente}</span>
                <Bar pct={c.pct_a_investigar} color="#ff5a36" delay={i * 0.08} className="h-[5px] w-full overflow-hidden rounded-full bg-white/[0.05]" />
                <span className="num text-right font-mono text-[12px] text-muted-foreground">{c.a_investigar}/{c.revisados} · {fmt.pct(c.pct_a_investigar, 0)}</span>
              </li>
            ))}
          </ul>
        )}
      </InView>
    </>
  );
}
