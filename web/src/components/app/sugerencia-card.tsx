"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { motion } from "framer-motion";
import { Check, Loader2, Undo2 } from "lucide-react";
import { Button, Dialog, DialogContent, DialogTrigger, Label, Textarea } from "@/components/ui";
import { cn, fmt } from "@/lib/utils";
import { decidirSugerencia, deshacerSugerencia } from "@/app/actions";

export interface Sugerencia {
  id: number; tipo: string; titulo: string; descripcion: string; estado: string; soporte_docs: number; monto_mxn: number | null;
  regla_propuesta: Record<string, unknown>;
  evidencia: { soporte_docs: number; monto_mxn?: number; usuarios?: Record<string, number>; sociedades?: { pais: string; sociedad: string; docs: number }[];
    ejemplos?: string[]; confianza?: number; soporte_patron?: number; pct_no_cubierto_por_reglas?: number; manuales_pct?: number; combinacion?: string; docs_afectados?: number };
  decidido_por: string | null; decidido_en: string | null; motivo: string | null; regla_id: string | null;
}

const TIPO: Record<string, { t: string; c: string; texto: string }> = {
  arista_rara: { t: "Arista rara", c: "#ff3b30", texto: "#d70015" },
  par_de_grupos_raro: { t: "Correlación nueva", c: "#ff9f0a", texto: "#b25000" },
  asociacion_fuerte: { t: "Casi siempre se cumple", c: "#0071e3", texto: "#0066cc" },
  excepcion_por_feedback: { t: "Aprendida del feedback", c: "#34c759", texto: "#248a3d" },
};

