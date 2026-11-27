import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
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
  reglas: { regla_id: string; nombre: string; riesgo: string; severidad: string; activa: boolean; estado: string; motivo: string | null }[];
  estadisticas: { universo: number; docs_misma_combinacion: number; docs_usuario: number; docs_usuario_misma_combinacion: number; usuarios_con_esta_combinacion: number; monto_mediano_combinacion: number };
  cuentas_usuario: { cuenta: string; cuenta_desc: string; docs_usuario: number; docs_universo: number }[];
  aristas: { cuenta_a: string; cuenta_b: string; docs: number; pmi: number; rara: boolean }[];
  feedback: { id: number; veredicto: string; comentario: string; auditor_nombre: string; regla_id: string | null; creado_en: string }[];
  cedulas: { id: number; modelo: string; creado_en: string }[];
}

function Bloque({ n, titulo, children, className }: { n: string; titulo: string; children: React.ReactNode; className?: string }) {
  return (
    <InView className={className}>
      <div className="mb-6 flex items-baseline gap-4">
        <span className="font-mono text-[11px] text-signal">{n}</span>
        <h2 className="display text-[28px] leading-none">{titulo}</h2>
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
  const colorP = doc.prioridad === "alta" ? "#ff5a36" : doc.prioridad === "media" ? "#f2b544" : "#8b8a85";

  return (
    <>
      <Link href={`/excepciones${qs}`} className="group mb-10 inline-flex items-center gap-2 font-mono text-[10.5px] uppercase tracking-[0.14em] text-muted-foreground transition hover:text-foreground">
        <ArrowLeft className="h-3.5 w-3.5 transition group-hover:-translate-x-0.5" />Bandeja
      </Link>

      {/* ── Encabezado ─────────────────────────────────────────── */}
      <Reveal className="mb-20 grid items-end gap-10 lg:grid-cols-[1fr_auto]">
        <div>
          <div className="flex flex-wrap items-center gap-4">
            <span className="font-mono text-[13px] text-foreground/80">{doc.doc_id}</span>
            <Prioridad p={doc.prioridad} />
            <Veredicto v={d.feedback[0]?.veredicto} />
          </div>
          <div className="display num mt-5 text-[clamp(64px,8vw,104px)] leading-[0.9] text-gradient">
            <Num value={doc.monto_mxn} format="mxnFull" duration={1.6} />
          </div>
          <div className="mt-6 flex flex-wrap gap-x-10 gap-y-4">
            {[
              ["Usuario", <Link key="u" href={`/usuarios/${encodeURIComponent(doc.usuario)}${qs}`} className="underline decoration-white/15 underline-offset-4 hover:decoration-white/50">{doc.usuario}</Link>, `${doc.area} · ${doc.tipo_usuario}`],
              ["Sociedad", `${doc.sociedad} · ${doc.pais}`, doc.sociedad_nombre],
              ["Tipo", `${doc.tipo_doc} · ${doc.transaccion}`, `${doc.tipo_doc_desc} · ${doc.captura_manual ? "manual" : "automática"}`],
              ["Fecha contable", fmt.fecha(doc.fecha_contable), `creado ${fmt.fecha(doc.fecha_creacion)}`],
            ].map(([k, v, s]) => (
              <div key={k as string}>
                <div className="eyebrow text-[9.5px]">{k}</div>
                <div className="mt-1.5 text-[15px]">{v}</div>
                <div className="mt-0.5 text-[11.5px] text-muted-foreground">{s}</div>
              </div>
            ))}
          </div>
        </div>
        <div className="flex items-center gap-8">
          <Anillo pct={doc.percentil} color={colorP} size={150}>
            <div>
              <div className="display num text-[38px] leading-none">{fmt.dec1(doc.score)}</div>
              <div className="eyebrow mt-1.5 text-[9px]">score</div>
            </div>
          </Anillo>
          <div className="space-y-4">
            <div><div className="eyebrow text-[9.5px]">Percentil</div><div className="num mt-1 font-mono text-[15px]">{fmt.dec2(doc.percentil)}</div></div>
            <div><div className="eyebrow text-[9.5px]">2ª opinión</div><div className="num mt-1 font-mono text-[15px]">{fmt.dec1(doc.segunda_opinion)}</div></div>
          </div>
        </div>
      </Reveal>

      <div className="grid gap-16 xl:grid-cols-[1fr_380px]">
        <div className="space-y-20">
          {/* ── Por qué ─────────────────────────────────────────── */}
          <Bloque n="01" titulo="Por qué es atípico">
            <ol className="divide-y divide-white/[0.05] border-y border-white/[0.05]">
              {frases.map((f, i) => (
                <li key={i} className="grid grid-cols-[40px_1fr] gap-4 py-5 [&_b]:font-medium [&_b]:text-foreground">
                  <span className={`font-mono text-[11px] ${f.alerta ? "text-signal" : "text-muted-foreground/60"}`}>{String(i + 1).padStart(2, "0")}</span>
                  <span className={`text-[17px] leading-relaxed ${f.alerta ? "text-foreground/90" : "text-muted-foreground"}`}>{f.t}</span>
                </li>
              ))}
            </ol>
          </Bloque>

          {/* ── Subgrafo ────────────────────────────────────────── */}
          <Bloque n="02" titulo="El asiento como red">
            <div className="panel rounded-2xl border border-white/[0.07] p-4">
              <Subgrafo docId={doc.doc_id} usuario={doc.usuario} sociedad={doc.sociedad} pais={doc.pais} lineas={d.lineas} aristas={d.aristas} />
            </div>
          </Bloque>

          {/* ── Partidas ────────────────────────────────────────── */}
          <Bloque n="03" titulo="Partidas">
            <div className="grid gap-8 md:grid-cols-2">
              {[["Cargos", cargos], ["Abonos", abonos]].map(([t, ls]) => (
                <div key={t as string}>
                  <div className="eyebrow mb-3 flex justify-between"><span>{t as string}</span><span>MXN</span></div>
                  <ul className="border-t border-white/[0.06]">
                    {(ls as Detalle["lineas"]).map((l) => (
                      <li key={l.num_linea} className="flex items-baseline justify-between gap-4 border-b border-white/[0.04] py-3">
                        <div className="min-w-0">
                          <div className="truncate text-[13.5px]">{l.cuenta_desc}</div>
                          <div className="font-mono text-[10.5px] text-muted-foreground">{l.cuenta} · {GRUPO_LABEL[l.grupo_analisis] ?? l.grupo_analisis}</div>
                        </div>
                        <div className="text-right">
                          <div className="num font-mono text-[13px]">{fmt.dec2(Math.abs(l.importe_mxn))}</div>
                          {l.moneda !== "MXN" && <div className="num font-mono text-[10.5px] text-muted-foreground">{fmt.dec2(Math.abs(l.importe_mo))} {l.moneda}</div>}
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
            <div className="mt-4 font-mono text-[10.5px] uppercase tracking-[0.12em] text-muted-foreground">Rezago {doc.rezago_dias} días</div>
          </Bloque>
        </div>

        {/* ── Columna de acción ──────────────────────────────────── */}
        <aside className="space-y-12 xl:sticky xl:top-24 xl:self-start">
          <InView>
            <div className="eyebrow mb-4">Reglas del socio</div>
            {violadas.length === 0 && explicadas.length === 0 && <div className="text-[13px] text-muted-foreground">No viola reglas activas.</div>}
            <div className="space-y-2.5">
              {violadas.map((r) => (
                <div key={r.regla_id} className="rounded-xl border border-signal/25 bg-signal/[0.05] p-4">
                  <div className="flex items-baseline gap-2.5"><span className="font-mono text-[11px] text-signal">{r.regla_id}</span><span className="text-[13.5px]">{r.nombre}</span></div>
                  <div className="mt-1.5 text-[12px] leading-snug text-muted-foreground">{r.riesgo}</div>
                </div>
              ))}
              {explicadas.map((r) => (
                <div key={r.regla_id} className="rounded-xl border border-white/[0.07] p-4">
                  <div className="flex items-baseline gap-2.5"><span className="font-mono text-[11px] text-muted-foreground">{r.regla_id}</span><span className="text-[13px] text-muted-foreground">{r.nombre}</span></div>
                  <div className="mt-1.5 text-[12px] text-muted-foreground/80">Explicada: {r.motivo}</div>
                </div>
              ))}
            </div>
          </InView>

          <InView>
            <div className="eyebrow mb-5 flex justify-between"><span>Evidencias del score</span><span>pts</span></div>
            <Explicacion items={doc.explicacion} />
          </InView>

          <InView>
            <div className="eyebrow mb-4">Tu veredicto</div>
            <FeedbackForm docId={doc.doc_id} reglas={violadas.map((r) => ({ regla_id: r.regla_id, nombre: r.nombre }))} />
            {d.feedback.length > 0 && (
              <ul className="mt-6 space-y-4 border-t border-white/[0.06] pt-5">
                {d.feedback.map((f) => (
                  <li key={f.id} className="text-[12.5px]">
                    <div className="flex items-center justify-between gap-2"><Veredicto v={f.veredicto} /><span className="font-mono text-[10px] text-muted-foreground">{fmt.fechaHora(f.creado_en)}</span></div>
                    <div className="mt-1.5 leading-relaxed text-foreground/85">{f.comentario}</div>
                    <div className="mt-1 text-[11px] text-muted-foreground">{f.auditor_nombre}{f.regla_id ? ` · ${f.regla_id}` : ""}</div>
                  </li>
                ))}
              </ul>
            )}
          </InView>

          <InView>
            <div className="eyebrow mb-4">Cédula de auditoría</div>
            <BotonCedula docId={doc.doc_id} existentes={d.cedulas.length} />
          </InView>
        </aside>
      </div>
    </>
  );
}
