"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { FileText, Loader2, Sparkles } from "lucide-react";
import { Button } from "@/components/ui";
import { generarCedula, generarResumenPeriodo } from "@/app/actions-copiloto";

type R = { ok: true; data: { id: number; cache?: boolean } } | { ok: false; error: string };

function Resultado({ r }: { r: R | null }) {
  if (!r) return null;
  if (!r.ok) return <div className="rounded-md bg-destructive/10 p-2.5 text-xs text-destructive">{r.error}</div>;
  return (
    <div className="rounded-md bg-accent p-2.5 text-xs text-accent-foreground">
      {r.data.cache ? "Se reutilizó la cédula guardada (los datos no cambiaron)." : "Cédula generada y guardada."}{" "}
      <Link className="font-medium underline" href={`/cedula/${r.data.id}`}>Abrir cédula</Link>
    </div>
  );
}

export function BotonCedula({ docId, existentes }: { docId: string; existentes: number }) {
  const [r, setR] = useState<R | null>(null);
  const [pending, start] = useTransition();
  return (
    <div className="space-y-2">
      <Button className="w-full" disabled={pending} onClick={() => start(async () => setR((await generarCedula(docId)) as R))}>
        {pending ? <Loader2 className="animate-spin" /> : <Sparkles />}
        {pending ? "Redactando con los datos del documento…" : "Generar cédula de auditoría"}
      </Button>
      {existentes > 0 && <div className="text-[12px] text-muted-foreground"><FileText className="mr-1 inline h-3.5 w-3.5" />{existentes} cédula(s) guardada(s) para este documento.</div>}
      <Resultado r={r} />
    </div>
  );
}

export function BotonResumenPeriodo({ filtro, alcance }: { filtro: Record<string, unknown>; alcance: string }) {
  const [r, setR] = useState<R | null>(null);
  const [pending, start] = useTransition();
  return (
    <div className="flex flex-col items-end gap-2">
      <Button variant="outline" disabled={pending} onClick={() => start(async () => setR((await generarResumenPeriodo(filtro, alcance)) as R))}>
        {pending ? <Loader2 className="animate-spin" /> : <Sparkles />}
        {pending ? "Redactando resumen…" : "Resumen ejecutivo del periodo"}
      </Button>
      <div className="max-w-sm"><Resultado r={r} /></div>
    </div>
  );
}
