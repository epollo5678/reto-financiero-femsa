import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, AlertTriangle } from "lucide-react";
import { rpc } from "@/lib/db";
import { qsDe, type SP } from "@/lib/filtros";
import { fmt, GRUPO_LABEL } from "@/lib/utils";
import { Badge, Card, CardContent, CardDescription, CardHeader, CardTitle, Table, TBody, TD, TH, THead, TR } from "@/components/ui";
import { Explicacion, Prioridad, Veredicto, type Evidencia } from "@/components/app/common";
import { FeedbackForm } from "@/components/app/feedback-form";
import { Subgrafo } from "@/components/app/subgrafo";
import { BotonCedula } from "@/components/app/cedula";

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
    t: <><b>{doc.usuario}</b> ha registrado esta combinación <b>{fmt.int(e.docs_usuario_misma_combinacion)}</b> vez(ces) en sus {fmt.int(e.docs_usuario)} documentos.</>,
    alerta: e.docs_usuario_misma_combinacion <= 3,
  });
  d.cuentas_usuario.filter((c) => c.docs_usuario <= 3).forEach((c) =>
    frases.push({ t: <>{doc.usuario} usó <b>{c.cuenta_desc}</b> solo en {fmt.int(c.docs_usuario)} de sus documentos (la cuenta aparece en {fmt.int(c.docs_universo)} del universo).</>, alerta: true }));
  if (rara) frases.push({
    t: <>Las cuentas más raras del asiento aparecen juntas en <b>{fmt.int(rara.docs)}</b> documentos de todo el universo.</>, alerta: rara.rara,
  });
  if (veces && (veces >= 3 || veces <= 0.2)) frases.push({ t: <>El monto es <b>{fmt.dec1(veces)}×</b> la mediana de su combinación ({fmt.mxn(e.monto_mediano_combinacion)}).</>, alerta: veces >= 3 });
  if (doc.usuario_baja_a_fecha) frases.push({ t: <>El usuario estaba <b>dado de baja</b> desde el {fmt.fecha(d.atributos?.fecha_baja_usuario)} y creó el documento el {fmt.fecha(doc.fecha_creacion)}.</>, alerta: true });
  if (doc.usuario_generico) frases.push({ t: <>Registrado con un <b>usuario genérico</b>: no identifica a una persona.</>, alerta: true });
  if (doc.fin_semana && doc.captura_manual) frases.push({ t: <>Captura <b>manual en fin de semana</b>.</>, alerta: true });
  if (doc.rezago_dias > 5) frases.push({ t: <>Se creó <b>{doc.rezago_dias} días</b> después de su fecha contable.</>, alerta: doc.rezago_dias > 30 });
  if (doc.creado_post_corte) frases.push({ t: <>Se creó <b>después del corte</b> del periodo (30-sep-2026).</>, alerta: true });
  if (doc.importe_redondo) frases.push({ t: <>El monto es <b>redondo</b> ({fmt.mxnFull(doc.monto_mxn)}).</>, alerta: true });
  if (d.atributos?.justo_bajo_umbral) frases.push({ t: <>El monto está <b>justo debajo de un umbral</b> de autorización (posible fraccionamiento).</> });

  const violadas = d.reglas.filter((r) => r.estado === "excepcion" && r.activa);
  const explicadas = d.reglas.filter((r) => r.estado === "explicado");

  return (
    <>
      <Link href={`/excepciones${qs}`} className="mb-3 inline-flex items-center gap-1 text-[13px] text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-3.5 w-3.5" />Bandeja de excepciones
      </Link>
      <div className="mb-5 flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="font-mono text-xl font-semibold tracking-tight">{doc.doc_id}</h1>
            <Prioridad p={doc.prioridad} />
            <Veredicto v={d.feedback[0]?.veredicto} />
          </div>
          <p className="mt-1 text-[13px] text-muted-foreground">
            {doc.sociedad} · {doc.sociedad_nombre} · <b className="text-foreground">{doc.pais}</b> · {doc.tipo_doc} {doc.tipo_doc_desc} · transacción {doc.transaccion} ·
            {doc.captura_manual ? " captura manual" : " automática"}
          </p>
        </div>
        <div className="flex gap-6 text-right">
          <div><div className="text-[12px] text-muted-foreground">Monto</div><div className="num text-xl font-semibold">{fmt.mxnFull(doc.monto_mxn)}</div><div className="text-[11px] text-muted-foreground">{doc.moneda}</div></div>
          <div><div className="text-[12px] text-muted-foreground">Score</div><div className="num text-xl font-semibold">{fmt.dec1(doc.score)}</div><div className="text-[11px] text-muted-foreground">percentil {fmt.dec2(doc.percentil)}</div></div>
          <div><div className="text-[12px] text-muted-foreground">Usuario</div><div className="text-xl font-semibold">{doc.usuario}</div><div className="text-[11px] text-muted-foreground">{doc.area} · {doc.tipo_usuario}</div></div>
        </div>
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <div className="space-y-4 xl:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle>Por qué es atípico</CardTitle>
              <CardDescription>Explicación en lenguaje claro, con los números del grafo y de las reglas.</CardDescription>
            </CardHeader>
            <CardContent>
              <ul className="space-y-2 text-[13.5px] leading-relaxed">
                {frases.map((f, i) => (
                  <li key={i} className="flex gap-2">
                    {f.alerta ? <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#d03b3b]" /> : <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-muted-foreground" />}
                    <span>{f.t}</span>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Subgrafo del documento</CardTitle>
              <CardDescription>Cuentas del asiento (C = cargo, A = abono; color = ciclo contable), usuario y sociedad. Línea roja punteada = relación rara.</CardDescription>
            </CardHeader>
            <CardContent>
              <Subgrafo docId={doc.doc_id} usuario={doc.usuario} sociedad={doc.sociedad} pais={doc.pais} lineas={d.lineas} aristas={d.aristas} />
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>Partidas</CardTitle></CardHeader>
            <CardContent className="px-0">
              <Table>
                <THead><TR><TH>#</TH><TH>Cuenta</TH><TH>Grupo</TH><TH>D/H</TH><TH className="text-right">Importe {doc.moneda}</TH><TH className="text-right">Importe MXN</TH></TR></THead>
                <TBody>
                  {d.lineas.map((l) => (
                    <TR key={l.num_linea}>
                      <TD>{l.num_linea}</TD>
                      <TD><div className="font-medium">{l.cuenta_desc}</div><div className="font-mono text-[11px] text-muted-foreground">{l.cuenta}</div></TD>
                      <TD>{GRUPO_LABEL[l.grupo_analisis] ?? l.grupo_analisis}</TD>
                      <TD>{l.dh === "S" ? <Badge variant="secondary">Cargo</Badge> : <Badge variant="outline">Abono</Badge>}</TD>
                      <TD className="num text-right">{fmt.dec2(l.importe_mo)}</TD>
                      <TD className="num text-right">{fmt.dec2(l.importe_mxn)}</TD>
                    </TR>
                  ))}
                </TBody>
              </Table>
              <div className="px-5 pt-3 text-[12px] text-muted-foreground">
                Fecha contable {fmt.fecha(doc.fecha_contable)} · creado {fmt.fecha(doc.fecha_creacion)} ({doc.rezago_dias} días de rezago)
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Reglas del socio</CardTitle>
              <CardDescription>{violadas.length ? "Reglas activas que viola este documento." : "No viola ninguna regla activa."}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {violadas.map((r) => (
                <div key={r.regla_id} className="rounded-md border border-[#d03b3b]/25 bg-[#d03b3b]/[0.04] p-3">
                  <div className="flex items-center gap-2"><Badge variant="critico" className="font-mono">{r.regla_id}</Badge><span className="text-[13px] font-medium">{r.nombre}</span></div>
                  <div className="mt-1.5 text-[12px] text-muted-foreground">Riesgo: {r.riesgo}</div>
                </div>
              ))}
              {explicadas.map((r) => (
                <div key={r.regla_id} className="rounded-md border p-3">
                  <div className="flex items-center gap-2"><Badge variant="secondary" className="font-mono">{r.regla_id}</Badge><span className="text-[13px]">{r.nombre}</span></div>
                  <div className="mt-1.5 text-[12px] text-muted-foreground">Explicada por excepción: {r.motivo}</div>
                </div>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Score LedgerGraph</CardTitle>
              <CardDescription>Evidencias que más aportan (puntos = peso × bits de sorpresa). Segunda opinión del autoencoder: percentil {fmt.dec1(doc.segunda_opinion)}.</CardDescription>
            </CardHeader>
            <CardContent><Explicacion items={doc.explicacion} /></CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Veredicto del auditor</CardTitle>
              <CardDescription>Queda registrado quién, cuándo y por qué. Alimenta las excepciones de las reglas.</CardDescription>
            </CardHeader>
            <CardContent>
              <FeedbackForm docId={doc.doc_id} reglas={violadas.map((r) => ({ regla_id: r.regla_id, nombre: r.nombre }))} />
              {d.feedback.length > 0 && (
                <ul className="mt-4 space-y-2 border-t pt-3">
                  {d.feedback.map((f) => (
                    <li key={f.id} className="text-[12px]">
                      <div className="flex items-center gap-2"><Veredicto v={f.veredicto} /><span className="text-muted-foreground">{f.auditor_nombre} · {fmt.fechaHora(f.creado_en)}{f.regla_id ? ` · ${f.regla_id}` : ""}</span></div>
                      <div className="mt-1">{f.comentario}</div>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Cédula de auditoría</CardTitle>
              <CardDescription>El copiloto redacta la cédula usando solo los datos de este documento.</CardDescription>
            </CardHeader>
            <CardContent><BotonCedula docId={doc.doc_id} existentes={d.cedulas.length} /></CardContent>
          </Card>
        </div>
      </div>
    </>
  );
}
