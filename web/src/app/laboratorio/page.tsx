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

function Titulo({ t, sub }: { t: string; sub?: string }) {
  return (
    <div className="mb-8">
      <h2 className="display text-[32px] leading-tight md:text-[40px]">{t}</h2>
      {sub && <p className="mt-2 text-[17px] text-gris">{sub}</p>}
    </div>
  );
}

/** Celda del mapa de calor: rampa clara de blanco a azul, con texto siempre legible. */
function Celda({ v }: { v: number }) {
  const a = Math.max(0, Math.min(1, v));
  const fondo = `rgba(0,113,227,${0.03 + 0.92 * Math.pow(a, 1.3)})`;
  return (
    <td className="p-[3px]">
      <div className="num grid h-12 min-w-[88px] place-items-center rounded-xl text-[14px] font-semibold"
           style={{ background: fondo, color: a > 0.5 ? "#ffffff" : a > 0.15 ? "#0066cc" : "#86868b" }}>
        {fmt.dec2(v)}
      </div>
    </td>
  );
}

const TH = "whitespace-nowrap px-4 pb-3 text-[13px] font-semibold text-gris";
const TD = "num px-4 py-3.5 text-[15px]";

export default async function LaboratorioPage() {
  const lab = await rpc<Lab>("app_laboratorio");
  const ms = lab.modelos;
  const el = ms.find((m) => m.elegido)!;
  const reglas = ms.find((m) => m.metodo === "reglas_ajustadas")!;
  const ae = ms.find((m) => m.metodo === "autoencoder");
  const f3 = lab.fase3;
  const nSemillas = (f3?.meta.semillas_ajuste.length ?? 5) + (f3?.meta.semillas_reporte.length ?? 10);
  const esfuerzo = [
    { t: "LedgerGraph", v: el.docs_para_90 ?? 0, c: "#0071e3" },
    { t: "Reglas del socio", v: reglas.docs_para_90 ?? 0, c: "#1d1d1f" },
    { t: "Muestreo aleatorio", v: Math.round(UNIVERSO * 0.9), c: "#d2d2d7" },
  ];
  const ahorro = 100 * (1 - (el.docs_para_90 ?? 0) / (UNIVERSO * 0.9));
  const specs = [
    { t: "PR-AUC", v: <Num value={el.pr_auc} format="dec2" />, sub: `± ${fmt.dec2(el.pr_auc_sd)} · reglas ${fmt.dec2(reglas.pr_auc)}`, azul: true },
    { t: "Veces mejor que las reglas", v: <><Num value={el.pr_auc / reglas.pr_auc} format="dec1" />×</>, sub: "Misma verdad de referencia" },
    { t: "Docs para hallar el 90%", v: <Num value={el.docs_para_90 ?? 0} />, sub: `${fmt.pct((100 * (el.docs_para_90 ?? 0)) / UNIVERSO, 1)} del universo` },
    { t: "Casos dados en top 500", v: <Num value={100 * (el.casos_conocidos?.dados?.["R@500"] ?? 0)} format="pct" />, sub: "FTREJO · SAP_SOPORTE · RMORALESC" },
  ];
  return (
    <>
      <PageHeader
        centrado
        eyebrow="Laboratorio de modelos"
        title={<>{ms.length} métodos.<br />Ganó el <span className="text-azul-gradient">explicable</span>.</>}
        subtitle={`${f3?.meta.tipos.length ?? 7} tipos de anomalía × ${f3?.meta.n_por_tipo ?? 30} documentos, escondidos en ${nSemillas} copias del universo.`}
      />

      {/* Fila de especificaciones */}
      <InView className="mb-28 grid grid-cols-2 gap-y-12 lg:grid-cols-4 lg:divide-x lg:divide-black/[0.08]">
        {specs.map((s) => (
          <div key={s.t} className="px-6 text-center">
            <div className="eyebrow">{s.t}</div>
            <div className={`num mt-3 text-[48px] font-semibold leading-none tracking-[-0.045em] md:text-[64px] ${s.azul ? "text-azul" : "text-tinta"}`}>{s.v}</div>
            <div className="mt-3 text-[13px] text-gris">{s.sub}</div>
          </div>
        ))}
      </InView>

      {/* Esfuerzo: el momento memorable */}
      <InView className="mb-28">
        <div className="tile p-8 md:p-14">
          <div className="mb-12 flex flex-wrap items-end justify-between gap-6">
            <div>
              <h2 className="display text-[32px] leading-tight md:text-[44px]">Encuentra el 90%<br />revisando casi nada.</h2>
              <p className="mt-3 text-[17px] text-gris">Documentos a revisar sobre {fmt.int(UNIVERSO)}.</p>
            </div>
            <div className="text-right">
              <div className="num text-[56px] font-semibold leading-none tracking-[-0.05em] text-azul md:text-[72px]"><Num value={ahorro} format="pct" /></div>
              <div className="eyebrow mt-2">menos trabajo que muestrear</div>
            </div>
          </div>
          <div className="space-y-8">
            {esfuerzo.map((e, i) => (
              <div key={e.t}>
                <div className="mb-3 flex items-baseline justify-between gap-4">
                  <span className={`text-[17px] ${i === 0 ? "font-semibold text-tinta" : "text-gris"}`}>{e.t}</span>
                  <span className={`num font-semibold tracking-[-0.03em] ${i === 0 ? "text-[32px] text-azul" : "text-[24px] text-tinta"}`}><Num value={e.v} /></span>
                </div>
                <Bar pct={Math.max(0.8, (100 * e.v) / UNIVERSO)} color={e.c} delay={0.2 + i * 0.2} className="h-4 w-full overflow-hidden rounded-full bg-white" />
              </div>
            ))}
          </div>
        </div>
      </InView>

      {/* Leaderboard + por qué */}
      <div className="mb-28 grid gap-5 xl:grid-cols-[1.4fr_1fr]">
        <InView className="panel p-8 md:p-10">
          <h3 className="text-[24px] font-semibold tracking-[-0.02em] text-tinta">PR-AUC por método</h3>
          <div className="mb-8 mt-3 flex flex-wrap gap-5 text-[13px] text-gris">
            <span className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full bg-azul" />Elegido</span>
            <span className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full bg-verde" />Reglas del socio</span>
            <span>Línea = ± 1 d.e.</span>
          </div>
          <PrAucBarras data={ms.map((m) => ({ nombre: m.nombre, pr_auc: m.pr_auc, pr_auc_sd: m.pr_auc_sd, elegido: m.elegido, explicabilidad: m.explicabilidad }))} />
        </InView>
        <InView delay={0.1} className="tile p-8 md:p-10">
          <h3 className="text-[24px] font-semibold tracking-[-0.02em] text-tinta">Por qué este</h3>
          <ol className="mt-8 space-y-7">
            {[
              <>Suma la <b className="font-semibold text-tinta">sorpresa</b> de cada evidencia, en bits. Cada punto se puede leer.</>,
              <>Las reglas del socio <b className="font-semibold text-tinta">siempre cuentan</b>: ningún peso baja de 0.5.</>,
              ae ? <>Punto ciego: fuera de su área (recall {fmt.dec2(el.recall_por_tipo.usuario_fuera_de_area ?? 0)}). El autoencoder lo ve ({fmt.dec2(ae.recall_por_tipo.usuario_fuera_de_area ?? 0)}) y va como <b className="font-semibold text-tinta">segunda opinión</b>.</> : null,
            ].filter(Boolean).map((t, i) => (
              <li key={i} className="flex gap-4">
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-azul text-[14px] font-semibold text-white">{i + 1}</span>
                <span className="pt-1 text-[17px] leading-[1.45] text-gris">{t}</span>
              </li>
            ))}
          </ol>
        </InView>
      </div>

      {/* Mapa de calor */}
      <InView className="mb-28">
        <Titulo t="Qué encuentra cada uno." sub="Recall en el top 500, por tipo de anomalía." />
        <div className="panel overflow-auto p-6 md:p-8">
          <table className="w-full border-separate border-spacing-0">
            <thead>
              <tr>
                <th className="w-[230px]" />
                {Object.values(TIPOS).map((t) => <th key={t} className="px-1 pb-4 text-center align-bottom text-[13px] font-semibold leading-tight text-gris">{t}</th>)}
              </tr>
            </thead>
            <tbody>
              {ms.map((m) => (
                <tr key={m.metodo}>
                  <td className={`whitespace-nowrap pr-5 text-[14px] ${m.elegido ? "font-semibold text-azul" : "text-tinta"}`}>{m.nombre}</td>
                  {Object.keys(TIPOS).map((t) => <Celda key={t} v={m.recall_por_tipo?.[t] ?? 0} />)}
                </tr>
              ))}
            </tbody>
          </table>
          <div className="mt-6 flex items-center justify-end gap-3 text-[13px] text-gris">
            0
            <span className="h-2.5 w-40 rounded-full bg-gradient-to-r from-[rgba(0,113,227,0.03)] to-[#0071e3] ring-1 ring-black/[0.06]" />
            1
          </div>
        </div>
      </InView>

      {/* Robustez */}
      <div className="mb-28 grid gap-5 xl:grid-cols-2">
        <InView className="panel overflow-auto p-8">
          <h3 className="text-[24px] font-semibold tracking-[-0.02em] text-tinta">¿Generaliza?</h3>
          <p className="mb-6 mt-1 text-[15px] text-gris">Ajustado sin ver cada tipo.</p>
          <table className="w-full">
            <thead>
              <tr className="border-b border-black/[0.08]">
                <th className={`${TH} pl-0 text-left`}>Tipo no visto</th><th className={`${TH} text-right`}>Con todos</th><th className={`${TH} text-right`}>Sin él</th><th className={`${TH} pr-0 text-right`}>Pérdida</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/[0.06]">
              {f3 && Object.entries(f3.loto).map(([t, v]) => (
                <tr key={t}>
                  <td className="py-3.5 pr-4 text-[15px] text-tinta">{TIPOS[t] ?? t}</td>
                  <td className={`${TD} text-right text-gris`}>{fmt.dec2(v.pesos_con_todos)}</td>
                  <td className={`${TD} text-right text-gris`}>{fmt.dec2(v.pesos_sin_este_tipo)}</td>
                  <td className={`${TD} pr-0 text-right font-semibold ${v.perdida_por_no_verlo > 0.1 ? "text-alerta-texto" : "text-verde-texto"}`}>{fmt.dec2(v.perdida_por_no_verlo)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </InView>
        <InView delay={0.1} className="panel overflow-auto p-8">
          <h3 className="text-[24px] font-semibold tracking-[-0.02em] text-tinta">Ablación del diseño</h3>
          <p className="mb-6 mt-1 text-[15px] text-gris">Qué pasa si apagas piezas.</p>
          <table className="w-full">
            <thead>
              <tr className="border-b border-black/[0.08]">
                <th className={`${TH} pl-0 text-left`}>Variante</th><th className={`${TH} text-right`}>PR-AUC</th><th className={`${TH} text-right`}>Descub. R@500</th><th className={`${TH} pr-0 text-right`}>Apagados</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/[0.06]">
              {f3?.ablacion.map((a) => (
                <tr key={a.variante}>
                  <td className="py-3.5 pr-4 text-[15px] text-tinta">{a.variante}</td>
                  <td className={`${TD} text-right font-semibold text-tinta`}>{fmt.dec2(a["PR-AUC_reporte"])}</td>
                  <td className={`${TD} text-right text-gris`}>{fmt.dec2(a["casos_descubiertos_R@500"])}</td>
                  <td className={`${TD} pr-0 text-right ${a.componentes_apagados > 0 ? "font-semibold text-alerta-texto" : "text-gris"}`}>{a.componentes_apagados}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </InView>
      </div>

      {/* Tabla completa */}
      <InView className="mb-28">
        <Titulo t="Tabla completa." />
        <div className="panel overflow-auto p-4 md:p-6">
          <table className="w-full">
            <thead>
              <tr className="border-b border-black/[0.08]">
                {["Método", "PR-AUC", "ROC-AUC", "P@50", "P@100", "P@500", "R@500", "Docs 90%", "Seg.", "Explicable"].map((h, i) => (
                  <th key={h} className={`${TH} pt-2 ${i === 0 ? "text-left" : "text-right"}`}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-black/[0.06]">
              {filasModelos(ms)}
            </tbody>
          </table>
        </div>
      </InView>

      {/* Calibración */}
      <InView>
        <Titulo t="Calibración con Auditoría." sub="% marcado como a investigar, por componente." />
        {lab.calibracion_feedback.length === 0 ? (
          <div className="tile p-14 text-center text-[17px] text-gris">Aún sin veredictos. Cada uno que registres aparece aquí.</div>
        ) : (
          <ul className="divide-y divide-black/[0.06] overflow-hidden rounded-4xl bg-white shadow-tile">
            {lab.calibracion_feedback.map((c, i) => (
              <li key={c.componente} className="grid grid-cols-[1fr_2fr_140px] items-center gap-6 px-6 py-4">
                <span className="text-[15px] text-tinta">{c.componente}</span>
                <Bar pct={c.pct_a_investigar} color="#ff3b30" delay={i * 0.08} className="h-2 w-full overflow-hidden rounded-full bg-black/[0.06]" />
                <span className="num text-right text-[15px] text-gris"><b className="font-semibold text-tinta">{fmt.pct(c.pct_a_investigar, 0)}</b> · {c.a_investigar}/{c.revisados}</span>
              </li>
            ))}
          </ul>
        )}
      </InView>
    </>
  );
}

function filasModelos(ms: Modelo[]) {
  return ms.map((m) => (
    <tr key={m.metodo} className={m.elegido ? "bg-azul/[0.05]" : "transition-colors hover:bg-gris-suave"}>
      <td className={`py-3.5 pl-4 pr-4 text-[15px] ${m.elegido ? "font-semibold text-tinta" : "text-tinta"}`}>
        {m.nombre}{m.elegido && <span className="ml-2 rounded-full bg-azul px-2 py-0.5 text-[12px] font-semibold text-white">Elegido</span>}
      </td>
      <td className={`${TD} text-right ${m.elegido ? "font-semibold text-azul" : "text-tinta"}`}>{fmt.dec2(m.pr_auc)}</td>
      <td className={`${TD} text-right text-gris`}>{fmt.dec2(m.roc_auc)}</td>
      <td className={`${TD} text-right text-gris`}>{fmt.dec2(m.p_at_50)}</td>
      <td className={`${TD} text-right text-gris`}>{fmt.dec2(m.p_at_100)}</td>
      <td className={`${TD} text-right text-gris`}>{fmt.dec2(m.p_at_500)}</td>
      <td className={`${TD} text-right text-gris`}>{fmt.dec2(m.r_at_500)}</td>
      <td className={`${TD} text-right text-tinta`}>{m.docs_para_90 ? fmt.int(m.docs_para_90) : "—"}</td>
      <td className={`${TD} text-right text-gris`}>{fmt.dec1(m.segundos)}</td>
      <td className="px-4 py-3.5 text-right">
        <span className="inline-flex gap-1">
          {Array.from({ length: 5 }, (_, k) => (
            <span key={k} className={`h-2 w-2 rounded-full ${k < (m.explicabilidad ?? 0) ? "bg-tinta" : "bg-black/[0.08]"}`} />
          ))}
        </span>
      </td>
    </tr>
  ));
}
