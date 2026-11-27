"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { Check, FileText, Loader2 } from "lucide-react";
import { Button } from "@/components/ui";
import { generarCedula, generarResumenPeriodo } from "@/app/actions-copiloto";

type R = { ok: true; data: { id: number; cache?: boolean } } | { ok: false; error: string };

/** Resultado como fila de Ajustes de iOS: icono, texto y "Abrir ›". */
function Resultado({ r }: { r: R | null }) {
  if (!r) return null;
  if (!r.ok) return <div className="rounded-2xl bg-alerta/10 px-4 py-3.5 text-[14px] leading-snug text-alerta-texto">{r.error}</div>;
  return (
    <Link href={`/cedula/${r.data.id}`}
          className="group flex items-center gap-3 rounded-2xl border border-black/[0.08] bg-white px-4 py-3.5 text-[15px] text-tinta transition hover:bg-gris-suave">
      <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-verde text-white"><Check className="h-4 w-4" strokeWidth={2.5} /></span>
      <span className="min-w-0 flex-1 truncate">{r.data.cache ? "Cédula guardada, datos sin cambios" : "Cédula lista"}</span>
      <span className="shrink-0 text-azul-texto group-hover:underline">Abrir ›</span>
    </Link>
  );
}

export function BotonCedula({ docId, existentes }: { docId: string; existentes: number }) {
  const [r, setR] = useState<R | null>(null);
  const [pending, start] = useTransition();
  return (
    <div className="space-y-3">
      <Button className="w-full" size="lg" disabled={pending} onClick={() => start(async () => setR((await generarCedula(docId)) as R))}>
        {pending ? <Loader2 className="animate-spin" /> : <FileText />}
        {pending ? "Redactando…" : "Redactar cédula"}
      </Button>
      {existentes > 0 && <div className="text-center text-[13px] text-gris">{existentes} guardada(s)</div>}
      <Resultado r={r} />
    </div>
  );
}

export function BotonResumenPeriodo({ filtro, alcance }: { filtro: Record<string, unknown>; alcance: string }) {
  const [r, setR] = useState<R | null>(null);
  const [pending, start] = useTransition();
  return (
    <div className="space-y-4">
      <Button size="lg" disabled={pending} onClick={() => start(async () => setR((await generarResumenPeriodo(filtro, alcance)) as R))}>
        {pending ? <Loader2 className="animate-spin" /> : <FileText />}
        {pending ? "Redactando…" : "Redactar resumen"}
      </Button>
      <div className="max-w-sm"><Resultado r={r} /></div>
    </div>
  );
}
