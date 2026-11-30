import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { rpc } from "@/lib/db";
import { qsDe, type SP } from "@/lib/filtros";
import { fmt, GRUPO_LABEL } from "@/lib/utils";
import { Explicacion, Prioridad, Veredicto, type Evidencia } from "@/components/app/common";
import { FeedbackForm } from "@/components/app/feedback-form";
import { Subgrafo } from "@/components/app/subgrafo";
import { BotonCedula } from "@/components/app/cedula";
import { Anillo, InView, Num, Reveal } from "@/components/app/motion";

interface Detalle {
  documento: {
    doc_id: string; sociedad: string; sociedad_nombre: string; pais: string; num_doc: string; tipo_doc: string; tipo_doc_desc: string;
    transaccion: string; usuario: string; area: string; tipo_usuario: string; fecha_contable: string; fecha_creacion: string;
    moneda: string; monto_mxn: number; captura_manual: boolean; rezago_dias: number; fin_semana: boolean; usuario_baja_a_fecha: boolean;
    usuario_generico: boolean; creado_post_corte: boolean; importe_redondo: boolean; score: number; percentil: number; prioridad: string;
    segunda_opinion: number | null; explicacion: Evidencia[]; reglas_violadas: string[];
  } | null;
  atributos: { justo_bajo_umbral: boolean; fecha_baja_usuario: string | null; monto_mo: number } | null;
  score: { bits: Record<string, number>; componentes: Record<string, number> } | null;
  lineas: { num_linea: number; cuenta: string; cuenta_desc: string; grupo_analisis: string; rubro: string; comunidad: number | null; dh: string; moneda: string; importe_mo: number; importe_mxn: number; tc_aplicado: number }[];
  reglas: { regla_id: string; nombre: string; riesgo: string; severidad: string; activa: boolean; origen: string; estado: string; motivo: string | null }[];
  estadisticas: { universo: number; docs_misma_combinacion: number; docs_usuario: number; docs_usuario_misma_combinacion: number; usuarios_con_esta_combinacion: number; monto_mediano_combinacion: number };
  cuentas_usuario: { cuenta: string; cuenta_desc: string; docs_usuario: number; docs_universo: number }[];
  aristas: { cuenta_a: string; cuenta_b: string; docs: number; pmi: number; rara: boolean }[];
  feedback: { id: number; veredicto: string; comentario: string; auditor_nombre: string; regla_id: string | null; creado_en: string }[];
  cedulas: { id: number; modelo: string; creado_en: string }[];
}

function Bloque({ titulo, sub, children, className }: { titulo: string; sub?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <InView className={className}>
      <div className="mb-7">
        <h2 className="display text-[32px] leading-tight md:text-[40px]">{titulo}</h2>
        {sub && <p className="mt-2 text-[17px] text-gris">{sub}</p>}
      </div>
      {children}
    </InView>
  );
}

