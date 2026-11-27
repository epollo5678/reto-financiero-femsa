"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { motion } from "framer-motion";
import { Check, Loader2, X } from "lucide-react";
import { Button, Dialog, DialogContent, DialogTrigger, Textarea } from "@/components/ui";
import { fmt } from "@/lib/utils";
import { decidirSugerencia } from "@/app/actions";

export interface Sugerencia {
  id: number; tipo: string; titulo: string; descripcion: string; estado: string; soporte_docs: number; monto_mxn: number | null;
  regla_propuesta: Record<string, unknown>;
  evidencia: { soporte_docs: number; monto_mxn?: number; usuarios?: Record<string, number>; sociedades?: { pais: string; sociedad: string; docs: number }[];
    ejemplos?: string[]; confianza?: number; soporte_patron?: number; pct_no_cubierto_por_reglas?: number; manuales_pct?: number; combinacion?: string; docs_afectados?: number };
  decidido_por: string | null; decidido_en: string | null; motivo: string | null; regla_id: string | null;
}

const TIPO: Record<string, { t: string; c: string }> = {
  arista_rara: { t: "Arista rara", c: "#ff5a36" },
  par_de_grupos_raro: { t: "Correlación nueva", c: "#f2b544" },
  asociacion_fuerte: { t: "Casi siempre se cumple", c: "#7cc4ff" },
  excepcion_por_feedback: { t: "Aprendida del feedback", c: "#5fe0a8" },
};

export function SugerenciaCard({ s, i = 0 }: { s: Sugerencia; i?: number }) {
  const [motivo, setMotivo] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const decidir = (d: "aceptada" | "rechazada") => start(async () => {
    const r = await decidirSugerencia(s.id, d, motivo);
    setMsg(r.ok ? (d === "aceptada" ? "Aceptada · ya es regla activa" : "Rechazada") : r.error);
  });
  const ev = s.evidencia;
  const tipo = TIPO[s.tipo] ?? { t: s.tipo, c: "#8b8a85" };
  const tercera = ev.confianza != null ? { v: fmt.pct(100 * ev.confianza, 1), t: "se cumple" }
    : ev.manuales_pct != null ? { v: fmt.pct(ev.manuales_pct, 0), t: "manuales" }
    : ev.docs_afectados != null ? { v: fmt.int(ev.docs_afectados), t: "afectados" } : null;
  return (
    <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, delay: Math.min(i, 9) * 0.05, ease: [0.22, 1, 0.36, 1] }}
                className="panel group relative flex flex-col overflow-hidden rounded-2xl border border-white/[0.07] p-7 transition hover:border-white/15">
      <div className="pointer-events-none absolute -right-16 -top-16 h-40 w-40 rounded-full opacity-0 blur-3xl transition duration-500 group-hover:opacity-100" style={{ background: `${tipo.c}22` }} />
      <div className="flex items-center justify-between">
        <span className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.12em]" style={{ color: tipo.c }}>
          <span className="h-1.5 w-1.5 rounded-full" style={{ background: tipo.c, boxShadow: `0 0 8px ${tipo.c}` }} />{tipo.t}
        </span>
        <span className="font-mono text-[10px] text-muted-foreground/60">#{s.id}</span>
      </div>
      <div className="display mt-5 text-[23px] leading-[1.15]">{s.titulo}</div>
      <div className="mt-6 grid grid-cols-3 gap-4 border-y border-white/[0.06] py-4">
        <div><div className="display num text-[26px] leading-none">{fmt.int(ev.soporte_docs)}</div><div className="eyebrow mt-1.5 text-[9px]">docs</div></div>
        <div><div className="display num text-[26px] leading-none">{fmt.mxn(ev.monto_mxn ?? s.monto_mxn)}</div><div className="eyebrow mt-1.5 text-[9px]">monto</div></div>
        {tercera && <div><div className="display num text-[26px] leading-none">{tercera.v}</div><div className="eyebrow mt-1.5 text-[9px]">{tercera.t}</div></div>}
      </div>
      <div className="mt-4 space-y-1.5 text-[12px] text-muted-foreground">
        {ev.usuarios && <div className="truncate">{Object.entries(ev.usuarios).map(([u, n]) => `${u} ${n}`).join(" · ")}</div>}
        {ev.ejemplos && ev.ejemplos.length > 0 && (
          <div className="flex flex-wrap gap-x-3">
            {ev.ejemplos.slice(0, 3).map((d) => <Link key={d} href={`/documento/${encodeURIComponent(d)}`} className="font-mono text-[11px] text-foreground/70 underline decoration-white/15 underline-offset-4 hover:text-foreground">{d}</Link>)}
          </div>
        )}
      </div>
      <div className="mt-auto pt-6">
        {s.estado === "pendiente" && !msg ? (
          <div className="flex gap-2">
            <Button size="sm" className="flex-1" disabled={pending} onClick={() => decidir("aceptada")}>{pending ? <Loader2 className="animate-spin" /> : <Check />}Aceptar</Button>
            <Dialog>
              <DialogTrigger asChild><Button size="sm" variant="outline" className="flex-1" disabled={pending}><X />Rechazar</Button></DialogTrigger>
              <DialogContent title="¿Por qué no?" description="El motivo queda en la bitácora de auditoría.">
                <Textarea value={motivo} onChange={(e) => setMotivo(e.target.value)} placeholder="Flujo normal de nómina, validado con KFS." />
                <Button variant="signal" disabled={pending || !motivo.trim()} onClick={() => decidir("rechazada")}>Confirmar rechazo</Button>
              </DialogContent>
            </Dialog>
          </div>
        ) : (
          <div className="text-[12px] text-muted-foreground">
            {msg ?? <>{s.estado === "aceptada" ? "Aceptada" : "Rechazada"} · {s.decidido_por} · {fmt.fechaHora(s.decidido_en)}
              {s.regla_id && <> · <Link href={`/reglas?editar=${s.regla_id}`} className="text-signal-soft hover:underline">{s.regla_id}</Link></>}
              {s.motivo && <div className="mt-1 text-foreground/70">{s.motivo}</div>}</>}
          </div>
        )}
      </div>
    </motion.div>
  );
}
