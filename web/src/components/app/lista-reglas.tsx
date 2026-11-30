"use client";

import Link from "next/link";
import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { ChevronRight, Loader2 } from "lucide-react";
import { motion } from "framer-motion";
import { cn, fmt } from "@/lib/utils";
import { activarRegla } from "@/app/actions";

export interface ReglaFila {
  id: string; nombre: string; tipo: string; severidad: string; activa: boolean; origen: string; version: number;
  docs_excepcion: number; docs_explicados: number; monto_excepcion: number; nota: string | null; actualizado_por: string | null; actualizado_en: string;
}

/** Interruptor estilo iOS (verde cuando está activo). */
function Switch({ on, disabled, onChange, label }: { on: boolean; disabled?: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button role="switch" aria-checked={on} aria-label={label} disabled={disabled}
            onClick={(e) => { e.preventDefault(); e.stopPropagation(); onChange(!on); }}
            className={cn("relative h-[31px] w-[51px] shrink-0 rounded-full transition-colors duration-300 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-verde/30 disabled:opacity-60",
              on ? "bg-verde" : "bg-[#e9e9eb]")}>
      <span className={cn("absolute top-[2px] h-[27px] w-[27px] rounded-full bg-white shadow-[0_3px_8px_rgba(0,0,0,0.15),0_1px_1px_rgba(0,0,0,0.16)] transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]",
        on ? "left-[22px]" : "left-[2px]")} />
    </button>
  );
}

const GRUPOS = [
  { titulo: "Reglas del socio", nota: "Las 5 reglas de Auditoría Interna (PDF y Excel del socio).", origenes: ["socio"] },
  { titulo: "Propuestas del equipo", nota: "A partir de lo que comentaron en las juntas. R6 y R7 esperan datos de FAR.", origenes: ["equipo"] },
  { titulo: "Agregadas en la app", nota: "Creadas por un auditor o aceptadas de Sugeridas.", origenes: ["sugerida", "auditor"] },
];

const SEV: Record<string, string> = { alta: "#ff3b30", media: "#ff9f0a", baja: "#c7c7cc" };

export function ListaReglas({ reglas, actual }: { reglas: ReglaFila[]; actual?: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const max = Math.max(...reglas.map((r) => r.docs_excepcion), 1);
  return (
    <div>
      <div className="mb-3 flex items-baseline justify-between px-5">
        <h2 className="text-[19px] font-semibold tracking-[-0.02em] text-tinta">Reglas</h2>
        {pending
          ? <span className="flex items-center gap-1.5 text-[13px] text-gris"><Loader2 className="h-3.5 w-3.5 animate-spin" />Recalculando</span>
          : <span className="text-[13px] text-gris">Documentos en excepción</span>}
      </div>
      <div className="space-y-6">
        {GRUPOS.map((g) => ({ ...g, reglas: reglas.filter((r) => g.origenes.includes(r.origen)) })).filter((g) => g.reglas.length > 0).map((grupo) => (
          <section key={grupo.titulo}>
            <div className="mb-2.5 px-5">
              <div className="text-[15px] font-semibold text-tinta">{grupo.titulo}</div>
              <div className="text-[13px] text-gris">{grupo.nota}</div>
            </div>
            <ul className="divide-y divide-black/[0.06] overflow-hidden rounded-4xl bg-white shadow-tile">
              {grupo.reglas.map((r, i) => {
                const sel = actual === r.id;
                return (
                  <li key={r.id} className={cn("relative transition-colors", sel ? "bg-azul/[0.05]" : "hover:bg-gris-suave")}>
                    {sel && <span className="absolute inset-y-0 left-0 w-[3px] bg-azul" />}
                    <Link href={`/reglas?editar=${r.id}`} className="block px-5 py-4">
                      <div className="flex items-center gap-3.5">
                        <span className={cn("grid h-9 w-9 shrink-0 place-items-center rounded-[10px] text-[13px] font-semibold transition-colors",
                          r.activa ? "bg-tinta text-white" : "bg-black/[0.06] text-gris")}>{r.id}</span>
                        <div className="min-w-0 flex-1">
                          <div className={cn("truncate text-[15px] font-medium", r.activa ? "text-tinta" : "text-gris")}>{r.nombre}</div>
                          <div className="mt-0.5 flex items-center gap-1.5 text-[13px] text-gris">
                            <span className="h-1.5 w-1.5 rounded-full" style={{ background: SEV[r.severidad] ?? SEV.baja }} />
                            <span className="capitalize">{r.severidad}</span>
                            <span>·</span>
                            <span>{r.tipo === "no_deben_coexistir" ? "No coexisten" : "Deben coexistir"}</span>
                            <span>·</span>
                            <span>v{r.version}</span>
                          </div>
                        </div>
                        <Switch on={r.activa} disabled={pending} label={`Activar ${r.id}`}
                                onChange={(v) => start(async () => { await activarRegla(r.id, v); router.refresh(); })} />
                      </div>
                      <div className="mt-3 flex items-center gap-3 pl-[50px]">
                        <div className="h-[5px] flex-1 overflow-hidden rounded-full bg-black/[0.06]">
                          <motion.div className="h-full rounded-full" style={{ background: r.activa ? (sel ? "#0071e3" : "#1d1d1f") : "#d2d2d7" }}
                                      initial={{ width: 0 }} animate={{ width: `${(100 * r.docs_excepcion) / max}%` }}
                                      transition={{ duration: 1, delay: 0.05 * i, ease: [0.22, 1, 0.36, 1] }} />
                        </div>
                        <span className="num w-14 text-right text-[15px] font-semibold text-tinta">{fmt.int(r.docs_excepcion)}</span>
                        <ChevronRight className="h-4 w-4 shrink-0 text-gris-linea" />
                      </div>
                      {!r.activa && r.nota && (
                  <div className="mt-1 pl-[50px] text-[13px] leading-snug text-gris">{r.nota.replace(/^Inactiva:\s*/, "").split(" (")[0].replace(/^./, (c) => c.toUpperCase())}</div>
                )}
                {r.docs_explicados > 0 && (
                        <div className="mt-1 pl-[50px] text-[13px] text-gris">{fmt.int(r.docs_explicados)} explicados por excepción</div>
                      )}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
