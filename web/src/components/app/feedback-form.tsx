"use client";

import { useState, useTransition } from "react";
import { CircleCheck, Loader2, Search } from "lucide-react";
import { Button, Label, NativeSelect, Textarea } from "@/components/ui";
import { registrarFeedback } from "@/app/actions";

export function FeedbackForm({ docId, reglas }: { docId: string; reglas: { regla_id: string; nombre: string }[] }) {
  const [comentario, setComentario] = useState("");
  const [regla, setRegla] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);
  const [pending, start] = useTransition();
  const enviar = (v: "esperada" | "a_investigar") =>
    start(async () => {
      const r = await registrarFeedback(docId, v, comentario, regla || undefined);
      if (r.ok) {
        setMsg({ ok: true, t: v === "esperada" ? "Registrado como esperado. Si 3 documentos con la misma combinación se marcan así, el sistema propondrá una excepción para la regla." : "Registrado: a investigar." });
        setComentario("");
      } else setMsg({ ok: false, t: r.error });
    });
  return (
    <div className="space-y-3">
      {reglas.length > 0 && (
        <div className="space-y-1">
          <Label htmlFor="regla">Regla a la que se refiere (opcional)</Label>
          <NativeSelect id="regla" className="w-full" value={regla} onChange={(e) => setRegla(e.target.value)}>
            <option value="">Todo el documento</option>
            {reglas.map((r) => <option key={r.regla_id} value={r.regla_id}>{r.regla_id} · {r.nombre}</option>)}
          </NativeSelect>
        </div>
      )}
      <div className="space-y-1">
        <Label htmlFor="comentario">¿Por qué? (obligatorio, queda en la bitácora)</Label>
        <Textarea id="comentario" value={comentario} onChange={(e) => setComentario(e.target.value)}
                  placeholder="Ej. Corresponde a la reclasificación aprobada en el cierre de marzo, soporte en el expediente…" />
      </div>
      <div className="flex gap-2">
        <Button variant="outline" className="flex-1 border-[#0ca30c]/40 text-[#0b6e0b] hover:bg-[#0ca30c]/10" disabled={pending || !comentario.trim()} onClick={() => enviar("esperada")}>
          <CircleCheck />Esperada
        </Button>
        <Button variant="outline" className="flex-1 border-[#d03b3b]/40 text-[#b02a2a] hover:bg-[#d03b3b]/10" disabled={pending || !comentario.trim()} onClick={() => enviar("a_investigar")}>
          <Search />A investigar
        </Button>
      </div>
      {pending && <div className="flex items-center gap-2 text-xs text-muted-foreground"><Loader2 className="h-3.5 w-3.5 animate-spin" />Guardando…</div>}
      {msg && <div className={msg.ok ? "rounded-md bg-[#0ca30c]/10 p-2.5 text-xs text-[#0b6e0b]" : "rounded-md bg-destructive/10 p-2.5 text-xs text-destructive"}>{msg.t}</div>}
    </div>
  );
}
