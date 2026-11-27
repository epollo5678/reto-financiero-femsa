"use client";

import {
  Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";
import { motion } from "framer-motion";
import { ESTADO, fmt, MESES, NEUTRO } from "@/lib/utils";

const axis = { stroke: "#5c5b57", fontSize: 10.5, tickLine: false, axisLine: false, fontFamily: "var(--font-geist-mono)" } as const;
const grid = <CartesianGrid stroke="rgba(255,255,255,0.05)" strokeDasharray="2 6" vertical={false} />;

function Box({ children }: { children: React.ReactNode }) {
  return <div className="glass rounded-xl border border-white/10 px-3.5 py-2.5 text-[12px] leading-relaxed shadow-2xl">{children}</div>;
}
const Linea = ({ c, t, v }: { c: string; t: string; v: string }) => (
  <div className="flex items-center gap-2"><span className="h-1.5 w-1.5 rounded-full" style={{ background: c }} /><span className="text-muted-foreground">{t}</span><b className="num ml-auto pl-4 font-medium">{v}</b></div>
);

/** Tendencia mensual: documentos en excepción y de prioridad alta (un solo eje: conteos). */
export function TendenciaMensual({ data }: { data: { mes: number; docs: number; docs_excepcion: number; docs_alta: number; monto_excepcion: number }[] }) {
  const d = data.map((x) => ({ ...x, m: MESES[x.mes] }));
  return (
    <ResponsiveContainer width="100%" height={260}>
      <AreaChart data={d} margin={{ top: 10, right: 6, left: -18, bottom: 0 }}>
        <defs>
          <linearGradient id="gExc" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#f2b544" stopOpacity={0.35} />
            <stop offset="100%" stopColor="#f2b544" stopOpacity={0} />
          </linearGradient>
          <linearGradient id="gAlta" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#ff5a36" stopOpacity={0.55} />
            <stop offset="100%" stopColor="#ff5a36" stopOpacity={0} />
          </linearGradient>
        </defs>
        {grid}
        <XAxis dataKey="m" {...axis} dy={8} />
        <YAxis {...axis} tickFormatter={(v) => fmt.int(v)} />
        <Tooltip cursor={{ stroke: "rgba(255,255,255,0.15)", strokeWidth: 1 }} content={({ active, payload, label }) =>
          active && payload?.length ? (
            <Box>
              <div className="eyebrow mb-1.5 text-[9.5px]">{label} 2026</div>
              <Linea c="#f2b544" t="En excepción" v={fmt.int(payload[0].payload.docs_excepcion)} />
              <Linea c="#ff5a36" t="Prioridad alta" v={fmt.int(payload[0].payload.docs_alta)} />
              <Linea c="#8b8a85" t="Monto" v={fmt.mxn(payload[0].payload.monto_excepcion)} />
            </Box>
          ) : null} />
        <Area type="monotone" dataKey="docs_excepcion" stroke="#f2b544" strokeWidth={1.5} fill="url(#gExc)" animationDuration={1600} />
        <Area type="monotone" dataKey="docs_alta" stroke="#ff5a36" strokeWidth={2} fill="url(#gAlta)" animationDuration={1800}
              dot={{ r: 2.5, fill: "#ff5a36", strokeWidth: 0 }} activeDot={{ r: 5, fill: "#ff5a36", stroke: "#08090b", strokeWidth: 2 }} />
      </AreaChart>
    </ResponsiveContainer>
  );
}

/** Barras horizontales hechas a mano (sociedades, reglas): más limpias que un gráfico para pocas categorías. */
export function BarrasLista({ data, valor = "int" }: {
  data: { id: string; nombre: React.ReactNode; valor: number; extra?: string; color?: string }[]; valor?: "int" | "mxn";
}) {
  const max = Math.max(...data.map((d) => d.valor), 1);
  return (
    <ul className="space-y-4">
      {data.map((d, i) => (
        <li key={d.id}>
          <div className="mb-1.5 flex items-baseline justify-between gap-3 text-[13px]">
            <span className="min-w-0 truncate">{d.nombre}</span>
            <span className="flex shrink-0 items-baseline gap-2">
              {d.extra && <span className="font-mono text-[10.5px] text-muted-foreground">{d.extra}</span>}
              <span className="num font-medium">{valor === "mxn" ? fmt.mxn(d.valor) : fmt.int(d.valor)}</span>
            </span>
          </div>
          <div className="h-[5px] overflow-hidden rounded-full bg-white/[0.04]">
            <motion.div className="h-full rounded-full" style={{ background: d.color ?? "#ece9e2", boxShadow: `0 0 14px ${(d.color ?? "#ece9e2")}66` }}
                        initial={{ width: 0 }} whileInView={{ width: `${(100 * d.valor) / max}%` }} viewport={{ once: true }}
                        transition={{ duration: 1.2, delay: i * 0.06, ease: [0.22, 1, 0.36, 1] }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

/** Línea mensual simple (usuario). */
export function LineaMensual({ data }: { data: { mes: number; docs: number; docs_excepcion: number }[] }) {
  const d = data.map((x) => ({ ...x, m: MESES[x.mes] }));
  return (
    <ResponsiveContainer width="100%" height={220}>
      <AreaChart data={d} margin={{ top: 8, right: 6, left: -18, bottom: 0 }}>
        <defs>
          <linearGradient id="gDocs" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#ece9e2" stopOpacity={0.18} />
            <stop offset="100%" stopColor="#ece9e2" stopOpacity={0} />
          </linearGradient>
        </defs>
        {grid}
        <XAxis dataKey="m" {...axis} dy={8} />
        <YAxis {...axis} />
        <Tooltip cursor={{ stroke: "rgba(255,255,255,0.15)" }} content={({ active, payload, label }) => active && payload?.length ? (
          <Box><div className="eyebrow mb-1.5 text-[9.5px]">{label}</div>
            <Linea c="#ece9e2" t="Documentos" v={fmt.int(payload[0].payload.docs)} />
            <Linea c="#ff5a36" t="En excepción" v={fmt.int(payload[0].payload.docs_excepcion)} /></Box>) : null} />
        <Area type="monotone" dataKey="docs" stroke="#ece9e2" strokeOpacity={0.6} strokeWidth={1.5} fill="url(#gDocs)" />
        <Area type="monotone" dataKey="docs_excepcion" stroke={ESTADO.critico} strokeWidth={2} fill="transparent" dot={{ r: 2.5, fill: ESTADO.critico, strokeWidth: 0 }} />
      </AreaChart>
    </ResponsiveContainer>
  );
}

/** Usuario vs sus pares: % de documentos que tocan cada cuenta (barras espejo). */
export function UsuarioVsPares({ data }: { data: { cuenta_desc: string; pct_usuario: number | null; pct_pares: number | null }[] }) {
  const d = data.slice(0, 12);
  const max = Math.max(...d.map((x) => Math.max(x.pct_usuario ?? 0, x.pct_pares ?? 0)), 1);
  return (
    <div>
      <div className="mb-4 grid grid-cols-[1fr_170px_1fr] items-center gap-3 font-mono text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
        <span className="text-right text-signal-soft">Este usuario</span><span />
        <span>Sus pares</span>
      </div>
      <ul className="space-y-2">
        {d.map((x, i) => {
          const u = x.pct_usuario ?? 0, p = x.pct_pares ?? 0;
          const raro = u > 0 && p < 1;
          return (
            <li key={x.cuenta_desc} className="grid grid-cols-[1fr_170px_1fr] items-center gap-3">
              <div className="flex h-3 justify-end">
                <motion.div className="h-full rounded-l-full" style={{ background: raro ? "#ff5a36" : "#ff8a6b", opacity: raro ? 1 : 0.55 }}
                            initial={{ width: 0 }} animate={{ width: `${(100 * u) / max}%` }} transition={{ duration: 1, delay: i * 0.04 }} />
              </div>
              <div className={`truncate text-center text-[11.5px] ${raro ? "text-signal-soft" : "text-foreground/80"}`} title={x.cuenta_desc}>{x.cuenta_desc}</div>
              <div className="flex h-3">
                <motion.div className="h-full rounded-r-full bg-white/30"
                            initial={{ width: 0 }} animate={{ width: `${(100 * p) / max}%` }} transition={{ duration: 1, delay: i * 0.04 }} />
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** Leaderboard del laboratorio: PR-AUC ± d.e. por método. */
export function PrAucBarras({ data }: { data: { nombre: string; pr_auc: number; pr_auc_sd: number; elegido: boolean; explicabilidad: number }[] }) {
  const max = Math.max(...data.map((d) => d.pr_auc + d.pr_auc_sd), 0.01);
  return (
    <ul className="space-y-2.5">
      {data.map((r, i) => {
        const color = r.elegido ? "#ff5a36" : r.nombre.startsWith("Reglas") ? "#5fe0a8" : NEUTRO;
        return (
          <li key={r.nombre} className="grid grid-cols-[210px_1fr_48px] items-center gap-4">
            <span className={`truncate text-[12.5px] ${r.elegido ? "text-foreground" : "text-muted-foreground"}`}>{r.nombre}</span>
            <div className="relative h-2.5">
              <motion.div className="absolute inset-y-0 left-0 rounded-full" style={{ background: color, boxShadow: r.elegido ? "0 0 20px #ff5a36aa" : undefined }}
                          initial={{ width: 0 }} whileInView={{ width: `${(100 * r.pr_auc) / max}%` }} viewport={{ once: true }}
                          transition={{ duration: 1.1, delay: i * 0.05, ease: [0.22, 1, 0.36, 1] }} />
              <div className="absolute top-1/2 h-px -translate-y-1/2 bg-white/40"
                   style={{ left: `${(100 * Math.max(0, r.pr_auc - r.pr_auc_sd)) / max}%`, width: `${(100 * 2 * r.pr_auc_sd) / max}%` }} />
            </div>
            <span className="num text-right font-mono text-[12px]">{fmt.dec2(r.pr_auc)}</span>
          </li>
        );
      })}
    </ul>
  );
}
