"use client";

import { useState, useTransition } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Check, Loader2, ScanSearch } from "lucide-react";
import { NativeSelect, Textarea } from "@/components/ui";
import { cn } from "@/lib/utils";
import { registrarFeedback } from "@/app/actions";

export function FeedbackForm({ docId, reglas }: { docId: string; reglas: { regla_id: string; nombre: string }[] }) {
  const [comentario, setComentario] = useState("");
  const [regla, setRegla] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);
  const [pending, start] = useTransition();
  const listo = comentario.trim().length > 0;
  const enviar = (v: "esperada" | "a_investigar") =>
    start(async () => {
      const r = await registrarFeedback(docId, v, comentario, regla || undefined);
      if (r.ok) {
        setMsg({ ok: true, t: v === "esperada" ? "Registrado como esperado. Con 3 iguales, el sistema propone una excepción." : "Registrado: a investigar." });
        setComentario("");
      } else setMsg({ ok: false, t: r.error });
    });
  return (
    <div className="space-y-3">
      {reglas.length > 0 && (
        <NativeSelect className="w-full" value={regla} onChange={(e) => setRegla(e.target.value)} aria-label="Regla a la que se refiere">
          <option value="">Todo el documento</option>
          {reglas.map((r) => <option key={r.regla_id} value={r.regla_id}>{r.regla_id} · {r.nombre}</option>)}
        </NativeSelect>
      )}
      <Textarea value={comentario} onChange={(e) => setComentario(e.target.value)} aria-label="Motivo"
                placeholder="¿Por qué? Queda en la bitácora." />
      <div className="grid grid-cols-2 gap-2">
        <button disabled={pending || !listo} onClick={() => enviar("esperada")}
                className={cn("flex h-10 items-center justify-center gap-2 rounded-full border text-[13px] transition",
                  listo ? "border-mint/40 text-mint hover:bg-mint/10" : "border-white/[0.07] text-muted-foreground/50")}>
          <Check className="h-4 w-4" />Esperada
        </button>
        <button disabled={pending || !listo} onClick={() => enviar("a_investigar")}
                className={cn("flex h-10 items-center justify-center gap-2 rounded-full border text-[13px] transition",
                  listo ? "border-signal/50 bg-signal/10 text-signal-soft hover:bg-signal/20" : "border-white/[0.07] text-muted-foreground/50")}>
          <ScanSearch className="h-4 w-4" />Investigar
        </button>
      </div>
      {pending && <div className="flex items-center gap-2 text-[12px] text-muted-foreground"><Loader2 className="h-3.5 w-3.5 animate-spin" />Guardando</div>}
      <AnimatePresence>
        {msg && (
          <motion.div initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
                      className={cn("rounded-xl p-3 text-[12px]", msg.ok ? "bg-mint/10 text-mint" : "bg-signal/10 text-signal-soft")}>
            {msg.t}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
