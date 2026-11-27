"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { motion } from "framer-motion";
import { ArrowDownToLine, ChevronLeft, ChevronRight, Loader2, Search } from "lucide-react";
import { Button, NativeSelect } from "@/components/ui";
import { cn, fmt } from "@/lib/utils";

const ESTADOS = [["pendiente", "Pendientes"], ["a_investigar", "A investigar"], ["esperada", "Esperadas"], ["todos", "Todas"]] as const;

const pastilla = "h-9 rounded-full border-transparent bg-black/[0.05] text-[14px] hover:border-transparent hover:bg-black/[0.08]";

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
      {/* Control segmentado */}
      <div role="tablist" aria-label="Estado de revisión" className="relative flex h-9 items-center rounded-full bg-black/[0.05] p-1">
        {ESTADOS.map(([v, t]) => (
          <button key={v} role="tab" aria-selected={estado === v} onClick={() => set("estado", v)}
                  className={cn("relative z-10 h-7 rounded-full px-4 text-[13px] font-medium transition-colors", estado === v ? "text-tinta" : "text-gris hover:text-tinta")}>
            {estado === v && (
              <motion.span layoutId="estado-bandeja" className="absolute inset-0 -z-10 rounded-full bg-white shadow-[0_1px_3px_rgba(0,0,0,0.12),0_1px_1px_rgba(0,0,0,0.04)]"
                           transition={{ type: "spring", stiffness: 420, damping: 34 }} />
            )}
            {t}
          </button>
        ))}
      </div>

      {/* Búsqueda */}
      <div className="relative">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-gris-claro" />
        <input value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Documento o usuario" aria-label="Buscar documento o usuario"
               className="h-9 w-60 rounded-full bg-black/[0.05] pl-10 pr-4 text-[14px] text-tinta outline-none transition placeholder:text-gris-claro hover:bg-black/[0.07] focus:bg-white focus:ring-4 focus:ring-azul/15" />
      </div>

      <NativeSelect className={cn(pastilla, "max-w-[220px]")} value={sp.get("regla") ?? ""} onChange={(e) => set("regla", e.target.value)} aria-label="Regla">
        <option value="">Todas las reglas</option>
        {reglas.map((r) => <option key={r.id} value={r.id}>{r.id} · {r.nombre}</option>)}
      </NativeSelect>
      <NativeSelect className={pastilla} value={sp.get("prioridad") ?? ""} onChange={(e) => set("prioridad", e.target.value)} aria-label="Prioridad">
        <option value="">Alta + reglas</option>
        <option value="alta">Solo alta</option>
        <option value="media">Media</option>
      </NativeSelect>
      <NativeSelect className={pastilla} value={`${sp.get("orden") ?? "score"}:${sp.get("dir") ?? "desc"}`} onChange={(e) => {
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

      {pending && <Loader2 className="h-4 w-4 animate-spin text-azul" aria-label="Cargando" />}

      <div className="ml-auto flex items-center gap-1.5">
        <Button size="sm" onClick={() => exportar("xlsx")}><ArrowDownToLine />Exportar Excel</Button>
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
  const desde = total === 0 ? 0 : (pagina - 1) * tam + 1;
  const hasta = Math.min(total, pagina * tam);
  return (
    <div className="flex items-center justify-between px-7 py-4">
      <span className="text-[14px] text-gris">
        <span className="num font-medium text-tinta">{fmt.int(desde)}–{fmt.int(hasta)}</span> de <span className="num">{fmt.int(total)}</span>
        <span className="ml-3 text-gris-claro">Página {pagina} de {paginas}</span>
      </span>
      <div className="flex gap-2">
        <Button variant="secondary" size="icon" disabled={pagina <= 1} onClick={() => ir(pagina - 1)} aria-label="Anterior"><ChevronLeft /></Button>
        <Button variant="secondary" size="icon" disabled={pagina >= paginas} onClick={() => ir(pagina + 1)} aria-label="Siguiente"><ChevronRight /></Button>
      </div>
    </div>
  );
}
