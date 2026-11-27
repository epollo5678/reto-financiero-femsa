"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2, Plus, Save, Trash2, X } from "lucide-react";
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
function Chips({ label, valores, opciones, onChange, etiqueta }: {
  label: string; valores?: string[]; opciones: { v: string; t: string }[]; onChange: (v: string[]) => void; etiqueta?: (v: string) => string;
}) {
  const sel = valores ?? [];
  return (
    <div className="space-y-1">
      <Label>{label}</Label>
      <div className="flex min-h-10 flex-wrap items-center gap-1.5 rounded-xl border border-white/[0.08] bg-white/[0.02] p-1.5 transition hover:border-white/15">
        {sel.map((v) => (
          <span key={v} className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.07] py-1 pl-2.5 pr-1.5 text-[12px] text-foreground">
            {etiqueta ? etiqueta(v) : v}
            <button type="button" className="rounded-full p-0.5 text-muted-foreground transition hover:bg-signal/20 hover:text-signal-soft" onClick={() => onChange(sel.filter((x) => x !== v))} aria-label={`Quitar ${v}`}><X className="h-3 w-3" /></button>
          </span>
        ))}
        <select className="h-7 min-w-[110px] flex-1 cursor-pointer bg-transparent px-1 text-[12px] text-muted-foreground outline-none" value=""
                onChange={(e) => e.target.value && onChange([...sel, e.target.value])}>
          <option value="">+ agregar</option>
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

function EditorLado({ titulo, lado, onChange, cat }: { titulo: string; lado: Lado; onChange: (l: Lado) => void; cat: Catalogos }) {
  const ctaLabel = (c: string) => cat.cuentas.find((x) => x.cuenta === c)?.cuenta_desc ?? c;
  return (
    <div className="space-y-4 rounded-2xl border border-white/[0.07] bg-white/[0.015] p-5">
      <div className="display text-[24px] leading-none">{titulo}</div>
      <Chips label="Grupos de análisis" valores={lado.grupo} onChange={(v) => onChange({ ...lado, grupo: v })}
             opciones={cat.grupos.map((g) => ({ v: g, t: GRUPO_LABEL[g] ?? g }))} etiqueta={(g) => GRUPO_LABEL[g] ?? g} />
      <Chips label="Rubros" valores={lado.rubro} onChange={(v) => onChange({ ...lado, rubro: v })} opciones={cat.rubros.map((r) => ({ v: r, t: r }))} />
      <Chips label="Cuentas específicas" valores={lado.cuenta} onChange={(v) => onChange({ ...lado, cuenta: v })}
             opciones={cat.cuentas.map((c) => ({ v: c.cuenta, t: `${c.cuenta_desc} (${c.cuenta})` }))} etiqueta={ctaLabel} />
      <div className="grid grid-cols-2 gap-2">
        <div className="space-y-1">
          <Label>Dirección</Label>
          <NativeSelect className="w-full" value={lado.dh ?? ""} onChange={(e) => onChange({ ...lado, dh: (e.target.value || null) as Lado["dh"] })}>
            <option value="">Cargo o abono</option><option value="S">Solo cargo (S)</option><option value="H">Solo abono (H)</option>
          </NativeSelect>
        </div>
        <Chips label="Exclusiones" valores={lado.excluir_si} onChange={(v) => onChange({ ...lado, excluir_si: v })} opciones={FLAGS}
               etiqueta={(f) => FLAGS.find((x) => x.v === f)?.t.replace("Excluir ", "sin ") ?? f} />
      </div>
    </div>
  );
}

export function ConstructorReglas({ inicial, cat }: { inicial: ReglaEdit; cat: Catalogos }) {
  const router = useRouter();
  const [r, setR] = useState<ReglaEdit>(inicial);
  const [pv, setPv] = useState<Preview | null>(null);
  const [pvErr, setPvErr] = useState<string | null>(null);
  const [cargando, setCargando] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);
  const [saving, start] = useTransition();
  const seq = useRef(0);
  useEffect(() => { setR(inicial); setMsg(null); }, [inicial]);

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

  return (
    <div className="space-y-3">
      <div className="glass sticky top-[76px] z-10 overflow-hidden rounded-2xl border border-white/[0.09] p-6 shadow-[0_30px_80px_-40px_rgba(0,0,0,0.9)]">
        <div className="pointer-events-none absolute -right-20 -top-20 h-60 w-60 rounded-full bg-signal/10 blur-3xl" />
        <div className="eyebrow flex items-center gap-2">
          <span className="relative flex h-2 w-2"><span className="absolute inset-0 animate-pulse-ring rounded-full bg-signal" /><span className="relative h-2 w-2 rounded-full bg-signal" /></span>
          Vista previa en vivo · sin guardar
          {cargando && <Loader2 className="h-3.5 w-3.5 animate-spin text-signal" />}
        </div>
        {incompleta && <div className="mt-4 text-[14px] text-muted-foreground">Elige algo en el lado A y en el lado B.</div>}
        {pvErr && <div className="mt-4 text-[13px] text-signal">{pvErr}</div>}
        {pv && !incompleta && (
          <div className={cn("mt-4 flex flex-wrap items-end gap-x-12 gap-y-4 transition-opacity", cargando && "opacity-50")}>
            <div>
              <div className="display num text-[64px] leading-none text-signal-gradient"><Num value={pv.docs_excepcion} /></div>
              <div className="eyebrow mt-2 text-[9.5px]">documentos en excepción</div>
            </div>
            <div>
              <div className="display num text-[40px] leading-none text-gradient"><Num value={pv.monto_excepcion} format="mxn" /></div>
              <div className="eyebrow mt-2 text-[9.5px]">monto</div>
            </div>
            <div>
              <div className="display num text-[40px] leading-none text-muted-foreground"><Num value={pv.docs_explicados} /></div>
              <div className="eyebrow mt-2 text-[9.5px]">explicados</div>
            </div>
            <div className="min-w-[200px] flex-1 space-y-2 pb-1">
              <div className="font-mono text-[11px] text-muted-foreground">{fmt.pct((100 * pv.docs_excepcion) / pv.universo, 3)} del universo</div>
              {pv.por_usuario.length > 0 && <div className="flex flex-wrap gap-1.5">{pv.por_usuario.slice(0, 5).map((u) => <span key={u.usuario} className="rounded-full border border-white/10 px-2 py-0.5 font-mono text-[10.5px] text-muted-foreground">{u.usuario} <span className="text-foreground/80">{u.docs}</span></span>)}</div>}
              {pv.ejemplos.length > 0 && <Link href={`/documento/${encodeURIComponent(pv.ejemplos[0])}`} className="inline-block font-mono text-[11px] text-signal-soft underline-offset-4 hover:underline">ej. {pv.ejemplos[0]} →</Link>}
            </div>
          </div>
        )}
      </div>
      <div className="space-y-6 pt-4">
        <div className="eyebrow">{r.id ? `Editando ${r.id}` : "Nueva regla"}</div>
          <div className="grid gap-3 md:grid-cols-[1fr_200px_140px]">
            <div className="space-y-1"><Label>Nombre</Label><Input value={r.nombre} onChange={(e) => setR({ ...r, nombre: e.target.value })} placeholder="Inventarios vs Provisiones" /></div>
            <div className="space-y-1">
              <Label>Tipo</Label>
              <NativeSelect className="w-full" value={r.tipo} onChange={(e) => setR({ ...r, tipo: e.target.value as ReglaEdit["tipo"] })}>
                <option value="no_deben_coexistir">A y B NO deben coexistir</option>
                <option value="deben_coexistir">Si hay A, DEBE haber B</option>
              </NativeSelect>
            </div>
            <div className="space-y-1">
              <Label>Severidad</Label>
              <NativeSelect className="w-full" value={r.severidad} onChange={(e) => setR({ ...r, severidad: e.target.value as ReglaEdit["severidad"] })}>
                <option value="alta">Alta</option><option value="media">Media</option><option value="baja">Baja</option>
              </NativeSelect>
            </div>
          </div>
          <div className="space-y-1"><Label>Riesgo que cubre</Label><Textarea value={r.riesgo} onChange={(e) => setR({ ...r, riesgo: e.target.value })} className="min-h-[52px]" /></div>

          <div className="grid gap-3 lg:grid-cols-2">
            <EditorLado titulo="Lado A" lado={r.definicion.lado_a} onChange={(l) => setDef({ lado_a: l })} cat={cat} />
            <EditorLado titulo={r.tipo === "deben_coexistir" ? "Lado B (debe estar presente)" : "Lado B"} lado={r.definicion.lado_b} onChange={(l) => setDef({ lado_b: l })} cat={cat} />
          </div>

          <div className="rounded-2xl border border-white/[0.07] p-5">
            <div className="display mb-4 text-[24px] leading-none">A qué documentos aplica</div>
            <div className="grid gap-3 md:grid-cols-3">
              <Chips label="Países" valores={f.pais} onChange={(v) => setDef({ filtros: { ...f, pais: v } })} opciones={cat.paises.map((p) => ({ v: p, t: p }))} />
              <Chips label="Sociedades" valores={f.sociedad} onChange={(v) => setDef({ filtros: { ...f, sociedad: v } })} opciones={cat.sociedades.map((s) => ({ v: s.sociedad, t: `${s.sociedad} · ${s.pais}` }))} />
              <Chips label="Tipos de documento" valores={f.tipo_doc} onChange={(v) => setDef({ filtros: { ...f, tipo_doc: v } })} opciones={cat.tipos_doc.map((t) => ({ v: t.tipo_doc, t: `${t.tipo_doc} · ${t.tipo_doc_desc}` }))} />
              <Chips label="Tipo de usuario" valores={f.tipo_usuario} onChange={(v) => setDef({ filtros: { ...f, tipo_usuario: v } })} opciones={["Persona", "Sistema", "Genérico"].map((t) => ({ v: t, t }))} />
              <Chips label="Usuarios" valores={f.usuario} onChange={(v) => setDef({ filtros: { ...f, usuario: v } })} opciones={cat.usuarios.map((u) => ({ v: u.usuario, t: `${u.usuario} · ${u.area}` }))} />
              <div className="space-y-1">
                <Label>Captura</Label>
                <NativeSelect className="w-full" value={f.captura ?? ""} onChange={(e) => setDef({ filtros: { ...f, captura: e.target.value || null } })}>
                  <option value="">Manual o automática</option><option value="manual">Solo manual</option><option value="automatica">Solo automática</option>
                </NativeSelect>
              </div>
              <div className="space-y-1"><Label>Monto mínimo (MXN)</Label><Input type="number" value={f.monto_min ?? ""} onChange={(e) => setDef({ filtros: { ...f, monto_min: num(e.target.value) } })} /></div>
              <div className="space-y-1"><Label>Monto máximo (MXN)</Label><Input type="number" value={f.monto_max ?? ""} onChange={(e) => setDef({ filtros: { ...f, monto_max: num(e.target.value) } })} /></div>
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1"><Label>Rezago mín. (días)</Label><Input type="number" value={f.rezago_min ?? ""} onChange={(e) => setDef({ filtros: { ...f, rezago_min: num(e.target.value) } })} /></div>
                <div className="space-y-1"><Label>Rezago máx.</Label><Input type="number" value={f.rezago_max ?? ""} onChange={(e) => setDef({ filtros: { ...f, rezago_max: num(e.target.value) } })} /></div>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-white/[0.07] p-5">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <div className="display text-[24px] leading-none">Excepciones</div>
                <div className="mt-1.5 text-[12px] text-muted-foreground">Si cumple todos los criterios, queda como explicado.</div>
              </div>
              <Button size="sm" variant="outline" onClick={() => setDef({ excepciones: [...r.definicion.excepciones, { motivo: "" }] })}><Plus />Excepción</Button>
            </div>
            <div className="space-y-2">
              {r.definicion.excepciones.map((x, i) => {
                const upd = (patch: Partial<Excepcion>) => setDef({ excepciones: r.definicion.excepciones.map((e, j) => (j === i ? { ...e, ...patch } : e)) });
                return (
                  <div key={i} className="grid gap-3 rounded-xl border border-white/[0.06] bg-white/[0.015] p-3 md:grid-cols-[1.3fr_1fr_1fr_0.8fr_auto]">
                    <div className="space-y-1"><Label>Motivo</Label><Input value={x.motivo} onChange={(e) => upd({ motivo: e.target.value })} placeholder="Ej. Comisiones por interfaz bancaria" /></div>
                    <Chips label="Si contiene la cuenta" valores={x.cuenta_presente} onChange={(v) => upd({ cuenta_presente: v })} opciones={cat.cuentas.map((c) => ({ v: c.cuenta, t: c.cuenta_desc }))}
                           etiqueta={(c) => cat.cuentas.find((y) => y.cuenta === c)?.cuenta_desc ?? c} />
                    <Chips label="Tipo de documento" valores={x.tipo_doc} onChange={(v) => upd({ tipo_doc: v })} opciones={cat.tipos_doc.map((t) => ({ v: t.tipo_doc, t: t.tipo_doc }))} />
                    <Chips label="Tipo de usuario" valores={x.tipo_usuario} onChange={(v) => upd({ tipo_usuario: v })} opciones={["Persona", "Sistema", "Genérico"].map((t) => ({ v: t, t }))} />
                    <Button variant="ghost" size="icon" className="self-end" aria-label="Eliminar excepción"
                            onClick={() => setDef({ excepciones: r.definicion.excepciones.filter((_, j) => j !== i) })}><Trash2 /></Button>
                  </div>
                );
              })}
              {r.definicion.excepciones.length === 0 && <div className="text-[12px] text-muted-foreground">Sin excepciones.</div>}
            </div>
          </div>

          <div className="flex items-center gap-3">
            <Button size="lg" onClick={guardar} disabled={saving || incompleta || !r.nombre.trim()}>{saving ? <Loader2 className="animate-spin" /> : <Save />}Guardar y recalcular</Button>
            <label className="flex cursor-pointer items-center gap-2 text-[13px] text-muted-foreground"><input type="checkbox" className="accent-[#ff5a36]" checked={r.activa} onChange={(e) => setR({ ...r, activa: e.target.checked })} />Activa</label>
            {msg && <span className={cn("text-[13px]", msg.ok ? "text-mint" : "text-signal")}>{msg.t}</span>}
          </div>
      </div>

    </div>
  );
}
