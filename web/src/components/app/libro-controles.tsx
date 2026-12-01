"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { motion } from "framer-motion";
import { Loader2, Search } from "lucide-react";
import { NativeSelect } from "@/components/ui";
import { cn, fmt } from "@/lib/utils";

/** Controles del libro diario: todos / piden atención, búsqueda y orden. */
export function LibroControles({ universo, atencion }: { universo: number; atencion: number }) {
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
  const vista = sp.get("vista") ?? "todos";
  const opciones = [
    { v: "todos", t: "Todos", n: universo },
    { v: "atencion", t: "Piden atención", n: atencion },
  ];
  return (
    <div className="flex flex-wrap items-center gap-3">
      <div className="flex h-10 items-center rounded-full bg-black/[0.05] p-1">
        {opciones.map((o) => (
          <button key={o.v} onClick={() => set("vista", o.v === "todos" ? "" : o.v)}
                  className={cn("relative z-10 flex h-8 items-center gap-2 rounded-full px-4 text-[14px] font-medium transition-colors",
                    vista === o.v ? "text-tinta" : "text-gris hover:text-tinta")}>
            {vista === o.v && <motion.span layoutId="vista-libro" className="absolute inset-0 -z-10 rounded-full bg-white shadow-sm" transition={{ type: "spring", stiffness: 420, damping: 34 }} />}
            {o.v === "atencion" && <span className="h-2 w-2 rounded-full bg-alerta" />}
            {o.t}
            <span className="num text-[13px] font-normal text-gris">{fmt.int(o.n)}</span>
          </button>
        ))}
      </div>
      <div className="relative">
        <Search className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-gris-claro" />
        <input value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Documento o usuario"
               className="h-10 w-60 rounded-full bg-black/[0.05] pl-10 pr-4 text-[14px] text-tinta outline-none transition placeholder:text-gris-claro focus:bg-white focus:ring-4 focus:ring-azul/15" />
      </div>
      <NativeSelect className="rounded-full" value={sp.get("orden") ?? "fecha"} onChange={(e) => set("orden", e.target.value === "fecha" ? "" : e.target.value)} aria-label="Orden">
        <option value="fecha">Por fecha contable</option>
        <option value="score">Más sospechosos primero</option>
      </NativeSelect>
      {pending && <Loader2 className="h-4 w-4 animate-spin text-azul" />}
      <div className="ml-auto flex items-center gap-4 text-[13px] text-gris">
        <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded-[3px] bg-alerta/15 ring-1 ring-alerta/40" />Prioridad alta</span>
        <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded-[3px] bg-ambar/15 ring-1 ring-ambar/50" />Viola una regla</span>
      </div>
    </div>
  );
}
