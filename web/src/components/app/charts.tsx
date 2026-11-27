"use client";

import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { motion } from "framer-motion";
import { ESTADO, fmt, MESES } from "@/lib/utils";

const axis = { stroke: "#86868b", fontSize: 12, tickLine: false, axisLine: false } as const;
const grid = <CartesianGrid stroke="rgba(0,0,0,0.06)" vertical={false} />;

function Box({ children }: { children: React.ReactNode }) {
  return <div className="glass rounded-2xl border border-black/[0.06] px-4 py-3 text-[13px] leading-relaxed text-tinta shadow-flota">{children}</div>;
}
const Linea = ({ c, t, v }: { c: string; t: string; v: string }) => (
  <div className="flex items-center gap-2"><span className="h-2 w-2 rounded-full" style={{ background: c }} /><span className="text-gris">{t}</span><b className="num ml-auto pl-5 font-semibold">{v}</b></div>
);

/** Tendencia mensual: documentos en excepción y de prioridad alta (un solo eje: conteos). */
export function TendenciaMensual({ data }: { data: { mes: number; docs: number; docs_excepcion: number; docs_alta: number; monto_excepcion: number }[] }) {
  const d = data.map((x) => ({ ...x, m: MESES[x.mes] }));
  return (
    <ResponsiveContainer width="100%" height={280}>
      <AreaChart data={d} margin={{ top: 10, right: 6, left: -14, bottom: 0 }}>
        <defs>
          <linearGradient id="gExc" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#ff9f0a" stopOpacity={0.22} />
            <stop offset="100%" stopColor="#ff9f0a" stopOpacity={0} />
          </linearGradient>
          <linearGradient id="gAlta" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#ff3b30" stopOpacity={0.28} />
            <stop offset="100%" stopColor="#ff3b30" stopOpacity={0} />
          </linearGradient>
        </defs>
        {grid}
        <XAxis dataKey="m" {...axis} dy={8} />
        <YAxis {...axis} tickFormatter={(v) => fmt.int(v)} />
        <Tooltip cursor={{ stroke: "rgba(0,0,0,0.15)", strokeWidth: 1 }} content={({ active, payload, label }) =>
          active && payload?.length ? (
            <Box>
              <div className="mb-1.5 font-semibold">{label} 2026</div>
              <Linea c="#ff9f0a" t="En excepción" v={fmt.int(payload[0].payload.docs_excepcion)} />
              <Linea c="#ff3b30" t="Prioridad alta" v={fmt.int(payload[0].payload.docs_alta)} />
              <Linea c="#86868b" t="Monto" v={fmt.mxn(payload[0].payload.monto_excepcion)} />
            </Box>
          ) : null} />
        <Area type="monotone" dataKey="docs_excepcion" stroke="#ff9f0a" strokeWidth={2} fill="url(#gExc)" animationDuration={1600} />
        <Area type="monotone" dataKey="docs_alta" stroke="#ff3b30" strokeWidth={2.5} fill="url(#gAlta)" animationDuration={1800}
              dot={{ r: 3, fill: "#fff", stroke: "#ff3b30", strokeWidth: 2 }} activeDot={{ r: 6, fill: "#ff3b30", stroke: "#fff", strokeWidth: 2 }} />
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
    <ul className="space-y-5">
      {data.map((d, i) => (
        <li key={d.id}>
          <div className="mb-2 flex items-baseline justify-between gap-3 text-[15px]">
            <span className="min-w-0 truncate text-tinta">{d.nombre}</span>
            <span className="flex shrink-0 items-baseline gap-3">
              {d.extra && <span className="text-[13px] text-gris">{d.extra}</span>}
              <span className="num font-semibold text-tinta">{valor === "mxn" ? fmt.mxn(d.valor) : fmt.int(d.valor)}</span>
            </span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-black/[0.05]">
            <motion.div className="h-full rounded-full" style={{ background: d.color ?? "#1d1d1f" }}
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
    <ResponsiveContainer width="100%" height={240}>
      <AreaChart data={d} margin={{ top: 8, right: 6, left: -14, bottom: 0 }}>
        <defs>
          <linearGradient id="gDocs" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#0071e3" stopOpacity={0.18} />
            <stop offset="100%" stopColor="#0071e3" stopOpacity={0} />
          </linearGradient>
        </defs>
        {grid}
        <XAxis dataKey="m" {...axis} dy={8} />
        <YAxis {...axis} />
        <Tooltip cursor={{ stroke: "rgba(0,0,0,0.15)" }} content={({ active, payload, label }) => active && payload?.length ? (
          <Box><div className="mb-1.5 font-semibold">{label}</div>
            <Linea c="#0071e3" t="Documentos" v={fmt.int(payload[0].payload.docs)} />
            <Linea c="#ff3b30" t="En excepción" v={fmt.int(payload[0].payload.docs_excepcion)} /></Box>) : null} />
        <Area type="monotone" dataKey="docs" stroke="#0071e3" strokeWidth={2} fill="url(#gDocs)" />
        <Area type="monotone" dataKey="docs_excepcion" stroke={ESTADO.critico} strokeWidth={2.5} fill="transparent" dot={{ r: 3, fill: "#fff", stroke: ESTADO.critico, strokeWidth: 2 }} />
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
      <div className="mb-4 grid grid-cols-[1fr_180px_1fr] items-center gap-3 text-[13px] font-semibold">
        <span className="text-right text-alerta-texto">Este usuario</span><span />
        <span className="text-gris">Sus pares</span>
      </div>
      <ul className="space-y-2.5">
        {d.map((x, i) => {
          const u = x.pct_usuario ?? 0, p = x.pct_pares ?? 0;
          const raro = u > 0 && p < 1;
          return (
            <li key={x.cuenta_desc} className="grid grid-cols-[1fr_180px_1fr] items-center gap-3">
              <div className="flex h-3 justify-end">
                <motion.div className="h-full rounded-l-full" style={{ background: raro ? "#ff3b30" : "#ff9f8a" }}
                            initial={{ width: 0 }} animate={{ width: `${(100 * u) / max}%` }} transition={{ duration: 1, delay: i * 0.04 }} />
              </div>
              <div className={`truncate text-center text-[13px] ${raro ? "font-semibold text-alerta-texto" : "text-tinta"}`} title={x.cuenta_desc}>{x.cuenta_desc}</div>
              <div className="flex h-3">
                <motion.div className="h-full rounded-r-full bg-[#c7c7cc]"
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
    <ul className="space-y-3">
      {data.map((r, i) => {
        const color = r.elegido ? "#0071e3" : r.nombre.startsWith("Reglas") ? "#34c759" : "#d2d2d7";
        return (
          <li key={r.nombre} className="grid grid-cols-[220px_1fr_52px] items-center gap-4">
            <span className={`truncate text-[14px] ${r.elegido ? "font-semibold text-tinta" : "text-gris"}`}>{r.nombre}</span>
            <div className="relative h-3">
              <motion.div className="absolute inset-y-0 left-0 rounded-full" style={{ background: color }}
                          initial={{ width: 0 }} whileInView={{ width: `${(100 * r.pr_auc) / max}%` }} viewport={{ once: true }}
                          transition={{ duration: 1.1, delay: i * 0.05, ease: [0.22, 1, 0.36, 1] }} />
              <div className="absolute top-1/2 h-px -translate-y-1/2 bg-black/40"
                   style={{ left: `${(100 * Math.max(0, r.pr_auc - r.pr_auc_sd)) / max}%`, width: `${(100 * 2 * r.pr_auc_sd) / max}%` }} />
            </div>
            <span className={`num text-right text-[14px] ${r.elegido ? "font-semibold text-azul" : "text-tinta"}`}>{fmt.dec2(r.pr_auc)}</span>
          </li>
        );
      })}
    </ul>
  );
}
