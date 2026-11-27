"use client";

import { useState, useTransition } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { AlertCircle, Check, CheckCircle2, Loader2, ScanSearch } from "lucide-react";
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
        <NativeSelect className="h-11 w-full rounded-2xl border-transparent bg-black/[0.05] text-[15px] hover:border-transparent hover:bg-black/[0.07]"
                      value={regla} onChange={(e) => setRegla(e.target.value)} aria-label="Regla a la que se refiere">
          <option value="">Todo el documento</option>
          {reglas.map((r) => <option key={r.regla_id} value={r.regla_id}>{r.regla_id} · {r.nombre}</option>)}
        </NativeSelect>
      )}
      <Textarea value={comentario} onChange={(e) => setComentario(e.target.value)} aria-label="Motivo"
                className="min-h-[104px] rounded-2xl border-transparent bg-black/[0.05] text-[15px] hover:border-transparent focus-visible:bg-white"
                placeholder="¿Por qué? Queda en la bitácora." />
      <div className="grid grid-cols-2 gap-2.5">
        <button disabled={pending || !listo} onClick={() => enviar("esperada")}
                className={cn("flex h-12 items-center justify-center gap-2 rounded-full border-2 text-[15px] font-medium transition active:scale-[0.98]",
                  listo ? "border-verde text-verde-texto hover:bg-verde/10" : "cursor-not-allowed border-black/[0.08] text-gris-claro")}>
          <Check className="h-[18px] w-[18px]" />Esperada
        </button>
        <button disabled={pending || !listo} onClick={() => enviar("a_investigar")}
                className={cn("flex h-12 items-center justify-center gap-2 rounded-full text-[15px] font-medium transition active:scale-[0.98]",
                  listo ? "bg-alerta text-white hover:bg-[#ff453a]" : "cursor-not-allowed bg-black/[0.05] text-gris-claro")}>
          <ScanSearch className="h-[18px] w-[18px]" />A investigar
        </button>
      </div>
      {!listo && !msg && <div className="text-center text-[13px] text-gris">Escribe el motivo para registrar.</div>}
      {pending && <div className="flex items-center justify-center gap-2 text-[13px] text-gris"><Loader2 className="h-4 w-4 animate-spin" />Guardando</div>}
      <AnimatePresence>
        {msg && (
          <motion.div initial={{ opacity: 0, y: -6, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0 }}
                      transition={{ type: "spring", stiffness: 380, damping: 30 }}
                      className={cn("flex items-start gap-2.5 rounded-2xl p-3.5 text-[14px] leading-snug",
                        msg.ok ? "bg-verde/[0.12] text-verde-texto" : "bg-alerta/[0.08] text-alerta-texto")}>
            {msg.ok ? <CheckCircle2 className="mt-px h-[18px] w-[18px] shrink-0" /> : <AlertCircle className="mt-px h-[18px] w-[18px] shrink-0" />}
            <span>{msg.t}</span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
