import Link from "next/link";
import { rpc } from "@/lib/db";
import { filtroDe, qsDe, type SP } from "@/lib/filtros";
import { colorPais, fmt, MESES } from "@/lib/utils";
import { Button } from "@/components/ui";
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
  por_regla: { id: string; nombre: string; severidad: string; origen: string; docs: number; monto: number }[];
  prioridad: Record<string, number>;
  top: { doc_id: string; usuario: string; pais: string; sociedad: string; monto_mxn: number; score: number; prioridad: string; reglas_violadas: string[]; explicacion: Evidencia[] }[];
}

function Enlace({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link href={href} className="whitespace-nowrap text-[17px] text-azul-texto hover:underline">
      {children} ›
    </Link>
  );
}

function Punto({ color, children }: { color: string; children: React.ReactNode }) {
  return (
    <span className="flex items-center gap-2">
      <span className="h-2.5 w-2.5 rounded-full" style={{ background: color }} />
      {children}
    </span>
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
      {/* ── Héroe: titular centrado y el universo debajo, como un producto ── */}
      <section className="relative mb-24 text-center">
        <Reveal>
          <div className="text-[17px] font-semibold tracking-[-0.02em] text-gris md:text-[19px]">
            {MESES[f.mes_desde ?? 1]}–{MESES[f.mes_hasta ?? 9]} 2026 · {r.por_sociedad.length} sociedades · {paises.length} países
          </div>
        </Reveal>
        <Reveal delay={0.1}>
          <h1 className="display mx-auto mt-4 max-w-5xl text-balance text-[48px] leading-[1.04] sm:text-[64px] md:text-[80px] md:leading-[1.02]">
            <Num value={k.documentos} duration={2} /> asientos.
            <br />
            <span className="text-signal-gradient"><Num value={k.docs_excepcion} duration={2.4} /> piden atención.</span>
          </h1>
        </Reveal>
        <Reveal delay={0.3}>
          <p className="mt-6 text-[21px] leading-snug tracking-[-0.02em] text-gris md:text-[24px]">Todo el universo. No una muestra.</p>
        </Reveal>
        <Reveal delay={0.45} className="mt-9 flex flex-wrap items-center justify-center gap-x-8 gap-y-4">
          <Button asChild size="lg">
            <Link href={`/excepciones${qs}`}>Abrir la bandeja</Link>
          </Button>
          <Enlace href={`/grafo${qs}`}>Ver el grafo</Enlace>
        </Reveal>

        <Reveal delay={0.6} y={30}>
          <div className="relative -mx-8 mt-6 h-[clamp(420px,52vw,620px)]">
            <GalaxiaDiferida brazos={r.por_sociedad} className="absolute inset-0 [&>canvas]:!h-full [&>canvas]:!w-full" />
          </div>
          <div className="mt-2 flex flex-wrap items-center justify-center gap-x-7 gap-y-2 text-[14px] text-gris">
            <Punto color="#1d1d1f">Un punto, un documento</Punto>
            <Punto color="#ff3b30">Prioridad alta</Punto>
            <Punto color="#ff9f0a">Otras excepciones</Punto>
            <span>Cada gajo, una sociedad</span>
          </div>
        </Reveal>
      </section>

      {/* ── Ficha técnica: cinco cifras ── */}
      <InView className="mb-32 grid grid-cols-2 gap-y-12 border-y border-black/[0.08] py-14 lg:grid-cols-5 lg:divide-x lg:divide-black/[0.08] [&_.num]:whitespace-nowrap [&_.num]:text-[40px] lg:[&_.num]:text-[30px] xl:[&_.num]:text-[34px]">
        <Kpi className="col-span-2 px-4 text-center lg:col-span-1" label="Monto revisado" value={k.monto_total} format="mxn" sub="100% del universo" />
        <Kpi className="col-span-2 px-4 text-center lg:col-span-1" label="Monto en riesgo" value={k.monto_riesgo} format="mxn" sub={<>{fmt.pct(pctMonto, 2)} del total</>} />
        <Kpi className="px-4 text-center" label="Prioridad alta" value={k.docs_alta} tone="critico" sub="Top 1% por score" />
        <Kpi className="px-4 text-center" label="Violan reglas" value={k.docs_reglas} sub={<>{k.reglas_activas} reglas activas</>} />
        <Kpi className="col-span-2 px-4 text-center lg:col-span-1" label="Revisados" value={k.revisados} sub={<>{k.a_investigar} a investigar</>} />
      </InView>

      {/* ── Cómo funciona: el proceso en cinco pasos ── */}
      <section className="mb-32">
        <InView className="mb-10 text-center">
          <h2 className="display text-[32px] leading-tight md:text-[48px]">Cómo funciona.</h2>
          <p className="mt-3 text-[19px] tracking-[-0.015em] text-gris">De SAP a una lista ordenada, en cinco pasos.</p>
        </InView>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {[
            { t: "Limpia", d: `${fmt.int(k.documentos)} asientos. 13 inconsistencias documentadas, 36 pruebas de calidad. Nada se borra: lo raro se marca.`, href: `/libro${qs}`, l: "Ver el libro" },
            { t: "Aplica reglas", d: "Las 5 reglas del socio y 4 propuestas del equipo, guardadas como datos que auditoría edita sin programar.", href: `/reglas${qs}`, l: "Ver reglas" },
            { t: "Mapea cuentas", d: "Un grafo une cuentas que aparecen juntas. Encuentra 7 ciclos contables y las combinaciones que casi nunca pasan.", href: `/grafo${qs}`, l: "Ver el grafo" },
            { t: "Mide la sorpresa", d: "15 señales, cada una convertida en qué tan rara es. La suma ordena del más al menos sospechoso.", href: `/excepciones${qs}`, l: "Ver la bandeja" },
            { t: "Explica", d: "Cada caso dice por qué salió. Y a Argus le puedes preguntar lo que sea, con la fuente a la vista.", href: "/asistente", l: "Preguntarle" },
          ].map((p, i) => (
            <InView key={p.t} delay={i * 0.06}>
              <Link href={p.href} className="panel group flex h-full flex-col p-7 transition duration-300 hover:-translate-y-1 hover:shadow-flota">
                <span className="num text-[15px] font-semibold text-alerta-texto">{String(i + 1).padStart(2, "0")}</span>
                <h3 className="mt-4 text-[22px] font-semibold tracking-[-0.025em] text-tinta">{p.t}</h3>
                <p className="mt-2 text-[15px] leading-snug text-gris">{p.d}</p>
                <span className="mt-auto pt-6 text-[15px] text-azul-texto group-hover:underline">{p.l} ›</span>
              </Link>
            </InView>
          ))}
        </div>
      </section>

      {/* ── Bento: el año y con quién escalar ── */}
      <InView className="mb-6 text-center">
        <h2 className="display text-[32px] leading-tight md:text-[48px]">El año, de un vistazo.</h2>
      </InView>
      <div className="mb-32 grid gap-5 lg:grid-cols-5">
        <InView className="tile p-8 md:p-10 lg:col-span-3">
          <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
            <div>
              <div className="eyebrow">Excepciones por mes</div>
              <h3 className="mt-1 text-[28px] font-semibold tracking-[-0.025em] text-tinta">El pulso del año</h3>
            </div>
            <div className="flex items-center gap-5 text-[13px] text-gris">
              <Punto color="#ff9f0a">Excepción</Punto>
              <Punto color="#ff3b30">Alta</Punto>
            </div>
          </div>
          <TendenciaMensual data={r.mensual} />
        </InView>
        <InView delay={0.08} className="panel flex flex-col p-8 md:p-10 lg:col-span-2">
          <div className="eyebrow">Excepciones por sociedad</div>
          <h3 className="mb-8 mt-1 text-[28px] font-semibold tracking-[-0.025em] text-tinta">Con quién escalar</h3>
          <BarrasLista data={r.por_sociedad.map((s) => ({
            id: s.sociedad,
            nombre: <><span className="font-mono text-[13px] font-medium">{s.sociedad}</span> <span className="text-gris">· {s.pais}</span></>,
            valor: s.docs_excepcion, extra: fmt.mxn(s.monto_excepcion), color: colorPais(s.pais),
          }))} />
          <div className="mt-auto flex flex-wrap gap-x-5 gap-y-2 pt-8 text-[13px] text-gris">
            {paises.map((p) => <Punto key={p} color={colorPais(p)}>{p}</Punto>)}
          </div>
        </InView>
      </div>

      {/* ── Los más sospechosos ── */}
      <section className="mb-32">
        <InView className="mb-10 flex flex-col items-center gap-3 text-center">
          <h2 className="display text-[32px] leading-tight md:text-[48px]">Los más sospechosos.</h2>
          <Enlace href={`/excepciones${qs}`}>Toda la bandeja</Enlace>
        </InView>
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {r.top.slice(0, 6).map((d, i) => (
            <InView key={d.doc_id} delay={(i % 3) * 0.06}>
              <Link href={`/documento/${encodeURIComponent(d.doc_id)}${qs}`}
                    className="panel group flex h-full flex-col p-8 transition duration-300 hover:-translate-y-1 hover:shadow-flota">
                <div className="flex items-center justify-between">
                  <span className="num text-[15px] font-semibold text-gris-claro">{i + 1}</span>
                  <Prioridad p={d.prioridad} />
                </div>
                <div className="num mt-6 text-[44px] font-semibold leading-none tracking-[-0.04em] text-tinta">{fmt.mxn(d.monto_mxn)}</div>
                <div className="mt-3 text-[15px]">
                  <span className="font-semibold text-tinta">{d.usuario}</span>
                  <span className="text-gris"> · {d.pais} · {d.sociedad}</span>
                </div>
                <p className="mt-4 line-clamp-2 min-h-[44px] text-[15px] leading-snug text-gris">
                  {d.explicacion?.[0]?.evidencia}
                </p>
                <div className="mt-auto flex items-center justify-between gap-3 border-t border-black/[0.06] pt-5">
                  <span className="truncate font-mono text-[13px] text-gris">{d.doc_id}</span>
                  <span className="flex shrink-0 items-center gap-3">
                    <Reglas ids={d.reglas_violadas} />
                    <span className="text-[15px] text-azul-texto group-hover:underline">Ver ›</span>
                  </span>
                </div>
              </Link>
            </InView>
          ))}
        </div>
      </section>

      {/* ── Reglas del socio + copiloto ── */}
      <div className="grid gap-5 lg:grid-cols-5">
        <InView className="tile p-8 md:p-10 lg:col-span-3">
          <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
            <div>
              <div className="eyebrow">Documentos por regla</div>
              <h3 className="mt-1 text-[28px] font-semibold tracking-[-0.025em] text-tinta">Reglas</h3>
              <div className="mt-2 flex gap-4 text-[13px] text-gris">
                <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-tinta" />Del socio</span>
                <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-[#a1a1a6]" />Propuestas del equipo</span>
              </div>
            </div>
            <Enlace href={`/reglas${qs}`}>Ajustar</Enlace>
          </div>
          <BarrasLista data={[...r.por_regla].sort((a, b) => Number(a.origen !== "socio") - Number(b.origen !== "socio") || b.docs - a.docs).map((x) => ({
            id: x.id,
            nombre: <><span className={`mr-2 font-semibold ${x.origen === "socio" ? "text-alerta-texto" : "text-gris"}`}>{x.id}</span>{x.nombre}
              {x.origen !== "socio" && <span className="ml-2 text-[13px] text-gris">· {x.origen === "equipo" ? "propuesta" : "agregada"}</span>}</>,
            valor: x.docs, extra: fmt.mxn(x.monto), color: x.origen === "socio" ? "#1d1d1f" : "#a1a1a6",
          }))} />
        </InView>
        <InView delay={0.08} className="panel flex flex-col justify-between p-8 md:p-10 lg:col-span-2">
          <div>
            <div className="eyebrow">Copiloto</div>
            <div className="display mt-2 text-[36px] leading-[1.08] md:text-[40px]">
              El periodo,<br /><span className="text-azul-gradient">en una cuartilla.</span>
            </div>
            <p className="mt-4 text-[17px] leading-snug text-gris">Con las cifras de esta pantalla. Cada número, verificado.</p>
          </div>
          <div className="mt-10"><BotonResumenPeriodo filtro={f as Record<string, unknown>} alcance={alcance} /></div>
        </InView>
      </div>
    </>
  );
}