export default async function DocumentoPage({ params, searchParams }: { params: { id: string }; searchParams: SP }) {
  const id = decodeURIComponent(params.id);
  const d = await rpc<Detalle>("app_documento", { p_doc: id });
  if (!d.documento) notFound();
  const doc = d.documento;
  const e = d.estadisticas;
  const qs = qsDe(searchParams);
  const pctCombo = (100 * e.docs_misma_combinacion) / e.universo;
  const rara = [...d.aristas].sort((a, b) => a.docs - b.docs)[0];
  const veces = e.monto_mediano_combinacion ? doc.monto_mxn / e.monto_mediano_combinacion : null;

  // Frases en lenguaje claro, con números (lo que el auditor puede repetir en su cédula)
  const frases: { t: React.ReactNode; alerta?: boolean }[] = [];
  frases.push({
    t: <>Esta combinación de cuentas aparece en <b>{fmt.int(e.docs_misma_combinacion)}</b> de {fmt.int(e.universo)} documentos ({fmt.pct(pctCombo, pctCombo < 0.1 ? 3 : 2)}) y la usan {e.usuarios_con_esta_combinacion} usuario(s).</>,
    alerta: e.docs_misma_combinacion <= 10,
  });
  frases.push({
    t: <><b>{doc.usuario}</b> la ha registrado <b>{fmt.int(e.docs_usuario_misma_combinacion)}</b> vez(ces) en sus {fmt.int(e.docs_usuario)} documentos.</>,
    alerta: e.docs_usuario_misma_combinacion <= 3,
  });
  d.cuentas_usuario.filter((c) => c.docs_usuario <= 3).forEach((c) =>
    frases.push({ t: <>{doc.usuario} usó <b>{c.cuenta_desc}</b> solo en {fmt.int(c.docs_usuario)} de sus documentos (aparece en {fmt.int(c.docs_universo)} del universo).</>, alerta: true }));
  if (rara) frases.push({ t: <>Las cuentas más raras del asiento aparecen juntas en <b>{fmt.int(rara.docs)}</b> documentos de todo el universo.</>, alerta: rara.rara });
  if (veces && (veces >= 3 || veces <= 0.2)) frases.push({ t: <>El monto es <b>{fmt.dec1(veces)}×</b> la mediana de su combinación ({fmt.mxn(e.monto_mediano_combinacion)}).</>, alerta: veces >= 3 });
  if (doc.usuario_baja_a_fecha) frases.push({ t: <>El usuario estaba <b>dado de baja</b> desde el {fmt.fecha(d.atributos?.fecha_baja_usuario)} y creó el documento el {fmt.fecha(doc.fecha_creacion)}.</>, alerta: true });
  if (doc.usuario_generico) frases.push({ t: <>Registrado con un <b>usuario genérico</b>: no identifica a una persona.</>, alerta: true });
  if (doc.fin_semana && doc.captura_manual) frases.push({ t: <>Captura <b>manual en fin de semana</b>.</>, alerta: true });
  if (doc.rezago_dias > 5) frases.push({ t: <>Se creó <b>{doc.rezago_dias} días</b> después de su fecha contable.</>, alerta: doc.rezago_dias > 30 });
  if (doc.creado_post_corte) frases.push({ t: <>Se creó <b>después del corte</b> del periodo (30-sep-2026).</>, alerta: true });
  if (doc.importe_redondo) frases.push({ t: <>El monto es <b>redondo</b> ({fmt.mxnFull(doc.monto_mxn)}).</>, alerta: true });
  if (d.atributos?.justo_bajo_umbral) frases.push({ t: <>El monto está <b>justo debajo de un umbral</b> de autorización (posible fraccionamiento).</> });
  frases.sort((a, b) => Number(!!b.alerta) - Number(!!a.alerta));

  const violadas = d.reglas.filter((r) => r.estado === "excepcion" && r.activa);
  const explicadas = d.reglas.filter((r) => r.estado === "explicado");
  const cargos = d.lineas.filter((l) => l.dh === "S");
  const abonos = d.lineas.filter((l) => l.dh !== "S");
  const colorP = doc.prioridad === "alta" ? "#ff3b30" : doc.prioridad === "media" ? "#ff9f0a" : "#86868b";
  const nAlertas = frases.filter((f) => f.alerta).length;

  return (
    <>
      <Link href={`/excepciones${qs}`} className="group mb-10 inline-flex items-center gap-1 text-[15px] text-azul-texto hover:underline">
        <ChevronLeft className="h-4 w-4 transition group-hover:-translate-x-0.5" />Bandeja
      </Link>

      {/* ── Héroe: el monto es el titular ──────────────────────── */}
      <Reveal className="mb-24">
        <div className="grid items-center gap-12 lg:grid-cols-[1fr_auto]">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-3">
              <span className="rounded-full bg-black/[0.05] px-3 py-1 font-mono text-[13px] text-tinta">{doc.doc_id}</span>
              <Prioridad p={doc.prioridad} />
              <Veredicto v={d.feedback[0]?.veredicto} />
            </div>
            <div className="display num mt-6 break-words text-[clamp(56px,8.5vw,112px)] leading-[0.95] tracking-[-0.05em]">
              <Num value={doc.monto_mxn} format="mxnFull" duration={1.6} />
            </div>
            <div className="mt-4 text-[19px] tracking-[-0.015em] text-gris">
              Monto en pesos{doc.moneda !== "MXN" ? ` · capturado en ${doc.moneda}` : ""}
            </div>
          </div>
          <div className="panel flex items-center gap-8 p-7">
            <Anillo pct={doc.percentil} color={colorP} size={160}>
              <div>
                <div className="num text-[44px] font-semibold leading-none tracking-[-0.04em] text-tinta">{fmt.dec1(doc.score)}</div>
                <div className="mt-1.5 text-[13px] font-medium text-gris">score</div>
              </div>
            </Anillo>
            <div className="space-y-5">
              <div>
                <div className="eyebrow">Percentil</div>
                <div className="num mt-1 text-[24px] font-semibold tracking-[-0.02em] text-tinta">{fmt.dec2(doc.percentil)}</div>
              </div>
              <div>
                <div className="eyebrow">Segunda opinión</div>
                <div className="num mt-1 text-[24px] font-semibold tracking-[-0.02em] text-tinta">{fmt.dec1(doc.segunda_opinion)}</div>
              </div>
            </div>
          </div>
        </div>

        <div className="tile mt-12 grid grid-cols-2 gap-y-6 px-2 py-7 md:grid-cols-4 md:divide-x md:divide-black/[0.08]">
          {[
            ["Usuario", <Link key="u" href={`/usuarios/${encodeURIComponent(doc.usuario)}${qs}`} className="text-azul-texto hover:underline">{doc.usuario} ›</Link>, `${doc.area} · ${doc.tipo_usuario}`],
            ["Sociedad", `${doc.sociedad} · ${doc.pais}`, doc.sociedad_nombre],
            ["Tipo", `${doc.tipo_doc} · ${doc.transaccion}`, `${doc.tipo_doc_desc} · ${doc.captura_manual ? "manual" : "automática"}`],
            ["Fecha contable", fmt.fecha(doc.fecha_contable), `creado ${fmt.fecha(doc.fecha_creacion)}`],
          ].map(([k, v, s]) => (
            <div key={k as string} className="min-w-0 px-6">
              <div className="eyebrow">{k}</div>
              <div className="mt-1.5 truncate text-[19px] font-semibold tracking-[-0.02em] text-tinta">{v}</div>
              <div className="mt-1 truncate text-[13px] text-gris">{s}</div>
            </div>
          ))}
        </div>
      </Reveal>

      <div className="grid gap-16 xl:grid-cols-[1fr_380px]">
        <div className="min-w-0 space-y-24">
          {/* ── Por qué ─────────────────────────────────────────── */}
          <Bloque titulo="Por qué es atípico." sub={nAlertas > 0 ? <>{nAlertas} {nAlertas === 1 ? "señal pide" : "señales piden"} atención.</> : undefined}>
            <ol className="divide-y divide-black/[0.06] overflow-hidden rounded-4xl bg-white shadow-tile ring-1 ring-black/[0.04]">
              {frases.map((f, i) => (
                <li key={i} className="grid grid-cols-[40px_1fr] items-start gap-5 px-7 py-6 [&_b]:font-semibold [&_b]:text-tinta">
                  <span className={`num grid h-9 w-9 place-items-center rounded-full text-[15px] font-semibold ${f.alerta ? "bg-alerta text-white" : "bg-black/[0.05] text-gris"}`}>
                    {i + 1}
                  </span>
                  <span className={`pt-1 text-[17px] leading-[1.55] ${f.alerta ? "text-tinta" : "text-gris"}`}>{f.t}</span>
                </li>
              ))}
            </ol>
          </Bloque>

          {/* ── Subgrafo ────────────────────────────────────────── */}
          <Bloque titulo="El asiento como red." sub="Cargos a la izquierda. Abonos a la derecha.">
            <div className="tile p-4 md:p-6">
              <div className="overflow-hidden rounded-3xl bg-white p-2 shadow-tile md:p-4">
                <Subgrafo docId={doc.doc_id} usuario={doc.usuario} sociedad={doc.sociedad} pais={doc.pais} lineas={d.lineas} aristas={d.aristas} />
              </div>
            </div>
          </Bloque>

          {/* ── Partidas ────────────────────────────────────────── */}
          <Bloque titulo="Partidas." sub={<>Rezago de {doc.rezago_dias} días. Importes en MXN.</>}>
            <div className="grid gap-5 md:grid-cols-2">
              {[["Cargos", cargos], ["Abonos", abonos]].map(([t, ls]) => {
                const filas = ls as Detalle["lineas"];
                return (
                  <div key={t as string} className="overflow-hidden rounded-4xl bg-white shadow-tile ring-1 ring-black/[0.04]">
                    <div className="flex items-baseline justify-between px-6 pb-3 pt-6">
                      <span className="text-[21px] font-semibold tracking-[-0.02em] text-tinta">{t as string}</span>
                      <span className="text-[13px] text-gris">{filas.length} {filas.length === 1 ? "partida" : "partidas"}</span>
                    </div>
                    <ul className="divide-y divide-black/[0.06] border-t border-black/[0.06]">
                      {filas.map((l) => (
                        <li key={l.num_linea} className="flex items-baseline justify-between gap-4 px-6 py-3.5">
                          <div className="min-w-0">
                            <div className="truncate text-[15px] text-tinta">{l.cuenta_desc}</div>
                            <div className="mt-0.5 truncate text-[13px] text-gris"><span className="font-mono">{l.cuenta}</span> · {GRUPO_LABEL[l.grupo_analisis] ?? l.grupo_analisis}</div>
                          </div>
                          <div className="shrink-0 text-right">
                            <div className="num text-[15px] font-medium text-tinta">{fmt.dec2(Math.abs(l.importe_mxn))}</div>
                            {l.moneda !== "MXN" && <div className="num text-[13px] text-gris">{fmt.dec2(Math.abs(l.importe_mo))} {l.moneda}</div>}
                          </div>
                        </li>
                      ))}
                    </ul>
                  </div>
                );
              })}
            </div>
          </Bloque>
        </div>

        {/* ── Columna de acción ──────────────────────────────────── */}
        <aside className="space-y-5 xl:sticky xl:top-[126px] xl:self-start">
          <InView className="panel p-7">
            <div className="mb-4 flex items-baseline justify-between gap-3">
              <h3 className="text-[21px] font-semibold tracking-[-0.02em] text-tinta">Reglas</h3>
              {violadas.length > 0 && <span className="num shrink-0 text-[15px] font-semibold text-alerta-texto">{violadas.length} {violadas.length === 1 ? "violada" : "violadas"}</span>}
            </div>
            {violadas.length === 0 && explicadas.length === 0 && <div className="text-[15px] text-gris">No viola reglas activas.</div>}
            <div className="space-y-2.5">
              {violadas.map((r) => (
                <div key={r.regla_id} className="rounded-2xl bg-alerta/[0.06] p-4">
                  <div className="flex items-baseline gap-2.5">
                    <span className="shrink-0 rounded-full bg-alerta px-2 py-0.5 text-[12px] font-semibold text-white">{r.regla_id}</span>
                    <span className="text-[15px] font-medium text-tinta">{r.nombre}</span>
                  </div>
                  <div className="mt-2 text-[13px] leading-snug text-gris">{r.riesgo}</div>
                  <div className="mt-1.5 text-[12px] font-medium text-gris">{r.origen === "socio" ? "Regla del socio" : r.origen === "equipo" ? "Propuesta del equipo" : "Agregada en la app"}</div>
                </div>
              ))}
              {explicadas.map((r) => (
                <div key={r.regla_id} className="rounded-2xl bg-gris-fondo p-4">
                  <div className="flex items-baseline gap-2.5">
                    <span className="shrink-0 rounded-full bg-black/[0.06] px-2 py-0.5 text-[12px] font-semibold text-gris">{r.regla_id}</span>
                    <span className="text-[15px] text-gris">{r.nombre}</span>
                  </div>
                  <div className="mt-2 text-[13px] leading-snug text-gris"><span className="font-medium text-verde-texto">Explicada:</span> {r.motivo}</div>
                </div>
              ))}
            </div>
          </InView>

          <InView className="panel p-7">
            <div className="mb-5 flex items-baseline justify-between">
              <h3 className="text-[21px] font-semibold tracking-[-0.02em] text-tinta">Evidencias del score</h3>
              <span className="text-[13px] text-gris">puntos</span>
            </div>
            <Explicacion items={doc.explicacion} />
          </InView>

          <InView className="panel p-7">
            <h3 className="mb-4 text-[21px] font-semibold tracking-[-0.02em] text-tinta">Tu veredicto</h3>
            <FeedbackForm docId={doc.doc_id} reglas={violadas.map((r) => ({ regla_id: r.regla_id, nombre: r.nombre }))} />
            {d.feedback.length > 0 && (
              <ul className="mt-6 divide-y divide-black/[0.06] border-t border-black/[0.06]">
                {d.feedback.map((f) => (
                  <li key={f.id} className="py-4">
                    <div className="flex items-center justify-between gap-2"><Veredicto v={f.veredicto} /><span className="text-[12px] text-gris">{fmt.fechaHora(f.creado_en)}</span></div>
                    <div className="mt-2 text-[15px] leading-relaxed text-tinta">{f.comentario}</div>
                    <div className="mt-1 text-[13px] text-gris">{f.auditor_nombre}{f.regla_id ? ` · ${f.regla_id}` : ""}</div>
                  </li>
                ))}
              </ul>
            )}
          </InView>

          <InView className="tile p-7">
            <h3 className="text-[21px] font-semibold tracking-[-0.02em] text-tinta">Cédula de auditoría</h3>
            <p className="mb-4 mt-1 text-[15px] text-gris">Lista para el expediente.</p>
            <BotonCedula docId={doc.doc_id} existentes={d.cedulas.length} />
          </InView>
        </aside>
      </div>
    </>
  );
}
