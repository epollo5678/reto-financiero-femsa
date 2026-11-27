"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { ArrowUpRight, Loader2, Sparkles } from "lucide-react";
import { Button } from "@/components/ui";
import { generarCedula, generarResumenPeriodo } from "@/app/actions-copiloto";

type R = { ok: true; data: { id: number; cache?: boolean } } | { ok: false; error: string };

function Resultado({ r }: { r: R | null }) {
  if (!r) return null;
  if (!r.ok) return <div className="rounded-xl border border-signal/25 bg-signal/[0.06] p-3 text-[12px] text-signal-soft">{r.error}</div>;
  return (
    <Link href={`/cedula/${r.data.id}`}
          className="group flex items-center justify-between rounded-xl border border-white/10 bg-white/[0.03] p-3 text-[12.5px] transition hover:border-white/20">
      <span>{r.data.cache ? "Cédula guardada (datos sin cambios)" : "Cédula lista"}</span>
      <span className="flex items-center gap-1 text-muted-foreground group-hover:text-foreground">Abrir<ArrowUpRight className="h-3.5 w-3.5" /></span>
    </Link>
  );
}

export function BotonCedula({ docId, existentes }: { docId: string; existentes: number }) {
  const [r, setR] = useState<R | null>(null);
  const [pending, start] = useTransition();
  return (
    <div className="space-y-3">
      <Button className="w-full" disabled={pending} onClick={() => start(async () => setR((await generarCedula(docId)) as R))}>
        {pending ? <Loader2 className="animate-spin" /> : <Sparkles />}
        {pending ? "Redactando…" : "Redactar cédula"}
      </Button>
      {existentes > 0 && <div className="text-center font-mono text-[10.5px] uppercase tracking-[0.1em] text-muted-foreground">{existentes} guardada(s)</div>}
      <Resultado r={r} />
    </div>
  );
}

export function BotonResumenPeriodo({ filtro, alcance }: { filtro: Record<string, unknown>; alcance: string }) {
  const [r, setR] = useState<R | null>(null);
  const [pending, start] = useTransition();
  return (
    <div className="space-y-3">
      <Button disabled={pending} onClick={() => start(async () => setR((await generarResumenPeriodo(filtro, alcance)) as R))}>
        {pending ? <Loader2 className="animate-spin" /> : <Sparkles />}
        {pending ? "Redactando…" : "Redactar resumen"}
      </Button>
      <div className="max-w-sm"><Resultado r={r} /></div>
    </div>
  );
}
