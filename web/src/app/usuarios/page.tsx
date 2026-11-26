import Link from "next/link";
import { rpc } from "@/lib/db";
import { filtroDe, qsDe, type SP } from "@/lib/filtros";
import { fmt } from "@/lib/utils";
import { Badge, Card, Table, TBody, TD, TH, THead, TR, Tip } from "@/components/ui";
import { PageHeader } from "@/components/app/shell";

interface U {
  usuario: string; usuario_nombre: string; area: string; tipo_usuario: string; estatus: string; fecha_baja: string | null; usuario_sociedad: string;
  docs: number; pct_manual: number; docs_reglas: number; docs_alta: number; score_promedio: number; pct_alta: number; monto: number;
  fin_semana_manual: number; despues_de_baja: number; distancia_pares: number | null; combinaciones_exclusivas: number; docs_exclusivos: number;
}

function Barra({ v, max, color }: { v: number; max: number; color: string }) {
  return (
    <div className="flex items-center gap-2">
      <div className="h-1.5 w-20 rounded-full bg-secondary"><div className="h-1.5 rounded-full" style={{ width: `${Math.min(100, (100 * v) / max)}%`, background: color }} /></div>
      <span className="num w-10 text-right">{fmt.dec2(v)}</span>
    </div>
  );
}

export default async function UsuariosPage({ searchParams }: { searchParams: SP }) {
  const us = await rpc<U[]>("app_usuarios", { f: filtroDe(searchParams) });
  const qs = qsDe(searchParams);
  const maxScore = Math.max(...us.map((u) => u.score_promedio ?? 0), 1);
  return (
    <>
      <PageHeader
        title="Riesgo por usuario"
        subtitle="Perfil de comportamiento de cada usuario contra sus pares (misma área y tipo). La distancia a pares mide qué tan distinto usa las cuentas respecto a sus compañeros (0 = igual, 1 = nada en común)."
      />
      <Card>
        <Table>
          <THead>
            <TR>
              <TH>Usuario</TH><TH>Área</TH><TH>Tipo</TH><TH className="text-right">Docs</TH><TH className="text-right">% manual</TH>
              <TH>Score promedio</TH><TH className="text-right">Prioridad alta</TH><TH className="text-right">Violan reglas</TH>
              <TH>Distancia a pares</TH><TH>Señales</TH>
            </TR>
          </THead>
          <TBody>
            {us.map((u) => (
              <TR key={u.usuario}>
                <TD>
                  <Link href={`/usuarios/${encodeURIComponent(u.usuario)}${qs}`} className="font-medium text-primary hover:underline">{u.usuario}</Link>
                  <div className="text-[11px] text-muted-foreground">{u.usuario_nombre}</div>
                </TD>
                <TD>{u.area}</TD>
                <TD>{u.tipo_usuario}</TD>
                <TD className="num text-right">{fmt.int(u.docs)}</TD>
                <TD className="num text-right">{fmt.pct(u.pct_manual, 0)}</TD>
                <TD><Barra v={u.score_promedio ?? 0} max={maxScore} color="#1c5cab" /></TD>
                <TD className="num text-right">{fmt.int(u.docs_alta)} <span className="text-muted-foreground">({fmt.pct(u.pct_alta, 0)})</span></TD>
                <TD className="num text-right">{fmt.int(u.docs_reglas)}</TD>
                <TD>{u.distancia_pares == null ? <span className="text-muted-foreground">n/a</span> : <Barra v={u.distancia_pares} max={1} color={u.distancia_pares > 0.3 ? "#d03b3b" : "#9ec5f4"} />}</TD>
                <TD>
                  <div className="flex flex-wrap gap-1">
                    {u.estatus === "Baja" && <Tip content={`Baja: ${fmt.fecha(u.fecha_baja)} · ${u.despues_de_baja} docs después`}><Badge variant="critico">Baja</Badge></Tip>}
                    {u.tipo_usuario === "Genérico" && <Badge variant="critico">Genérico</Badge>}
                    {u.fin_semana_manual > 0 && <Badge variant="alerta">{u.fin_semana_manual} fin de semana</Badge>}
                    {u.combinaciones_exclusivas > 0 && <Tip content="Combinaciones de cuentas que solo usa este usuario"><Badge variant="secondary">{u.combinaciones_exclusivas} combos exclusivos</Badge></Tip>}
                  </div>
                </TD>
              </TR>
            ))}
          </TBody>
        </Table>
      </Card>
    </>
  );
}
