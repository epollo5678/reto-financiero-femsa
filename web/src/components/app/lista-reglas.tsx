"use client";

import Link from "next/link";
import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { cn, fmt } from "@/lib/utils";
import { activarRegla } from "@/app/actions";

export interface ReglaFila {
  id: string; nombre: string; tipo: string; severidad: string; activa: boolean; origen: string; version: number;
  docs_excepcion: number; docs_explicados: number; monto_excepcion: number; nota: string | null; actualizado_por: string | null; actualizado_en: string;
}

/** Interruptor tipo "switch". */
function Switch({ on, disabled, onChange, label }: { on: boolean; disabled?: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button role="switch" aria-checked={on} aria-label={label} disabled={disabled} onClick={(e) => { e.preventDefault(); onChange(!on); }}
            className={cn("relative h-5 w-9 shrink-0 rounded-full border transition", on ? "border-signal/60 bg-signal/80" : "border-white/10 bg-white/[0.06]")}>
      <span className={cn("absolute top-0.5 h-3.5 w-3.5 rounded-full bg-bone shadow transition-all", on ? "left-[18px]" : "left-0.5")} />
    </button>
  );
}

export function ListaReglas({ reglas, actual }: { reglas: ReglaFila[]; actual?: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const max = Math.max(...reglas.map((r) => r.docs_excepcion), 1);
  return (
    <div>
      <ul className="border-t border-white/[0.06]">
        {reglas.map((r) => (
          <li key={r.id} className={cn("relative border-b border-white/[0.05] transition", !r.activa && "opacity-45")}>
            {actual === r.id && <span className="absolute inset-y-3 -left-4 w-[2px] rounded-full bg-signal shadow-[0_0_10px_#ff5a36]" />}
            <Link href={`/reglas?editar=${r.id}`} className={cn("block py-4 pr-1 transition", actual === r.id ? "" : "hover:pl-1")}>
              <div className="flex items-center gap-3">
                <span className={cn("w-8 font-mono text-[11px]", r.activa ? "text-signal-soft" : "text-muted-foreground")}>{r.id}</span>
                <span className="min-w-0 flex-1 truncate text-[13.5px]">{r.nombre}</span>
                <Switch on={r.activa} disabled={pending} label={`Activar ${r.id}`}
                        onChange={(v) => start(async () => { await activarRegla(r.id, v); router.refresh(); })} />
              </div>
              <div className="ml-11 mt-2.5 flex items-center gap-3">
                <div className="h-[3px] flex-1 overflow-hidden rounded-full bg-white/[0.05]">
                  <div className="h-full rounded-full bg-bone/70" style={{ width: `${(100 * r.docs_excepcion) / max}%` }} />
                </div>
                <span className="num w-10 text-right font-mono text-[11px]">{fmt.int(r.docs_excepcion)}</span>
              </div>
              <div className="ml-11 mt-1.5 font-mono text-[10px] uppercase tracking-[0.1em] text-muted-foreground/70">
                {r.tipo === "no_deben_coexistir" ? "no coexisten" : "deben coexistir"} · {r.severidad} · v{r.version}{r.docs_explicados > 0 ? ` · ${fmt.int(r.docs_explicados)} explicados` : ""}
              </div>
            </Link>
          </li>
        ))}
      </ul>
      {pending && <div className="mt-3 flex items-center gap-2 text-[12px] text-muted-foreground"><Loader2 className="h-3.5 w-3.5 animate-spin text-signal" />Re-evaluando</div>}
    </div>
  );
}
