"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion, useInView } from "framer-motion";
import { ArrowDownRight, ArrowUpRight, Check, Loader2, Plus, Trash2, X } from "lucide-react";
import { Num } from "@/components/app/motion";
import { Button, Input, Label, NativeSelect, Textarea } from "@/components/ui";
import { cn, fmt, GRUPO_LABEL } from "@/lib/utils";
import { guardarRegla, vistaPrevia } from "@/app/actions";

export interface Lado { grupo?: string[]; rubro?: string[]; cuenta?: string[]; dh?: "S" | "H" | null; excluir_si?: string[]; excluir_cuentas?: string[] }
export interface Excepcion { motivo: string; cuenta_presente?: string[]; tipo_doc?: string[]; tipo_usuario?: string[]; usuario?: string[]; combinacion?: string[] }
export interface Filtros { pais?: string[]; sociedad?: string[]; tipo_doc?: string[]; tipo_usuario?: string[]; usuario?: string[]; captura?: string | null; monto_min?: number | null; monto_max?: number | null; rezago_min?: number | null; rezago_max?: number | null }
export interface ReglaEdit { id?: string; nombre: string; riesgo: string; tipo: "no_deben_coexistir" | "deben_coexistir"; severidad: "alta" | "media" | "baja"; activa: boolean; definicion: { lado_a: Lado; lado_b: Lado; filtros: Filtros; excepciones: Excepcion[] } }
export interface Catalogos {
  grupos: string[]; rubros: string[]; paises: string[];
  cuentas: { cuenta: string; cuenta_desc: string; grupo_analisis: string }[];
  sociedades: { sociedad: string; pais: string }[];
  tipos_doc: { tipo_doc: string; tipo_doc_desc: string }[];
  usuarios: { usuario: string; area: string; tipo_usuario: string }[];
}
interface Preview { docs_excepcion: number; monto_excepcion: number; docs_explicados: number; monto_explicado: number; universo: number; por_pais: { pais: string; sociedad: string; docs: number; monto: number }[]; por_usuario: { usuario: string; docs: number }[]; ejemplos: string[] }

/* Selector de varios valores con chips */
function Chips({ label, valores, opciones, onChange, etiqueta, fondo = "white" }: {
  label: string; valores?: string[]; opciones: { v: string; t: string }[]; onChange: (v: string[]) => void; etiqueta?: (v: string) => string; fondo?: "white" | "gris";
}) {
  const sel = valores ?? [];
  return (
    <div>
      <Label>{label}</Label>
      <div className={cn("flex min-h-[46px] flex-wrap items-center gap-1.5 rounded-2xl p-1.5 transition",
        fondo === "white" ? "bg-white shadow-[inset_0_0_0_1px_rgba(0,0,0,0.08)] hover:shadow-[inset_0_0_0_1px_rgba(0,0,0,0.18)]" : "bg-gris-fondo hover:bg-[#efeff2]")}>
        <AnimatePresence initial={false}>
          {sel.map((v) => (
            <motion.span key={v} layout initial={{ opacity: 0, scale: 0.85 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.85 }}
                         transition={{ duration: 0.2 }}
                         className="inline-flex items-center gap-1 rounded-full bg-white py-1.5 pl-3 pr-1.5 text-[13px] font-medium text-tinta shadow-[0_1px_3px_rgba(0,0,0,0.1),0_0_0_0.5px_rgba(0,0,0,0.06)]">
              {etiqueta ? etiqueta(v) : v}
              <button type="button" className="grid h-5 w-5 place-items-center rounded-full text-gris-claro transition hover:bg-alerta/10 hover:text-alerta-texto"
                      onClick={() => onChange(sel.filter((x) => x !== v))} aria-label={`Quitar ${v}`}><X className="h-3 w-3" /></button>
            </motion.span>
          ))}
        </AnimatePresence>
        <select className="h-8 min-w-[110px] flex-1 cursor-pointer bg-transparent px-2 text-[13px] font-medium text-azul-texto outline-none" value=""
                onChange={(e) => e.target.value && onChange([...sel, e.target.value])}>
          <option value="">+ Agregar</option>
          {opciones.filter((o) => !sel.includes(o.v)).map((o) => <option key={o.v} value={o.v}>{o.t}</option>)}
        </select>
      </div>
    </div>
  );
}

