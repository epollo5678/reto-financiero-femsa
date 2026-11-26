"use client";

import Link from "next/link";
import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { Badge, Card } from "@/components/ui";
import { cn, fmt } from "@/lib/utils";
import { activarRegla } from "@/app/actions";

export interface ReglaFila {
  id: string; nombre: string; tipo: string; severidad: string; activa: boolean; origen: string; version: number;
  docs_excepcion: number; docs_explicados: number; monto_excepcion: number; nota: string | null; actualizado_por: string | null; actualizado_en: string;
}

export function ListaReglas({ reglas, actual }: { reglas: ReglaFila[]; actual?: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <div className="space-y-2">
      {reglas.map((r) => (
        <Card key={r.id} className={cn("p-3 transition-colors", actual === r.id && "border-primary ring-1 ring-primary/30", !r.activa && "opacity-60")}>
          <div className="flex items-start justify-between gap-2">
            <Link href={`/reglas?editar=${r.id}`} className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <Badge variant={r.activa ? "default" : "secondary"} className="font-mono">{r.id}</Badge>
                <span className="truncate text-[13px] font-medium">{r.nombre}</span>
              </div>
              <div className="mt-1 text-[11px] text-muted-foreground">
                {r.tipo === "no_deben_coexistir" ? "No deben coexistir" : "Deben coexistir"} · severidad {r.severidad} · origen {r.origen} · v{r.version}
              </div>
              <div className="mt-1.5 text-[12px]">
                <b className="num">{fmt.int(r.docs_excepcion)}</b> en excepción · {fmt.mxn(r.monto_excepcion)}
                {r.docs_explicados > 0 && <span className="text-muted-foreground"> · {fmt.int(r.docs_explicados)} explicados</span>}
              </div>
            </Link>
            <label className="flex shrink-0 items-center gap-1 text-[11px] text-muted-foreground">
              <input type="checkbox" checked={r.activa} disabled={pending}
                     onChange={(e) => start(async () => { await activarRegla(r.id, e.target.checked); router.refresh(); })} />
              Activa
            </label>
          </div>
          {r.nota && <div className="mt-1.5 text-[11px] leading-snug text-muted-foreground">{r.nota}</div>}
        </Card>
      ))}
      {pending && <div className="flex items-center gap-2 text-xs text-muted-foreground"><Loader2 className="h-3.5 w-3.5 animate-spin" />Re-evaluando…</div>}
    </div>
  );
}