export function SugerenciaCard({ s, i = 0 }: { s: Sugerencia; i?: number }) {
  const [motivo, setMotivo] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const decidir = (d: "aceptada" | "rechazada") => start(async () => {
    const r = await decidirSugerencia(s.id, d, motivo);
    setMsg(r.ok ? (d === "aceptada" ? "Aceptada · ya es regla activa" : "Rechazada") : r.error);
  });
  const deshacer = () => start(async () => {
    const r = await deshacerSugerencia(s.id);
    setMsg(r.ok ? "Deshecha · la sugerencia volvió a pendientes" : r.error);
  });
  const ev = s.evidencia;
  const tipo = TIPO[s.tipo] ?? { t: s.tipo, c: "#86868b", texto: "#6e6e73" };
  const tercera = ev.confianza != null ? { v: fmt.pct(100 * ev.confianza, 1), t: "Se cumple" }
    : ev.manuales_pct != null ? { v: fmt.pct(ev.manuales_pct, 0), t: "Manuales" }
    : ev.docs_afectados != null ? { v: fmt.int(ev.docs_afectados), t: "Afectados" } : null;
  const destacada = i === 0;
  const usuarios = ev.usuarios ? Object.entries(ev.usuarios) : [];
  return (
    <motion.article initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.8, delay: Math.min(i, 9) * 0.06, ease: [0.22, 1, 0.36, 1] }}
                    whileHover={{ y: -4 }}
                    className={cn("panel relative flex flex-col overflow-hidden p-8 transition-shadow duration-300 hover:shadow-flota", destacada && "md:col-span-2 md:p-10")}>
      {/* Franja de color del tipo, discreta */}
      <span className="absolute inset-x-0 top-0 h-1" style={{ background: tipo.c }} />
      <div className="flex items-center justify-between">
        <span className="flex items-center gap-2 text-[14px] font-semibold" style={{ color: tipo.texto }}>
          <span className="h-2 w-2 rounded-full" style={{ background: tipo.c }} />{tipo.t}
        </span>
        <span className="num text-[13px] text-gris-claro">#{s.id}</span>
      </div>
      <h3 className={cn("mt-5 font-semibold leading-[1.15] tracking-[-0.025em] text-tinta text-balance", destacada ? "text-[32px] md:text-[36px]" : "text-[24px]")}>{s.titulo}</h3>

      <div className={cn("mt-7 grid grid-cols-3 divide-x divide-black/[0.08]", destacada && "md:mt-9")}>
        {[
          { v: fmt.int(ev.soporte_docs), t: "Documentos" },
          { v: fmt.mxn(ev.monto_mxn ?? s.monto_mxn), t: "Monto" },
          ...(tercera ? [tercera] : []),
        ].map((k, j) => (
          <div key={k.t} className={cn(j === 0 ? "pr-4" : "px-4")}>
            <div className={cn("num font-semibold leading-none tracking-[-0.04em] text-tinta", destacada ? "text-[48px] md:text-[56px]" : "text-[32px]")}>{k.v}</div>
            <div className="eyebrow mt-2">{k.t}</div>
          </div>
        ))}
      </div>

      {(usuarios.length > 0 || (ev.ejemplos && ev.ejemplos.length > 0)) && (
        <div className="mt-7 space-y-3">
          {usuarios.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {usuarios.slice(0, destacada ? 6 : 4).map(([u, n]) => (
                <span key={u} className="inline-flex items-center gap-1.5 rounded-full bg-gris-fondo px-3 py-1 text-[13px] text-tinta">
                  {u}<span className="num font-semibold">{fmt.int(n)}</span>
                </span>
              ))}
            </div>
          )}
          {ev.ejemplos && ev.ejemplos.length > 0 && (
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-gris">
              Ejemplos
              {ev.ejemplos.slice(0, 3).map((d) => (
                <Link key={d} href={`/documento/${encodeURIComponent(d)}`} className="font-mono text-[13px] text-azul-texto hover:underline">{d}</Link>
              ))}
            </div>
          )}
        </div>
      )}

      <div className="mt-auto pt-8">
        {s.estado === "pendiente" && !msg ? (
          <div className="flex gap-3">
            <Button className="h-11 flex-1 text-[15px]" disabled={pending} onClick={() => decidir("aceptada")}>
              {pending ? <Loader2 className="animate-spin" /> : <Check />}Aceptar
            </Button>
            <Dialog>
              <DialogTrigger asChild><Button variant="secondary" className="h-11 flex-1 text-[15px]" disabled={pending}>Rechazar</Button></DialogTrigger>
              <DialogContent title="¿Por qué no?" description="El motivo queda en la bitácora de auditoría.">
                <div>
                  <Label>Motivo</Label>
                  <Textarea className="text-[15px]" value={motivo} onChange={(e) => setMotivo(e.target.value)} placeholder="Flujo normal de nómina, validado con KFS." />
                </div>
                <Button variant="signal" size="lg" disabled={pending || !motivo.trim()} onClick={() => decidir("rechazada")}>Confirmar rechazo</Button>
              </DialogContent>
            </Dialog>
          </div>
        ) : (
          <div className="rounded-2xl bg-gris-fondo px-4 py-3 text-[14px] text-gris">
            {msg ? <span className="font-medium text-tinta">{msg}</span> : <>
              <span className={cn("font-semibold", s.estado === "aceptada" ? "text-verde-texto" : "text-tinta")}>{s.estado === "aceptada" ? "Aceptada" : "Rechazada"}</span>
              {" · "}{s.decidido_por} · {fmt.fechaHora(s.decidido_en)}
              {s.regla_id && <> · <Link href={`/reglas?editar=${s.regla_id}`} className="font-medium text-azul-texto hover:underline">{s.regla_id} ›</Link></>}
              {s.motivo && <div className="mt-1 text-tinta">{s.motivo}</div>}</>}
            {!msg && (
              <Dialog>
                <DialogTrigger asChild>
                  <button disabled={pending} className="mt-2.5 flex items-center gap-1.5 text-[14px] font-medium text-azul-texto hover:underline disabled:opacity-50">
                    {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Undo2 className="h-4 w-4" />}Deshacer
                  </button>
                </DialogTrigger>
                <DialogContent title="¿Deshacer esta decisión?"
                               description={s.estado === "aceptada" && s.regla_id
                                 ? `La regla ${s.regla_id} se da de baja y sus excepciones se recalculan. La sugerencia vuelve a pendientes y queda registrado en el historial.`
                                 : "La sugerencia vuelve a pendientes para decidirla otra vez."}>
                  <Button size="lg" disabled={pending} onClick={deshacer}>{pending ? <Loader2 className="animate-spin" /> : <Undo2 />}Sí, deshacer</Button>
                </DialogContent>
              </Dialog>
            )}
          </div>
        )}
      </div>
    </motion.article>
  );
}