const FLAGS = [
  { v: "es_iva_trasladado", t: "Excluir IVA trasladado" },
  { v: "es_iva_acreditable", t: "Excluir IVA acreditable" },
  { v: "es_impuesto", t: "Excluir impuestos (IVA/ISR)" },
  { v: "es_complementaria", t: "Excluir cuentas complementarias (dep. acumulada, estimaciones)" },
];

function EditorLado({ letra, titulo, lado, onChange, cat }: { letra: string; titulo: string; lado: Lado; onChange: (l: Lado) => void; cat: Catalogos }) {
  const ctaLabel = (c: string) => cat.cuentas.find((x) => x.cuenta === c)?.cuenta_desc ?? c;
  return (
    <div className="tile space-y-5 p-7">
      <div className="flex items-center gap-3">
        <span className="grid h-10 w-10 place-items-center rounded-full bg-tinta text-[17px] font-semibold text-white">{letra}</span>
        <div className="text-[21px] font-semibold tracking-[-0.02em] text-tinta">{titulo}</div>
      </div>
      <Chips label="Grupos de análisis" valores={lado.grupo} onChange={(v) => onChange({ ...lado, grupo: v })}
             opciones={cat.grupos.map((g) => ({ v: g, t: GRUPO_LABEL[g] ?? g }))} etiqueta={(g) => GRUPO_LABEL[g] ?? g} />
      <Chips label="Rubros" valores={lado.rubro} onChange={(v) => onChange({ ...lado, rubro: v })} opciones={cat.rubros.map((r) => ({ v: r, t: r }))} />
      <Chips label="Cuentas específicas" valores={lado.cuenta} onChange={(v) => onChange({ ...lado, cuenta: v })}
             opciones={cat.cuentas.map((c) => ({ v: c.cuenta, t: `${c.cuenta_desc} (${c.cuenta})` }))} etiqueta={ctaLabel} />
      <div>
        <Label>Dirección</Label>
        <div className="inline-flex rounded-full bg-black/[0.06] p-1">
          {([["", "Cargo o abono"], ["S", "Solo cargo"], ["H", "Solo abono"]] as const).map(([v, t]) => {
            const on = (lado.dh ?? "") === v;
            return (
              <button key={v} type="button" onClick={() => onChange({ ...lado, dh: (v || null) as Lado["dh"] })}
                      className={cn("rounded-full px-4 py-1.5 text-[13px] font-medium transition-all", on ? "bg-white text-tinta shadow-sm" : "text-gris hover:text-tinta")}>
                {t}
              </button>
            );
          })}
        </div>
      </div>
      <Chips label="Exclusiones" valores={lado.excluir_si} onChange={(v) => onChange({ ...lado, excluir_si: v })} opciones={FLAGS}
             etiqueta={(f) => FLAGS.find((x) => x.v === f)?.t.replace("Excluir ", "Sin ") ?? f} />
    </div>
  );
}

function Seccion({ titulo, sub, accion, children }: { titulo: string; sub?: string; accion?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="panel p-8">
      <div className="mb-6 flex items-start justify-between gap-4">
        <div>
          <h3 className="text-[24px] font-semibold tracking-[-0.02em] text-tinta">{titulo}</h3>
          {sub && <p className="mt-1 text-[15px] text-gris">{sub}</p>}
        </div>
        {accion}
      </div>
      {children}
    </section>
  );
}

