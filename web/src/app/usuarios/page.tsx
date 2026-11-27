import Link from "next/link";
import { ChevronRight } from "lucide-react";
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
const ROJO = "#ff3b30";
const NEGRO = "#1d1d1f";

/** Mapa de usuarios: qué tan distinto usa las cuentas vs sus pares (x) contra su score promedio (y). */
function Mapa({ us, qs }: { us: U[]; qs: string }) {
  const W = 1200, H = 460, P = { l: 64, r: 32, t: 36, b: 56 };
  const maxS = Math.max(...us.map((u) => u.score_promedio ?? 0), 1);
  const maxD = Math.max(...us.map((u) => u.docs), 1);
  const x = (v: number | null) => P.l + (v ?? 0) * (W - P.l - P.r);
  const y = (v: number) => H - P.b - (v / maxS) * (H - P.t - P.b);
  const destacados = new Set([...us].sort((a, b) => (b.score_promedio ?? 0) - (a.score_promedio ?? 0)).slice(0, 7).map((u) => u.usuario));
  const ticksY = [0, 0.25, 0.5, 0.75, 1].map((t) => t * maxS);
  // Primero los normales y luego los de riesgo, para que el rojo quede encima
  const orden = [...us].sort((a, b) => Number(riesgo(a)) - Number(riesgo(b)));
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label="Mapa de usuarios: distancia a pares contra score promedio">
      <defs>
        <radialGradient id="halo">
          <stop offset="0%" stopColor={ROJO} stopOpacity={0.28} />
          <stop offset="100%" stopColor={ROJO} stopOpacity={0} />
        </radialGradient>
        <linearGradient id="zona" x1="0" x2="1" y1="0" y2="0">
          <stop offset="0%" stopColor={ROJO} stopOpacity={0} />
          <stop offset="100%" stopColor={ROJO} stopOpacity={0.05} />
        </linearGradient>
      </defs>
      {/* Zona "distinto a sus pares" */}
      <rect x={x(0.3)} y={P.t} width={x(1) - x(0.3)} height={H - P.t - P.b} fill="url(#zona)" rx={12} />
      {ticksY.map((t) => (
        <g key={t}>
          <line x1={P.l} x2={W - P.r} y1={y(t)} y2={y(t)} stroke="rgba(0,0,0,0.06)" />
          <text x={P.l - 12} y={y(t) + 4} textAnchor="end" fontSize="13" fill="#86868b">{fmt.dec1(t)}</text>
        </g>
      ))}
      {[0, 0.25, 0.5, 0.75, 1].map((t) => (
        <text key={t} x={x(t)} y={H - P.b + 24} textAnchor="middle" fontSize="13" fill="#86868b">{fmt.dec2(t)}</text>
      ))}
      <line x1={x(0.3)} x2={x(0.3)} y1={P.t} y2={H - P.b} stroke={ROJO} strokeOpacity={0.35} strokeDasharray="4 5" />
      <text x={x(0.3) + 10} y={P.t + 18} fontSize="14" fontWeight={600} fill="#d70015">Distinto a sus pares ›</text>
      <text x={P.l - 12} y={P.t - 14} textAnchor="end" fontSize="13" fontWeight={600} fill="#6e6e73">Score</text>
      <text x={W - P.r} y={H - 10} textAnchor="end" fontSize="13" fontWeight={600} fill="#6e6e73">Distancia a pares</text>
      {orden.map((u) => {
        const r = 5 + 15 * Math.sqrt(u.docs / maxD);
        const rj = riesgo(u);
        const c = rj ? ROJO : NEGRO;
        const cx = x(u.distancia_pares), cy = y(u.score_promedio ?? 0);
        return (
          <Link key={u.usuario} href={`/usuarios/${encodeURIComponent(u.usuario)}${qs}`}>
            <g className="cursor-pointer">
              <title>{`${u.usuario} · ${u.area} · ${fmt.int(u.docs)} docs · score ${fmt.dec1(u.score_promedio)}`}</title>
              {rj && <circle cx={cx} cy={cy} r={r * 2.2} fill="url(#halo)" />}
              <circle cx={cx} cy={cy} r={r}
                      fill={u.distancia_pares == null ? "#fff" : c} fillOpacity={u.distancia_pares == null ? 1 : rj ? 0.9 : 0.14}
                      stroke={c} strokeOpacity={rj ? 1 : 0.35} strokeWidth={1.5} />
              {destacados.has(u.usuario) && (
                <text x={cx + r + 8} y={cy + 5} fontSize="14" fontWeight={600} fill={rj ? "#d70015" : NEGRO}
                      stroke="#fff" strokeWidth={4} paintOrder="stroke">{u.usuario}</text>
              )}
            </g>
          </Link>
        );
      })}
    </svg>
  );
}

const COLS = "grid-cols-[minmax(220px,1.3fr)_90px_160px_80px_80px_150px_minmax(200px,1.2fr)_16px]";

