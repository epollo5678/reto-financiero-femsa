import Link from "next/link";
import { rpc } from "@/lib/db";
import { filtroDe, qsDe, type SP } from "@/lib/filtros";
import { fmt } from "@/lib/utils";
import { Tip } from "@/components/ui";
import { PageHeader } from "@/components/app/shell";
import { InView } from "@/components/app/motion";

interface U {
  usuario: string; usuario_nombre: string; area: string; tipo_usuario: string; estatus: string; fecha_baja: string | null; usuario_sociedad: string;
  docs: number; pct_manual: number; docs_reglas: number; docs_alta: number; score_promedio: number; pct_alta: number; monto: number;
  fin_semana_manual: number; despues_de_baja: number; distancia_pares: number | null; combinaciones_exclusivas: number; docs_exclusivos: number;
}

const riesgo = (u: U) => u.estatus === "Baja" || u.tipo_usuario === "Genérico" || u.docs_alta > 0;

/** Mapa de usuarios: qué tan distinto usa las cuentas vs sus pares (x) contra su score promedio (y). */
function Mapa({ us, qs }: { us: U[]; qs: string }) {
  const W = 1200, H = 380, P = { l: 56, r: 30, t: 24, b: 44 };
  const maxS = Math.max(...us.map((u) => u.score_promedio ?? 0), 1);
  const maxD = Math.max(...us.map((u) => u.docs), 1);
  const x = (v: number | null) => P.l + (v ?? 0) * (W - P.l - P.r);
  const y = (v: number) => H - P.b - (v / maxS) * (H - P.t - P.b);
  const destacados = new Set([...us].sort((a, b) => (b.score_promedio ?? 0) - (a.score_promedio ?? 0)).slice(0, 7).map((u) => u.usuario));
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label="Mapa de usuarios: distancia a pares contra score promedio">
      {[0, 0.25, 0.5, 0.75, 1].map((t) => (
        <g key={t}>
          <line x1={x(t)} x2={x(t)} y1={P.t} y2={H - P.b} stroke="rgba(255,255,255,0.05)" strokeDasharray="2 6" />
          <text x={x(t)} y={H - P.b + 22} textAnchor="middle" fontSize="11" fill="#5c5b57" fontFamily="var(--font-geist-mono)">{t.toFixed(2)}</text>
        </g>
      ))}
      <line x1={x(0.3)} x2={x(0.3)} y1={P.t} y2={H - P.b} stroke="#ff5a36" strokeOpacity={0.3} />
      <text x={x(0.3) + 8} y={P.t + 12} fontSize="10.5" fill="#ff8a6b" fontFamily="var(--font-geist-mono)">DISTINTO A SUS PARES →</text>
      <text x={P.l - 14} y={P.t + 4} textAnchor="end" fontSize="10.5" fill="#5c5b57" fontFamily="var(--font-geist-mono)">score</text>
      <text x={W - P.r} y={H - 6} textAnchor="end" fontSize="10.5" fill="#5c5b57" fontFamily="var(--font-geist-mono)">distancia a pares</text>
      {us.map((u) => {
        const r = 4 + 14 * Math.sqrt(u.docs / maxD);
        const c = riesgo(u) ? "#ff5a36" : "#ece9e2";
        return (
          <Link key={u.usuario} href={`/usuarios/${encodeURIComponent(u.usuario)}${qs}`}>
            <g className="cursor-pointer transition-opacity hover:opacity-100" opacity={riesgo(u) ? 1 : 0.55}>
              <title>{`${u.usuario} · ${u.area} · ${fmt.int(u.docs)} docs · score ${fmt.dec1(u.score_promedio)}`}</title>
              {riesgo(u) && <circle cx={x(u.distancia_pares)} cy={y(u.score_promedio ?? 0)} r={r * 2.2} fill={c} opacity={0.12} />}
              <circle cx={x(u.distancia_pares)} cy={y(u.score_promedio ?? 0)} r={r}
                      fill={u.distancia_pares == null ? "transparent" : c} fillOpacity={riesgo(u) ? 0.85 : 0.35}
                      stroke={c} strokeOpacity={0.8} />
              {destacados.has(u.usuario) && (
                <text x={x(u.distancia_pares) + r + 6} y={y(u.score_promedio ?? 0) + 4} fontSize="12" fill={riesgo(u) ? "#ffb39f" : "#ece9e2"} fontFamily="var(--font-geist-mono)">{u.usuario}</text>
              )}
            </g>
          </Link>
        );
      })}
    </svg>
  );
}

