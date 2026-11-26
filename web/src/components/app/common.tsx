import Link from "next/link";
import { AlertTriangle, CircleCheck, Search } from "lucide-react";
import { Badge, Card } from "@/components/ui";
import { cn, fmt } from "@/lib/utils";

export function Kpi({ label, value, sub, tone = "default", className }: {
  label: string; value: string; sub?: React.ReactNode; tone?: "default" | "critico" | "primary"; className?: string;
}) {
  return (
    <Card className={cn("p-4", className)}>
      <div className="text-[12px] font-medium text-muted-foreground">{label}</div>
      <div className={cn("num mt-1.5 text-[26px] font-semibold leading-none tracking-tight",
        tone === "critico" && "text-[#b02a2a]", tone === "primary" && "text-primary")}>{value}</div>
      {sub && <div className="mt-2 text-[12px] text-muted-foreground">{sub}</div>}
    </Card>
  );
}

export function Prioridad({ p }: { p?: string | null }) {
  if (!p) return <span className="text-muted-foreground">—</span>;
  const v = p === "alta" ? "critico" : p === "media" ? "alerta" : "secondary";
  return (
    <Badge variant={v as "critico" | "alerta" | "secondary"}>
      {p === "alta" && <AlertTriangle className="h-3 w-3" />}
      {p.charAt(0).toUpperCase() + p.slice(1)}
    </Badge>
  );
}

export function Reglas({ ids }: { ids?: string[] | null }) {
  if (!ids || ids.length === 0) return <span className="text-muted-foreground">—</span>;
  return (
    <div className="flex flex-wrap gap-1">
      {ids.map((r) => <Badge key={r} variant="outline" className="font-mono">{r}</Badge>)}
    </div>
  );
}

export function Veredicto({ v }: { v?: string | null }) {
  if (!v) return <Badge variant="secondary">Pendiente</Badge>;
  return v === "esperada"
    ? <Badge variant="bueno"><CircleCheck className="h-3 w-3" />Esperada</Badge>
    : <Badge variant="critico"><Search className="h-3 w-3" />A investigar</Badge>;
}

export type Evidencia = { componente: string; evidencia: string; puntos: number };

/** Explicación del score: barras horizontales con los puntos de cada evidencia. */
export function Explicacion({ items, compact }: { items?: Evidencia[] | null; compact?: boolean }) {
  if (!items || items.length === 0) return <span className="text-muted-foreground">—</span>;
  if (compact) {
    return <span className="text-[12px] text-muted-foreground">{items.slice(0, 2).map((e) => e.evidencia).join(" · ")}</span>;
  }
  const max = Math.max(...items.map((e) => e.puntos));
  return (
    <ul className="space-y-1.5">
      {items.map((e) => (
        <li key={e.componente} className="grid grid-cols-[1fr_auto] items-center gap-x-3 text-[13px]">
          <span>{e.evidencia}</span>
          <span className="num text-right text-muted-foreground">{fmt.dec1(e.puntos)} pts</span>
          <div className="col-span-2 h-1.5 rounded-full bg-secondary">
            <div className="h-1.5 rounded-full bg-primary" style={{ width: `${(100 * e.puntos) / max}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

export function DocLink({ id, qs = "" }: { id: string; qs?: string }) {
  return <Link href={`/documento/${encodeURIComponent(id)}${qs}`} className="font-mono text-[12px] text-primary hover:underline">{id}</Link>;
}

export function Empty({ children }: { children: React.ReactNode }) {
  return <div className="rounded-lg border border-dashed p-10 text-center text-sm text-muted-foreground">{children}</div>;
}
