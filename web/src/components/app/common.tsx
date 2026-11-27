import Link from "next/link";
import { cn, fmt } from "@/lib/utils";
import { Bar, Num, type Formato } from "@/components/app/motion";

/** Cifra grande en serif con etiqueta mono. */
export function Kpi({ label, value, format, display, sub, tone = "default", className }: {
  label: string; value?: number; format?: Formato; display?: string; sub?: React.ReactNode; tone?: "default" | "critico" | "primary"; className?: string;
}) {
  return (
    <div className={cn("relative", className)}>
      <div className="eyebrow">{label}</div>
      <div className={cn("display num mt-3 text-[46px] leading-none",
        tone === "critico" ? "text-signal-gradient" : "text-gradient")}>
        {value != null ? <Num value={value} format={format} /> : display}
      </div>
      {sub && <div className="mt-3 text-[12px] leading-relaxed text-muted-foreground">{sub}</div>}
    </div>
  );
}

const PRIO: Record<string, { c: string; t: string }> = {
  alta: { c: "#ff5a36", t: "Alta" },
  media: { c: "#f2b544", t: "Media" },
  baja: { c: "#4a4c55", t: "Baja" },
};

export function Prioridad({ p }: { p?: string | null }) {
  if (!p) return <span className="text-muted-foreground">—</span>;
  const x = PRIO[p] ?? PRIO.baja;
  return (
    <span className="inline-flex items-center gap-2 font-mono text-[10.5px] uppercase tracking-[0.1em]" style={{ color: p === "baja" ? "#8b8a85" : x.c }}>
      <span className="relative flex h-2 w-2">
        {p === "alta" && <span className="absolute inset-0 animate-pulse-ring rounded-full" style={{ background: x.c }} />}
        <span className="relative h-2 w-2 rounded-full" style={{ background: x.c, boxShadow: p === "baja" ? "none" : `0 0 10px ${x.c}` }} />
      </span>
      {x.t}
    </span>
  );
}

export function Reglas({ ids }: { ids?: string[] | null }) {
  if (!ids || ids.length === 0) return <span className="text-muted-foreground/50">—</span>;
  return (
    <div className="flex flex-wrap gap-1">
      {ids.map((r) => (
        <span key={r} className="rounded-md border border-signal/25 bg-signal/[0.07] px-1.5 py-0.5 font-mono text-[10.5px] text-signal-soft">{r}</span>
      ))}
    </div>
  );
}

export function Veredicto({ v }: { v?: string | null }) {
  if (!v) return <span className="font-mono text-[10.5px] uppercase tracking-[0.1em] text-muted-foreground/60">Pendiente</span>;
  return v === "esperada"
    ? <span className="font-mono text-[10.5px] uppercase tracking-[0.1em] text-mint">✓ Esperada</span>
    : <span className="font-mono text-[10.5px] uppercase tracking-[0.1em] text-signal-soft">◎ A investigar</span>;
}

export type Evidencia = { componente: string; evidencia: string; puntos: number };

/** Explicación del score: cada evidencia con sus puntos (peso × bits de sorpresa). */
export function Explicacion({ items, compact }: { items?: Evidencia[] | null; compact?: boolean }) {
  if (!items || items.length === 0) return <span className="text-muted-foreground">—</span>;
  if (compact) {
    return <span className="line-clamp-2 text-[12px] leading-snug text-muted-foreground">{items.slice(0, 2).map((e) => e.evidencia).join(" · ")}</span>;
  }
  const max = Math.max(...items.map((e) => e.puntos));
  return (
    <ol className="space-y-4">
      {items.map((e, i) => (
        <li key={e.componente} className="grid grid-cols-[22px_1fr_auto] items-baseline gap-x-3">
          <span className="font-mono text-[10px] text-muted-foreground/60">{String(i + 1).padStart(2, "0")}</span>
          <span className="text-[13px] leading-snug">{e.evidencia}</span>
          <span className="num font-mono text-[11px] text-muted-foreground">{fmt.dec1(e.puntos)}</span>
          <div className="col-start-2 col-end-4 mt-2">
            <Bar pct={(100 * e.puntos) / max} color={i === 0 ? "#ff5a36" : "#ece9e2"} delay={0.1 + i * 0.07} />
          </div>
        </li>
      ))}
    </ol>
  );
}

export function DocLink({ id, qs = "" }: { id: string; qs?: string }) {
  return (
    <Link href={`/documento/${encodeURIComponent(id)}${qs}`} className="font-mono text-[12px] text-foreground/90 underline decoration-white/15 underline-offset-4 transition hover:text-signal-soft hover:decoration-signal/60">
      {id}
    </Link>
  );
}

export function Empty({ children }: { children: React.ReactNode }) {
  return <div className="rounded-2xl border border-dashed border-white/10 p-14 text-center text-[13px] text-muted-foreground">{children}</div>;
}
