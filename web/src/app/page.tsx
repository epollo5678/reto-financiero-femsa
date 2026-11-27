import Link from "next/link";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { rpc } from "@/lib/db";
import { filtroDe, qsDe, type SP } from "@/lib/filtros";
import { colorPais, fmt, MESES } from "@/lib/utils";
import { Card } from "@/components/ui";
import { Kpi, Prioridad, Reglas, type Evidencia } from "@/components/app/common";
import { BarrasLista, TendenciaMensual } from "@/components/app/charts";
import { BotonResumenPeriodo } from "@/components/app/cedula";
import { GalaxiaDiferida } from "@/components/app/galaxia-client";
import { InView, Num, Reveal } from "@/components/app/motion";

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

function Seccion({ n, titulo, children, accion }: { n: string; titulo: string; children: React.ReactNode; accion?: React.ReactNode }) {
  return (
    <div className="mb-6 flex items-end justify-between gap-4">
      <div className="flex items-baseline gap-4">
        <span className="font-mono text-[11px] text-signal">{n}</span>
        <h2 className="display text-[30px] leading-none">{titulo}</h2>
        {children}
      </div>
      {accion}
    </div>
  );
}

export default async function ResumenPage({ searchParams }: { searchParams: SP }) {
  const r = await rpc<Resumen>("app_resumen", { f: filtroDe(searchParams) });
  const k = r.kpis;
  const pctMonto = k.monto_total ? (100 * k.monto_riesgo) / k.monto_total : 0;
  const qs = qsDe(searchParams);
  const f = filtroDe(searchParams);
  const alcance = [f.pais ?? "Todos los países", f.sociedad ? `sociedad ${f.sociedad}` : "todas las sociedades",
    `${MESES[f.mes_desde ?? 1]}–${MESES[f.mes_hasta ?? 9]} 2026`].join(" · ");
  const paises = [...new Set(r.por_sociedad.map((s) => s.pais))];
  return (
    <>
      {/* ── Héroe: el universo completo ───────────────────────────── */}
      <section className="relative -mx-10 -mt-12 mb-20 h-[min(82vh,780px)] min-h-[560px] overflow-hidden">
        <GalaxiaDiferida brazos={r.por_sociedad} className="absolute inset-0 [&>canvas]:h-full [&>canvas]:w-full" />
        <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(90deg,#08090b_8%,rgba(8,9,11,0.55)_38%,transparent_62%)]" />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-[#08090b] to-transparent" />
        <div className="relative flex h-full flex-col justify-between px-10 pb-12 pt-14">
          <Reveal>
            <div className="eyebrow flex items-center gap-3">
              <span className="h-px w-8 bg-signal" />
              {MESES[f.mes_desde ?? 1]}–{MESES[f.mes_hasta ?? 9]} 2026 · {r.por_sociedad.length} sociedades · {paises.length} países
            </div>
          </Reveal>
          <div className="max-w-3xl">
            <Reveal delay={0.15}>
              <h1 className="display text-[clamp(56px,8vw,112px)] leading-[0.92]">
                <span className="text-gradient"><Num value={k.documentos} duration={2.2} /></span> asientos.
                <br />
                <em className="text-signal-gradient"><Num value={k.docs_excepcion} duration={2.6} /> piden atención.</em>
              </h1>
            </Reveal>
            <Reveal delay={0.45}>
              <p className="mt-7 max-w-md text-[15px] leading-relaxed text-muted-foreground">
                Revisamos <span className="text-foreground">el 100%</span>, no una muestra. Cada punto es un documento;
                cada brazo, una sociedad.
              </p>
            </Reveal>
          </div>
          <Reveal delay={0.7} className="pointer-events-auto flex flex-wrap items-center gap-3">
            <Link href={`/excepciones${qs}`} className="group inline-flex h-11 items-center gap-2 rounded-full bg-bone px-6 text-[13.5px] font-medium text-ink shadow-[0_10px_40px_-10px_rgba(236,233,226,0.5)] transition hover:bg-white">
              Abrir la bandeja <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" />
            </Link>
            <Link href={`/grafo${qs}`} className="inline-flex h-11 items-center gap-2 rounded-full border border-white/15 px-6 text-[13.5px] text-foreground transition hover:border-white/30 hover:bg-white/[0.04]">
              Ver el grafo en 3D
            </Link>
            <div className="ml-2 flex items-center gap-5 font-mono text-[10.5px] uppercase tracking-[0.12em] text-muted-foreground">
              <span className="flex items-center gap-2"><span className="h-2 w-2 rounded-full bg-signal shadow-[0_0_10px_#ff5a36]" />Prioridad alta</span>
              <span className="flex items-center gap-2"><span className="h-2 w-2 rounded-full bg-ember" />Excepción</span>
            </div>
          </Reveal>
        </div>
      </section>

      {/* ── Cifras ─────────────────────────────────────────────── */}
      <InView className="mb-24 grid grid-cols-2 gap-x-10 gap-y-12 border-y border-white/[0.06] py-12 lg:grid-cols-5">
        <Kpi label="Monto revisado" value={k.monto_total} format="mxn" sub="100% del universo" />
        <Kpi label="Monto en riesgo" value={k.monto_riesgo} format="mxn" sub={<>{fmt.pct(pctMonto, 2)} del total</>} />
        <Kpi label="Prioridad alta" value={k.docs_alta} tone="critico" sub="Top 1% por score" />
        <Kpi label="Violan reglas" value={k.docs_reglas} sub={<>{k.reglas_activas} reglas activas</>} />
        <Kpi label="Revisados" value={k.revisados} sub={<>{k.a_investigar} a investigar</>} />
      </InView>

      {/* ── Tendencia + dónde ───────────────────────────────────── */}
      <div className="mb-24 grid gap-14 xl:grid-cols-[1.45fr_1fr]">
        <InView>
          <Seccion n="01" titulo="El pulso del año">
            <span className="hidden items-center gap-4 font-mono text-[10px] uppercase tracking-[0.12em] text-muted-foreground md:flex">
              <span className="flex items-center gap-1.5"><span className="h-[2px] w-3 bg-ember" />Excepción</span>
              <span className="flex items-center gap-1.5"><span className="h-[2px] w-3 bg-signal" />Alta</span>
            </span>
          </Seccion>
          <TendenciaMensual data={r.mensual} />
        </InView>
        <InView delay={0.1}>
          <Seccion n="02" titulo="Con quién escalar"><span /></Seccion>
          <BarrasLista data={r.por_sociedad.map((s) => ({
            id: s.sociedad,
            nombre: <><span className="font-mono text-[12px]">{s.sociedad}</span> <span className="text-muted-foreground">· {s.pais}</span></>,
            valor: s.docs_excepcion, extra: fmt.mxn(s.monto_excepcion), color: colorPais(s.pais),
          }))} />
          <div className="mt-8 flex flex-wrap gap-x-5 gap-y-2 font-mono text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
            {paises.map((p) => <span key={p} className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full" style={{ background: colorPais(p) }} />{p}</span>)}
          </div>
        </InView>
      </div>

      {/* ── Más sospechosos ────────────────────────────────────── */}
      <InView className="mb-24">
        <Seccion n="03" titulo="Los más sospechosos" accion={
          <Link href={`/excepciones${qs}`} className="group inline-flex items-center gap-1.5 text-[13px] text-muted-foreground transition hover:text-foreground">
            Toda la bandeja <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-0.5" />
          </Link>
        }><span /></Seccion>
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {r.top.slice(0, 6).map((d, i) => (
            <Link key={d.doc_id} href={`/documento/${encodeURIComponent(d.doc_id)}${qs}`}
                  className="panel group relative overflow-hidden rounded-2xl border border-white/[0.07] p-6 transition duration-300 hover:-translate-y-0.5 hover:border-white/15">
              <div className="pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full bg-signal/0 blur-3xl transition duration-500 group-hover:bg-signal/20" />
              <div className="flex items-center justify-between">
                <span className="font-mono text-[10px] text-muted-foreground">#{String(i + 1).padStart(2, "0")}</span>
                <Prioridad p={d.prioridad} />
              </div>
              <div className="display num mt-5 text-[38px] leading-none">{fmt.mxn(d.monto_mxn)}</div>
              <div className="mt-2 flex items-center gap-2 text-[12.5px]">
                <span className="font-medium">{d.usuario}</span>
                <span className="text-muted-foreground">· {d.pais} · {d.sociedad}</span>
              </div>
              <p className="mt-4 line-clamp-2 min-h-[36px] text-[12.5px] leading-snug text-muted-foreground">
                {d.explicacion?.[0]?.evidencia}
              </p>
              <div className="mt-5 flex items-center justify-between border-t border-white/[0.06] pt-4">
                <span className="font-mono text-[11px] text-foreground/70">{d.doc_id}</span>
                <span className="flex items-center gap-2"><Reglas ids={d.reglas_violadas} /><ArrowUpRight className="h-4 w-4 text-muted-foreground transition group-hover:text-foreground" /></span>
              </div>
            </Link>
          ))}
        </div>
      </InView>

      {/* ── Reglas + copiloto ──────────────────────────────────── */}
      <div className="grid gap-14 xl:grid-cols-[1.45fr_1fr]">
        <InView>
          <Seccion n="04" titulo="Reglas del socio" accion={
            <Link href={`/reglas${qs}`} className="group inline-flex items-center gap-1.5 text-[13px] text-muted-foreground transition hover:text-foreground">
              Ajustar <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-0.5" />
            </Link>
          }><span /></Seccion>
          <BarrasLista data={r.por_regla.map((x) => ({
            id: x.id, nombre: <><span className="mr-2 font-mono text-[11px] text-signal-soft">{x.id}</span>{x.nombre}</>,
            valor: x.docs, extra: fmt.mxn(x.monto), color: "#ece9e2",
          }))} />
        </InView>
        <InView delay={0.1}>
          <Card className="overflow-hidden p-8">
            <div className="pointer-events-none absolute -right-16 -top-16 h-52 w-52 rounded-full bg-signal/15 blur-3xl" />
            <div className="eyebrow">Copiloto</div>
            <div className="display mt-3 text-[30px] leading-tight">El periodo,<br /><em>en una cuartilla.</em></div>
            <p className="mt-3 max-w-xs text-[13px] text-muted-foreground">Redactado solo con las cifras de esta pantalla. Cada número se verifica.</p>
            <div className="mt-7"><BotonResumenPeriodo filtro={f as Record<string, unknown>} alcance={alcance} /></div>
          </Card>
        </InView>
      </div>
    </>
  );
}
