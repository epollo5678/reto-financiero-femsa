import Link from "next/link";
import { cn, fmt } from "@/lib/utils";
import { Bar, Num, type Formato } from "@/components/app/motion";

/** Cifra grande con etiqueta arriba (estilo ficha técnica de Apple). */
export function Kpi({ label, value, format, display, sub, tone = "default", className }: {
  label: string; value?: number; format?: Formato; display?: string; sub?: React.ReactNode; tone?: "default" | "critico" | "primary"; className?: string;
}) {
  return (
    <div className={cn("relative", className)}>
      <div className="eyebrow">{label}</div>
      <div className={cn("num mt-2 text-[44px] font-semibold leading-none tracking-[-0.04em]",
        tone === "critico" ? "text-signal-gradient" : tone === "primary" ? "text-azul" : "text-tinta")}>
        {value != null ? <Num value={value} format={format} /> : display}
      </div>
      {sub && <div className="mt-2.5 text-[14px] leading-snug text-gris">{sub}</div>}
    </div>
  );
}

const PRIO: Record<string, { c: string; t: string; texto: string }> = {
  alta: { c: "#ff3b30", t: "Alta", texto: "#d70015" },
  media: { c: "#ff9f0a", t: "Media", texto: "#b25000" },
  baja: { c: "#c7c7cc", t: "Baja", texto: "#6e6e73" },
};

export function Prioridad({ p }: { p?: string | null }) {
  if (!p) return <span className="text-gris-claro">—</span>;
  const x = PRIO[p] ?? PRIO.baja;
  return (
    <span className="inline-flex items-center gap-1.5 text-[13px] font-medium" style={{ color: x.texto }}>
      <span className="relative flex h-2 w-2">
        {p === "alta" && <span className="absolute inset-0 animate-pulse-ring rounded-full" style={{ background: x.c }} />}
        <span className="relative h-2 w-2 rounded-full" style={{ background: x.c }} />
      </span>
      {x.t}
    </span>
  );
}

export function Reglas({ ids }: { ids?: string[] | null }) {
  if (!ids || ids.length === 0) return <span className="text-gris-claro">—</span>;
  return (
    <div className="flex flex-wrap gap-1">
      {ids.map((r) => (
        <span key={r} className="rounded-full bg-alerta/10 px-2 py-0.5 text-[12px] font-semibold text-alerta-texto">{r}</span>
      ))}
    </div>
  );
}

export function Veredicto({ v }: { v?: string | null }) {
  if (!v) return <span className="text-[13px] text-gris-claro">Pendiente</span>;
  return v === "esperada"
    ? <span className="inline-flex items-center gap-1 rounded-full bg-verde/15 px-2.5 py-0.5 text-[12px] font-medium text-verde-texto">✓ Esperada</span>
    : <span className="inline-flex items-center gap-1 rounded-full bg-alerta/10 px-2.5 py-0.5 text-[12px] font-medium text-alerta-texto">A investigar</span>;
}

export type Evidencia = { componente: string; evidencia: string; puntos: number };

/** Explicación del score: cada evidencia con sus puntos (peso × bits de sorpresa). */
export function Explicacion({ items, compact }: { items?: Evidencia[] | null; compact?: boolean }) {
  if (!items || items.length === 0) return <span className="text-gris-claro">—</span>;
  if (compact) {
    return <span className="line-clamp-2 text-[13px] leading-snug text-gris">{items.slice(0, 2).map((e) => e.evidencia).join(" · ")}</span>;
  }
  const max = Math.max(...items.map((e) => e.puntos));
  return (
    <ol className="space-y-4">
      {items.map((e, i) => (
        <li key={e.componente}>
          <div className="flex items-baseline justify-between gap-3">
            <span className="text-[15px] leading-snug text-tinta">{e.evidencia}</span>
            <span className="num shrink-0 text-[13px] font-medium text-gris">{fmt.dec1(e.puntos)} pts</span>
          </div>
          <div className="mt-2">
            <Bar pct={(100 * e.puntos) / max} color={i === 0 ? "#ff3b30" : "#1d1d1f"} delay={0.1 + i * 0.07} />
          </div>
        </li>
      ))}
    </ol>
  );
}

export function DocLink({ id, qs = "" }: { id: string; qs?: string }) {
  return (
    <Link href={`/documento/${encodeURIComponent(id)}${qs}`} className="font-mono text-[13px] text-azul-texto hover:underline">
      {id}
    </Link>
  );
}

export function Empty({ children }: { children: React.ReactNode }) {
  return <div className="tile p-16 text-center text-[17px] text-gris">{children}</div>;
}
