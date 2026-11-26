"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { Check, Loader2, X } from "lucide-react";
import { Badge, Button, Card, Dialog, DialogContent, DialogTrigger, Textarea } from "@/components/ui";
import { fmt } from "@/lib/utils";
import { decidirSugerencia } from "@/app/actions";

export interface Sugerencia {
  id: number; tipo: string; titulo: string; descripcion: string; estado: string; soporte_docs: number; monto_mxn: number | null;
  regla_propuesta: Record<string, unknown>;
  evidencia: { soporte_docs: number; monto_mxn?: number; usuarios?: Record<string, number>; sociedades?: { pais: string; sociedad: string; docs: number }[];
    ejemplos?: string[]; confianza?: number; soporte_patron?: number; pct_no_cubierto_por_reglas?: number; manuales_pct?: number; combinacion?: string; docs_afectados?: number };
  decidido_por: string | null; decidido_en: string | null; motivo: string | null; regla_id: string | null;
}

const TIPO: Record<string, { t: string; v: "default" | "alerta" | "serio" | "bueno" }> = {
  arista_rara: { t: "Arista rara del grafo", v: "serio" },
  par_de_grupos_raro: { t: "Nueva correlación de grupos", v: "alerta" },
  asociacion_fuerte: { t: "Patrón que casi siempre se cumple", v: "default" },
  excepcion_por_feedback: { t: "Excepción aprendida del feedback", v: "bueno" },
};

export function SugerenciaCard({ s }: { s: Sugerencia }) {
  const [motivo, setMotivo] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const decidir = (d: "aceptada" | "rechazada") => start(async () => {
    const r = await decidirSugerencia(s.id, d, motivo);
    setMsg(r.ok ? (d === "aceptada" ? "Aceptada: ya es una regla activa." : "Rechazada.") : r.error);
  });
  const ev = s.evidencia;
  const tipo = TIPO[s.tipo] ?? { t: s.tipo, v: "default" as const };
  return (
    <Card className="flex flex-col p-4">
      <div className="flex items-start justify-between gap-2">
        <Badge variant={tipo.v}>{tipo.t}</Badge>
        <span className="text-[11px] text-muted-foreground">#{s.id}</span>
      </div>
      <div className="mt-2 text-[14px] font-semibold leading-snug">{s.titulo}</div>
      <div className="mt-1 text-[13px] text-muted-foreground">{s.descripcion}</div>
      <div className="mt-3 grid grid-cols-3 gap-2 text-center">
        <div className="rounded-md bg-secondary p-2"><div className="num text-base font-semibold">{fmt.int(ev.soporte_docs)}</div><div className="text-[11px] text-muted-foreground">documentos</div></div>
        <div className="rounded-md bg-secondary p-2"><div className="num text-base font-semibold">{fmt.mxn(ev.monto_mxn ?? s.monto_mxn)}</div><div className="text-[11px] text-muted-foreground">monto</div></div>
        <div className="rounded-md bg-secondary p-2">
          <div className="num text-base font-semibold">
            {ev.confianza != null ? fmt.pct(100 * ev.confianza, 1) : ev.manuales_pct != null ? fmt.pct(ev.manuales_pct, 0) : ev.docs_afectados != null ? fmt.int(ev.docs_afectados) : "—"}
          </div>
          <div className="text-[11px] text-muted-foreground">{ev.confianza != null ? "se cumple" : ev.manuales_pct != null ? "manuales" : "afectados"}</div>
        </div>
      </div>
      <div className="mt-3 space-y-1 text-[12px]">
        {ev.usuarios && <div><span className="text-muted-foreground">Usuarios: </span>{Object.entries(ev.usuarios).map(([u, n]) => `${u} (${n})`).join(" · ")}</div>}
        {ev.sociedades && <div><span className="text-muted-foreground">Dónde: </span>{ev.sociedades.map((x) => `${x.pais} ${x.sociedad} (${x.docs})`).join(" · ")}</div>}
        {ev.ejemplos && ev.ejemplos.length > 0 && (
          <div className="flex flex-wrap gap-x-2"><span className="text-muted-foreground">Ejemplos: </span>
            {ev.ejemplos.slice(0, 4).map((d) => <Link key={d} href={`/documento/${encodeURIComponent(d)}`} className="font-mono text-primary hover:underline">{d}</Link>)}
          </div>
        )}
      </div>
      <div className="mt-auto pt-4">
        {s.estado === "pendiente" && !msg ? (
          <div className="flex gap-2">
            <Button size="sm" className="flex-1" disabled={pending} onClick={() => decidir("aceptada")}>{pending ? <Loader2 className="animate-spin" /> : <Check />}Aceptar</Button>
            <Dialog>
              <DialogTrigger asChild><Button size="sm" variant="outline" className="flex-1" disabled={pending}><X />Rechazar</Button></DialogTrigger>
              <DialogContent title="Rechazar sugerencia" description="El motivo queda registrado para la trazabilidad de la auditoría.">
                <Textarea value={motivo} onChange={(e) => setMotivo(e.target.value)} placeholder="Ej. Flujo normal del proceso de nómina, validado con KFS." />
                <Button variant="destructive" disabled={pending || !motivo.trim()} onClick={() => decidir("rechazada")}>Confirmar rechazo</Button>
              </DialogContent>
            </Dialog>
          </div>
        ) : (
          <div className="rounded-md bg-secondary p-2 text-[12px]">
            {msg ?? <>{s.estado === "aceptada" ? "Aceptada" : "Rechazada"} por {s.decidido_por} · {fmt.fechaHora(s.decidido_en)}
              {s.regla_id && <> · <Link href={`/reglas?editar=${s.regla_id}`} className="text-primary hover:underline">regla {s.regla_id}</Link></>}
              {s.motivo && <div className="mt-1 text-muted-foreground">{s.motivo}</div>}</>}
          </div>
        )}
      </div>
    </Card>
  );
}