export default async function UsuariosPage({ searchParams }: { searchParams: SP }) {
  const us = await rpc<U[]>("app_usuarios", { f: filtroDe(searchParams) });
  const qs = qsDe(searchParams);
  const maxScore = Math.max(...us.map((u) => u.score_promedio ?? 0), 1);
  const enRiesgo = us.filter(riesgo).length;
  return (
    <>
      <PageHeader
        eyebrow="Riesgo por usuario"
        title={<>Quién se <span className="text-signal-gradient">sale</span> del patrón.</>}
        subtitle={`${fmt.int(enRiesgo)} de ${fmt.int(us.length)} usuarios piden atención.`}
      />

      <InView className="mb-24">
        <div className="tile p-6 md:p-10">
          <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
            <h2 className="text-[24px] font-semibold tracking-[-0.02em] text-tinta">Mapa de usuarios</h2>
            <div className="flex flex-wrap gap-5 text-[13px] text-gris">
              <span className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full bg-alerta" />Baja, genérico o prioridad alta</span>
              <span className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full border-[1.5px] border-tinta bg-white" />Sin pares comparables</span>
              <span>Tamaño = documentos</span>
            </div>
          </div>
          <div className="rounded-3xl bg-white p-4 shadow-tile md:p-6">
            <Mapa us={us} qs={qs} />
          </div>
        </div>
      </InView>

      <h2 className="display mb-6 text-[32px] leading-tight md:text-[40px]">Todos los usuarios</h2>
      <div className="overflow-x-auto rounded-4xl bg-white shadow-tile">
        <div className="min-w-[1080px]">
          <div className={`grid ${COLS} items-center gap-4 border-b border-black/[0.08] px-6 py-3.5 text-[13px] font-semibold text-gris`}>
            <span>Usuario</span><span className="text-right">Docs</span><span>Score medio</span><span className="text-right">Alta</span><span className="text-right">Reglas</span><span>Dist. a pares</span><span>Señales</span><span />
          </div>
          <ul className="divide-y divide-black/[0.06]">
            {us.map((u) => (
              <li key={u.usuario}>
                <Link href={`/usuarios/${encodeURIComponent(u.usuario)}${qs}`}
                      className={`group grid ${COLS} items-center gap-4 px-6 py-4 transition-colors hover:bg-gris-suave`}>
                  <div className="flex min-w-0 items-center gap-3">
                    <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-full text-[13px] font-semibold ${riesgo(u) ? "bg-alerta/10 text-alerta-texto" : "bg-black/[0.05] text-tinta"}`}>
                      {u.usuario.slice(0, 2).toUpperCase()}
                    </span>
                    <div className="min-w-0">
                      <div className="truncate text-[15px] font-medium text-tinta">{u.usuario}</div>
                      <div className="truncate text-[13px] text-gris">{u.area} · {u.tipo_usuario} · {fmt.pct(u.pct_manual, 0)} manual</div>
                    </div>
                  </div>
                  <span className="num text-right text-[15px] text-tinta">{fmt.int(u.docs)}</span>
                  <div className="flex items-center gap-3">
                    <div className="h-[5px] w-20 overflow-hidden rounded-full bg-black/[0.06]">
                      <div className="h-full rounded-full bg-tinta" style={{ width: `${(100 * (u.score_promedio ?? 0)) / maxScore}%` }} />
                    </div>
                    <span className="num text-[14px] text-gris">{fmt.dec1(u.score_promedio)}</span>
                  </div>
                  <span className={`num text-right text-[15px] ${u.docs_alta > 0 ? "font-semibold text-alerta-texto" : "text-gris-claro"}`}>{fmt.int(u.docs_alta)}</span>
                  <span className="num text-right text-[15px] text-tinta">{fmt.int(u.docs_reglas)}</span>
                  <div className="flex items-center gap-3">
                    {u.distancia_pares == null ? <span className="text-[13px] text-gris-claro">Sin pares</span> : (
                      <>
                        <div className="relative h-[5px] w-20 rounded-full bg-black/[0.06]">
                          <span className="absolute -top-[2.5px] h-2.5 w-2.5 rounded-full ring-2 ring-white"
                                style={{ left: `calc(${100 * u.distancia_pares}% - 5px)`, background: u.distancia_pares > 0.3 ? ROJO : NEGRO }} />
                        </div>
                        <span className="num text-[14px] text-gris">{fmt.dec2(u.distancia_pares)}</span>
                      </>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {u.estatus === "Baja" && <Tip content={`Baja: ${fmt.fecha(u.fecha_baja)} · ${u.despues_de_baja} docs después`}><span className="rounded-full bg-alerta/10 px-2.5 py-0.5 text-[12px] font-medium text-alerta-texto">Baja</span></Tip>}
                    {u.tipo_usuario === "Genérico" && <span className="rounded-full bg-alerta/10 px-2.5 py-0.5 text-[12px] font-medium text-alerta-texto">Genérico</span>}
                    {u.fin_semana_manual > 0 && <span className="rounded-full bg-ambar/15 px-2.5 py-0.5 text-[12px] font-medium text-ambar-texto">{u.fin_semana_manual} fin de semana</span>}
                    {u.combinaciones_exclusivas > 0 && <span className="rounded-full bg-black/[0.05] px-2.5 py-0.5 text-[12px] font-medium text-gris">{u.combinaciones_exclusivas} combos únicos</span>}
                  </div>
                  <ChevronRight className="h-4 w-4 text-gris-linea transition group-hover:translate-x-0.5 group-hover:text-gris" />
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </>
  );
}
