"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { motion } from "framer-motion";
import { ArrowDownToLine, ChevronLeft, ChevronRight, Loader2, Search } from "lucide-react";
import { Button, NativeSelect } from "@/components/ui";
import { cn } from "@/lib/utils";

const ESTADOS = [["pendiente", "Pendientes"], ["a_investigar", "A investigar"], ["esperada", "Esperadas"], ["todos", "Todas"]] as const;

export function BandejaControles({ reglas }: { reglas: { id: string; nombre: string }[] }) {
  const router = useRouter();
  const path = usePathname();
  const sp = useSearchParams();
  const [pending, start] = useTransition();
  const [texto, setTexto] = useState(sp.get("texto") ?? "");
  const set = (k: string, v: string) => {
    const p = new URLSearchParams(sp.toString());
    if (v) p.set(k, v);
    else p.delete(k);
    if (k !== "pagina") p.delete("pagina");
    start(() => router.replace(`${path}?${p}`, { scroll: false }));
  };
  useEffect(() => {
    const t = setTimeout(() => (texto !== (sp.get("texto") ?? "") ? set("texto", texto) : null), 400);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [texto]);
  const exportar = (formato: string) => {
    const p = new URLSearchParams(sp.toString());
    p.set("formato", formato);
    window.location.href = `/api/export?${p}`;
  };
  const estado = sp.get("estado") ?? "pendiente";
  return (
    <div className="flex flex-wrap items-center gap-2.5">
      <div className="relative flex h-9 items-center rounded-full border border-white/[0.07] bg-white/[0.02] p-1">
        {ESTADOS.map(([v, t]) => (
          <button key={v} onClick={() => set("estado", v)}
                  className={cn("relative z-10 h-7 rounded-full px-3.5 text-[12.5px] transition-colors", estado === v ? "text-ink" : "text-muted-foreground hover:text-foreground")}>
            {estado === v && <motion.span layoutId="estado-bandeja" className="absolute inset-0 -z-10 rounded-full bg-bone" transition={{ type: "spring", stiffness: 420, damping: 34 }} />}
            {t}
          </button>
        ))}
      </div>
      <div className="relative">
        <Search className="pointer-events-none absolute left-3.5 top-2.5 h-4 w-4 text-muted-foreground" />
        <input value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Documento o usuario"
               className="h-9 w-56 rounded-full border border-white/[0.07] bg-white/[0.02] pl-10 pr-4 text-[13px] outline-none transition placeholder:text-muted-foreground/70 hover:border-white/15 focus:border-signal/50" />
      </div>
      <NativeSelect className="max-w-[210px] rounded-full" value={sp.get("regla") ?? ""} onChange={(e) => set("regla", e.target.value)} aria-label="Regla">
        <option value="">Todas las reglas</option>
        {reglas.map((r) => <option key={r.id} value={r.id}>{r.id} · {r.nombre}</option>)}
      </NativeSelect>
      <NativeSelect className="rounded-full" value={sp.get("prioridad") ?? ""} onChange={(e) => set("prioridad", e.target.value)} aria-label="Prioridad">
        <option value="">Alta + reglas</option>
        <option value="alta">Solo alta</option>
        <option value="media">Media</option>
      </NativeSelect>
      <NativeSelect className="rounded-full" value={`${sp.get("orden") ?? "score"}:${sp.get("dir") ?? "desc"}`} onChange={(e) => {
        const [o, d] = e.target.value.split(":");
        const p = new URLSearchParams(sp.toString()); p.set("orden", o); p.set("dir", d); p.delete("pagina");
        start(() => router.replace(`${path}?${p}`, { scroll: false }));
      }} aria-label="Orden">
        <option value="score:desc">Mayor score</option>
        <option value="monto:desc">Mayor monto</option>
        <option value="reglas:desc">Más reglas</option>
        <option value="fecha:desc">Más recientes</option>
        <option value="fecha:asc">Más antiguas</option>
      </NativeSelect>
      {pending && <Loader2 className="h-4 w-4 animate-spin text-signal" />}
      <div className="ml-auto flex gap-2">
        <Button variant="outline" size="sm" onClick={() => exportar("xlsx")}><ArrowDownToLine />Excel</Button>
        <Button variant="ghost" size="sm" onClick={() => exportar("csv")}>CSV</Button>
      </div>
    </div>
  );
}

export function Paginacion({ pagina, total, tam }: { pagina: number; total: number; tam: number }) {
  const router = useRouter();
  const path = usePathname();
  const sp = useSearchParams();
  const paginas = Math.max(1, Math.ceil(total / tam));
  const ir = (p: number) => {
    const q = new URLSearchParams(sp.toString());
    q.set("pagina", String(p));
    router.replace(`${path}?${q}`);
  };
  return (
    <div className="flex items-center justify-between px-6 py-4">
      <span className="font-mono text-[10.5px] uppercase tracking-[0.12em] text-muted-foreground">
        {pagina} / {paginas}
      </span>
      <div className="flex gap-1.5">
        <Button variant="outline" size="icon" disabled={pagina <= 1} onClick={() => ir(pagina - 1)} aria-label="Anterior"><ChevronLeft /></Button>
        <Button variant="outline" size="icon" disabled={pagina >= paginas} onClick={() => ir(pagina + 1)} aria-label="Siguiente"><ChevronRight /></Button>
      </div>
    </div>
  );
}