export function ConstructorReglas({ inicial, cat }: { inicial: ReglaEdit; cat: Catalogos }) {
  const router = useRouter();
  const [r, setR] = useState<ReglaEdit>(inicial);
  const [pv, setPv] = useState<Preview | null>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const panelVisible = useInView(panelRef, { margin: "-120px 0px 0px 0px" });
  const [pvErr, setPvErr] = useState<string | null>(null);
  const [cargando, setCargando] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);
  const [saving, start] = useTransition();
  const seq = useRef(0);
  // Primer resultado de la vista previa tras abrir la regla: sirve de referencia visual ("al abrir")
  const [base, setBase] = useState<number | null>(null);
  useEffect(() => { setR(inicial); setMsg(null); setBase(null); }, [inicial]);

  const def = useMemo(() => ({ tipo: r.tipo, ...r.definicion }), [r.tipo, r.definicion]);
  const ladoVacio = (l: Lado) => !(l.grupo?.length || l.rubro?.length || l.cuenta?.length);
  const incompleta = ladoVacio(r.definicion.lado_a) || ladoVacio(r.definicion.lado_b);

  // Vista previa en vivo (debounce 500 ms) — corre el motor de reglas en Postgres sin guardar nada
  useEffect(() => {
    if (incompleta) { setPv(null); return; }
    const id = ++seq.current;
    setCargando(true);
    const t = setTimeout(async () => {
      const res = await vistaPrevia(def);
      if (id !== seq.current) return;
      setCargando(false);
      if (res.ok) { setPv(res.data as unknown as Preview); setPvErr(null); } else setPvErr(res.error);
    }, 500);
    return () => clearTimeout(t);
  }, [def, incompleta]);

  useEffect(() => { if (pv && base == null) setBase(pv.docs_excepcion); }, [pv, base]);

  const setDef = (patch: Partial<ReglaEdit["definicion"]>) => setR({ ...r, definicion: { ...r.definicion, ...patch } });
  const f = r.definicion.filtros;
  const num = (v: string) => (v === "" ? null : Number(v));

  const guardar = () => start(async () => {
    const res = await guardarRegla(r);
    if (res.ok) {
      const id = res.data.regla.id;
      setMsg({ ok: true, t: `Regla ${id} guardada y re-evaluada en la base de datos.` });
      router.replace(`/reglas?editar=${id}`);
      router.refresh();
    } else setMsg({ ok: false, t: res.error });
  });

  const delta = pv && base != null ? pv.docs_excepcion - base : 0;
  const pctUniverso = pv ? (100 * pv.docs_excepcion) / pv.universo : 0;

  return (
    <div className="space-y-6">
      {/* Vista previa en vivo: el momento estrella. Ya no es pegajosa (tapaba el formulario);
          cuando sale de pantalla aparece una pastilla flotante pequeña con la cifra. */}
      <div ref={panelRef}>
        <div className="overflow-hidden rounded-4xl bg-white/90 p-8 shadow-flota ring-1 ring-black/[0.04] backdrop-blur-xl md:p-10">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-2.5 text-[15px] font-semibold text-tinta">
              <span className="relative flex h-2.5 w-2.5">
                <span className="absolute inset-0 animate-pulse-ring rounded-full bg-verde" />
                <span className="relative h-2.5 w-2.5 rounded-full bg-verde" />
              </span>
              Vista previa en vivo
              <span className="font-normal text-gris">· sin guardar</span>
            </div>
            {cargando && <span className="flex items-center gap-1.5 text-[13px] text-gris"><Loader2 className="h-4 w-4 animate-spin text-azul" />Calculando</span>}
          </div>

          {incompleta && (
            <div className="mt-8 flex items-center gap-5">
              <div className="num text-[72px] font-semibold leading-none tracking-[-0.05em] text-gris-linea">—</div>
              <p className="text-[17px] text-gris">Elige algo en el lado A y en el lado B.</p>
            </div>
          )}
          {pvErr && <div className="mt-6 rounded-2xl bg-alerta/[0.07] px-4 py-3 text-[14px] text-alerta-texto">{pvErr}</div>}

          {pv && !incompleta && (
            <div className={cn("mt-6 transition-opacity duration-300", cargando && "opacity-40")}>
              <div className="flex flex-wrap items-end gap-x-10 gap-y-6">
                <div>
                  <div className="num text-[72px] font-semibold leading-[0.95] tracking-[-0.055em] text-tinta md:text-[96px]">
                    <Num value={pv.docs_excepcion} />
                  </div>
                  <div className="mt-3 flex flex-wrap items-center gap-2 text-[15px] text-gris">
                    documentos en excepción
                    <AnimatePresence>
                      {delta !== 0 && base != null && (
                        <motion.span initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
                                     className={cn("inline-flex items-center gap-0.5 rounded-full px-2.5 py-0.5 text-[14px] font-semibold",
                                       delta > 0 ? "bg-alerta/10 text-alerta-texto" : "bg-verde/15 text-verde-texto")}>
                          {delta > 0 ? <ArrowUpRight className="h-3.5 w-3.5" /> : <ArrowDownRight className="h-3.5 w-3.5" />}
                          {delta > 0 ? "+" : "−"}{fmt.int(Math.abs(delta))} vs. {fmt.int(base)} al abrir
                        </motion.span>
                      )}
                    </AnimatePresence>
                  </div>
                </div>
                <div className="grid min-w-[420px] flex-1 grid-cols-3 divide-x divide-black/[0.08] whitespace-nowrap pb-2">
                  <div className="pr-5">
                    <div className="eyebrow">Monto</div>
                    <div className="num mt-1.5 text-[28px] font-semibold leading-none tracking-[-0.03em] text-tinta"><Num value={pv.monto_excepcion} format="mxn" /></div>
                  </div>
                  <div className="px-5">
                    <div className="eyebrow">Explicados</div>
                    <div className="num mt-1.5 text-[28px] font-semibold leading-none tracking-[-0.03em] text-gris"><Num value={pv.docs_explicados} /></div>
                  </div>
                  <div className="pl-5">
                    <div className="eyebrow">Del universo</div>
                    <div className="num mt-1.5 text-[28px] font-semibold leading-none tracking-[-0.03em] text-tinta">{fmt.pct(pctUniverso, pctUniverso < 1 ? 2 : 1)}</div>
                  </div>
                </div>
              </div>

              <div className="mt-6 h-2 overflow-hidden rounded-full bg-black/[0.05]">
                <motion.div className="h-full rounded-full bg-gradient-to-r from-[#ff9f0a] to-[#ff3b30]"
                            initial={{ width: 0 }} animate={{ width: `${Math.max(0.6, Math.min(100, pctUniverso))}%` }}
                            transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }} />
              </div>

              {(pv.por_usuario.length > 0 || pv.ejemplos.length > 0) && (
                <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap gap-1.5">
                    {pv.por_usuario.slice(0, 5).map((u) => (
                      <span key={u.usuario} className="inline-flex items-center gap-1.5 rounded-full bg-gris-fondo px-3 py-1 text-[13px] text-tinta">
                        {u.usuario}<span className="num font-semibold">{fmt.int(u.docs)}</span>
                      </span>
                    ))}
                  </div>
                  {pv.ejemplos.length > 0 && (
                    <Link href={`/documento/${encodeURIComponent(pv.ejemplos[0])}`} className="text-[14px] text-azul-texto hover:underline">
                      Ver ejemplo <span className="font-mono text-[13px]">{pv.ejemplos[0]}</span> ›
                    </Link>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Datos generales */}
      <Seccion titulo={r.id ? `Editando ${r.id}` : "Nueva regla"}>
        <div className="grid gap-4 md:grid-cols-[1fr_230px_150px]">
          <div><Label>Nombre</Label><Input className="h-11 text-[15px]" value={r.nombre} onChange={(e) => setR({ ...r, nombre: e.target.value })} placeholder="Inventarios vs Provisiones" /></div>
          <div>
            <Label>Tipo</Label>
            <NativeSelect className="h-11 w-full text-[15px]" value={r.tipo} onChange={(e) => setR({ ...r, tipo: e.target.value as ReglaEdit["tipo"] })}>
              <option value="no_deben_coexistir">A y B NO deben coexistir</option>
              <option value="deben_coexistir">Si hay A, DEBE haber B</option>
            </NativeSelect>
          </div>
          <div>
            <Label>Severidad</Label>
            <NativeSelect className="h-11 w-full text-[15px]" value={r.severidad} onChange={(e) => setR({ ...r, severidad: e.target.value as ReglaEdit["severidad"] })}>
              <option value="alta">Alta</option><option value="media">Media</option><option value="baja">Baja</option>
            </NativeSelect>
          </div>
        </div>
        <div className="mt-4"><Label>Riesgo que cubre</Label><Textarea value={r.riesgo} onChange={(e) => setR({ ...r, riesgo: e.target.value })} className="min-h-[64px] text-[15px]" /></div>
      </Seccion>

      {/* Lados */}
      <div className="grid gap-5 lg:grid-cols-2">
        <EditorLado letra="A" titulo="Lado A" lado={r.definicion.lado_a} onChange={(l) => setDef({ lado_a: l })} cat={cat} />
        <EditorLado letra="B" titulo={r.tipo === "deben_coexistir" ? "Lado B, debe estar" : "Lado B"} lado={r.definicion.lado_b} onChange={(l) => setDef({ lado_b: l })} cat={cat} />
      </div>

      {/* Filtros */}
      <Seccion titulo="A qué documentos aplica">
        <div className="grid gap-5 md:grid-cols-3">
          <Chips fondo="gris" label="Países" valores={f.pais} onChange={(v) => setDef({ filtros: { ...f, pais: v } })} opciones={cat.paises.map((p) => ({ v: p, t: p }))} />
          <Chips fondo="gris" label="Sociedades" valores={f.sociedad} onChange={(v) => setDef({ filtros: { ...f, sociedad: v } })} opciones={cat.sociedades.map((s) => ({ v: s.sociedad, t: `${s.sociedad} · ${s.pais}` }))} />
          <Chips fondo="gris" label="Tipos de documento" valores={f.tipo_doc} onChange={(v) => setDef({ filtros: { ...f, tipo_doc: v } })} opciones={cat.tipos_doc.map((t) => ({ v: t.tipo_doc, t: `${t.tipo_doc} · ${t.tipo_doc_desc}` }))} />
          <Chips fondo="gris" label="Tipo de usuario" valores={f.tipo_usuario} onChange={(v) => setDef({ filtros: { ...f, tipo_usuario: v } })} opciones={["Persona", "Sistema", "Genérico"].map((t) => ({ v: t, t }))} />
          <Chips fondo="gris" label="Usuarios" valores={f.usuario} onChange={(v) => setDef({ filtros: { ...f, usuario: v } })} opciones={cat.usuarios.map((u) => ({ v: u.usuario, t: `${u.usuario} · ${u.area}` }))} />
          <div>
            <Label>Captura</Label>
            <NativeSelect className="h-[46px] w-full" value={f.captura ?? ""} onChange={(e) => setDef({ filtros: { ...f, captura: e.target.value || null } })}>
              <option value="">Manual o automática</option><option value="manual">Solo manual</option><option value="automatica">Solo automática</option>
            </NativeSelect>
          </div>
          <div><Label>Monto mínimo (MXN)</Label><Input className="h-[46px]" type="number" value={f.monto_min ?? ""} onChange={(e) => setDef({ filtros: { ...f, monto_min: num(e.target.value) } })} /></div>
          <div><Label>Monto máximo (MXN)</Label><Input className="h-[46px]" type="number" value={f.monto_max ?? ""} onChange={(e) => setDef({ filtros: { ...f, monto_max: num(e.target.value) } })} /></div>
          <div className="grid grid-cols-2 gap-3">
            <div><Label>Rezago mín. (días)</Label><Input className="h-[46px]" type="number" value={f.rezago_min ?? ""} onChange={(e) => setDef({ filtros: { ...f, rezago_min: num(e.target.value) } })} /></div>
            <div><Label>Rezago máx.</Label><Input className="h-[46px]" type="number" value={f.rezago_max ?? ""} onChange={(e) => setDef({ filtros: { ...f, rezago_max: num(e.target.value) } })} /></div>
          </div>
        </div>
      </Seccion>

      {/* Excepciones */}
      <Seccion titulo="Excepciones" sub="Si cumple todo, queda como explicado."
               accion={<Button variant="secondary" onClick={() => setDef({ excepciones: [...r.definicion.excepciones, { motivo: "" }] })}><Plus />Excepción</Button>}>
        <div className="space-y-4">
          <AnimatePresence initial={false}>
            {r.definicion.excepciones.map((x, i) => {
              const upd = (patch: Partial<Excepcion>) => setDef({ excepciones: r.definicion.excepciones.map((e, j) => (j === i ? { ...e, ...patch } : e)) });
              return (
                <motion.div key={i} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, height: 0 }}
                            className="tile grid gap-4 p-5 md:grid-cols-[1.3fr_1fr_1fr_0.8fr_auto]">
                  <div><Label>Motivo</Label><Input className="h-[46px]" value={x.motivo} onChange={(e) => upd({ motivo: e.target.value })} placeholder="Ej. Comisiones por interfaz bancaria" /></div>
                  <Chips label="Si contiene la cuenta" valores={x.cuenta_presente} onChange={(v) => upd({ cuenta_presente: v })} opciones={cat.cuentas.map((c) => ({ v: c.cuenta, t: c.cuenta_desc }))}
                         etiqueta={(c) => cat.cuentas.find((y) => y.cuenta === c)?.cuenta_desc ?? c} />
                  <Chips label="Tipo de documento" valores={x.tipo_doc} onChange={(v) => upd({ tipo_doc: v })} opciones={cat.tipos_doc.map((t) => ({ v: t.tipo_doc, t: t.tipo_doc }))} />
                  <Chips label="Tipo de usuario" valores={x.tipo_usuario} onChange={(v) => upd({ tipo_usuario: v })} opciones={["Persona", "Sistema", "Genérico"].map((t) => ({ v: t, t }))} />
                  <button type="button" aria-label="Eliminar excepción"
                          className="grid h-[46px] w-[46px] place-items-center self-end rounded-full text-gris transition hover:bg-alerta/10 hover:text-alerta-texto"
                          onClick={() => setDef({ excepciones: r.definicion.excepciones.filter((_, j) => j !== i) })}><Trash2 className="h-4 w-4" /></button>
                </motion.div>
              );
            })}
          </AnimatePresence>
          {r.definicion.excepciones.length === 0 && <div className="tile px-6 py-8 text-center text-[15px] text-gris">Sin excepciones.</div>}
        </div>
      </Seccion>

      {/* Guardar */}
      <div className="flex flex-wrap items-center gap-5 pt-2">
        <Button size="lg" className="h-14 px-9 text-[17px]" onClick={guardar} disabled={saving || incompleta || !r.nombre.trim()}>
          {saving && <Loader2 className="animate-spin" />}Guardar y recalcular
        </Button>
        <label className="flex cursor-pointer select-none items-center gap-3 text-[15px] text-tinta">
          <span className={cn("relative h-[31px] w-[51px] rounded-full transition-colors duration-300", r.activa ? "bg-verde" : "bg-[#e9e9eb]")}>
            <input type="checkbox" className="peer sr-only" checked={r.activa} onChange={(e) => setR({ ...r, activa: e.target.checked })} />
            <span className={cn("absolute top-[2px] h-[27px] w-[27px] rounded-full bg-white shadow-[0_3px_8px_rgba(0,0,0,0.15),0_1px_1px_rgba(0,0,0,0.16)] transition-all duration-300",
              r.activa ? "left-[22px]" : "left-[2px]")} />
          </span>
          Activa
        </label>
        {msg && (
          <span className={cn("inline-flex items-center gap-1.5 text-[15px]", msg.ok ? "text-verde-texto" : "text-alerta-texto")}>
            {msg.ok && <Check className="h-4 w-4" />}{msg.t}
          </span>
        )}
      </div>
      <AnimatePresence>
        {!panelVisible && pv && !incompleta && (
          <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 16 }}
                      className="glass fixed bottom-6 left-1/2 z-30 flex -translate-x-1/2 items-center gap-3 rounded-full px-5 py-2.5 shadow-flota ring-1 ring-black/[0.06]">
            {cargando ? <Loader2 className="h-4 w-4 animate-spin text-gris" /> : <span className="h-2 w-2 rounded-full bg-verde" />}
            <span className="num text-[17px] font-semibold text-tinta"><Num value={pv.docs_excepcion} /></span>
            <span className="text-[14px] text-gris">documentos en excepción · {fmt.mxn(pv.monto_excepcion)}</span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