export default async function UsuariosPage({ searchParams }: { searchParams: SP }) {
  const us = await rpc<U[]>("app_usuarios", { f: filtroDe(searchParams) });
  const qs = qsDe(searchParams);
  const maxScore = Math.max(...us.map((u) => u.score_promedio ?? 0), 1);
  return (
    <>
      <PageHeader eyebrow="Riesgo por usuario" title={<>Quién se <em className="text-signal-gradient">sale</em> del patrón</>} />

      <InView className="mb-20">
        <Mapa us={us} qs={qs} />
        <div className="mt-2 flex gap-6 font-mono text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
          <span className="flex items-center gap-2"><span className="h-2 w-2 rounded-full bg-signal" />Baja, genérico o prioridad alta</span>
          <span className="flex items-center gap-2"><span className="h-2 w-2 rounded-full border border-bone" />Sin pares comparables</span>
          <span>Tamaño = documentos</span>
        </div>
      </InView>

      <div className="grid grid-cols-[minmax(200px,1.2fr)_90px_150px_110px_110px_150px_minmax(200px,1.3fr)] items-center gap-4 border-b border-white/[0.06] px-4 pb-3 font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
        <span>Usuario</span><span className="text-right">Docs</span><span>Score medio</span><span className="text-right">Alta</span><span className="text-right">Reglas</span><span>Dist. a pares</span><span>Señales</span>
      </div>
      <ul>
        {us.map((u) => (
          <li key={u.usuario}>
            <Link href={`/usuarios/${encodeURIComponent(u.usuario)}${qs}`}
                  className="group grid grid-cols-[minmax(200px,1.2fr)_90px_150px_110px_110px_150px_minmax(200px,1.3fr)] items-center gap-4 border-b border-white/[0.04] px-4 py-4 transition hover:bg-white/[0.025]">
              <div>
                <div className="text-[14px] transition group-hover:text-signal-soft">{u.usuario}</div>
                <div className="text-[11.5px] text-muted-foreground">{u.area} · {u.tipo_usuario} · {fmt.pct(u.pct_manual, 0)} manual</div>
              </div>
              <span className="num text-right font-mono text-[12px]">{fmt.int(u.docs)}</span>
              <div className="flex items-center gap-3">
                <div className="h-[3px] w-16 overflow-hidden rounded-full bg-white/[0.06]"><div className="h-full rounded-full bg-bone/80" style={{ width: `${(100 * (u.score_promedio ?? 0)) / maxScore}%` }} /></div>
                <span className="num font-mono text-[11.5px] text-muted-foreground">{fmt.dec1(u.score_promedio)}</span>
              </div>
              <span className={`num text-right font-mono text-[12px] ${u.docs_alta > 0 ? "text-signal-soft" : "text-muted-foreground/60"}`}>{fmt.int(u.docs_alta)}</span>
              <span className="num text-right font-mono text-[12px]">{fmt.int(u.docs_reglas)}</span>
              <div className="flex items-center gap-3">
                {u.distancia_pares == null ? <span className="font-mono text-[11px] text-muted-foreground/50">n/a</span> : (
                  <>
                    <div className="relative h-[3px] w-16 rounded-full bg-white/[0.06]">
                      <span className="absolute -top-[3px] h-2 w-2 rounded-full" style={{ left: `calc(${100 * u.distancia_pares}% - 4px)`, background: u.distancia_pares > 0.3 ? "#ff5a36" : "#ece9e2", boxShadow: u.distancia_pares > 0.3 ? "0 0 8px #ff5a36" : "none" }} />
                    </div>
                    <span className="num font-mono text-[11.5px] text-muted-foreground">{fmt.dec2(u.distancia_pares)}</span>
                  </>
                )}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {u.estatus === "Baja" && <Tip content={`Baja: ${fmt.fecha(u.fecha_baja)} · ${u.despues_de_baja} docs después`}><span className="rounded-full border border-signal/30 bg-signal/10 px-2 py-0.5 font-mono text-[10px] uppercase text-signal-soft">Baja</span></Tip>}
                {u.tipo_usuario === "Genérico" && <span className="rounded-full border border-signal/30 bg-signal/10 px-2 py-0.5 font-mono text-[10px] uppercase text-signal-soft">Genérico</span>}
                {u.fin_semana_manual > 0 && <span className="rounded-full border border-ember/30 bg-ember/10 px-2 py-0.5 font-mono text-[10px] uppercase text-ember">{u.fin_semana_manual} fin de sem.</span>}
                {u.combinaciones_exclusivas > 0 && <span className="rounded-full border border-white/10 px-2 py-0.5 font-mono text-[10px] uppercase text-muted-foreground">{u.combinaciones_exclusivas} combos únicos</span>}
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
