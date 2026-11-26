"use client";

import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Legend, Line, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";
import { CATEGORICA, COLOR_PAIS, ESTADO, fmt, MESES, NEUTRO } from "@/lib/utils";

const axis = { stroke: "#9a9a94", fontSize: 11, tickLine: false, axisLine: false } as const;
const grid = <CartesianGrid stroke="#e6e5e0" strokeDasharray="0" vertical={false} />;

function Box({ children }: { children: React.ReactNode }) {
  return <div className="rounded-md border bg-card px-3 py-2 text-xs shadow-md">{children}</div>;
}

/** Tendencia mensual: documentos en excepción (barras) y docs de prioridad alta (línea) — un solo eje (conteos). */
export function TendenciaMensual({ data }: { data: { mes: number; docs: number; docs_excepcion: number; docs_alta: number; monto_excepcion: number }[] }) {
  const d = data.map((x) => ({ ...x, m: MESES[x.mes] }));
  return (
    <ResponsiveContainer width="100%" height={230}>
      <BarChart data={d} margin={{ top: 8, right: 8, left: -12, bottom: 0 }} barCategoryGap="30%">
        {grid}
        <XAxis dataKey="m" {...axis} />
        <YAxis {...axis} tickFormatter={(v) => fmt.int(v)} />
        <Tooltip cursor={{ fill: "rgba(0,0,0,0.04)" }} content={({ active, payload, label }) =>
          active && payload?.length ? (
            <Box>
              <div className="mb-1 font-medium">{label}</div>
              <div>En excepción: <b className="num">{fmt.int(payload[0].payload.docs_excepcion)}</b> de {fmt.int(payload[0].payload.docs)}</div>
              <div>Prioridad alta: <b className="num">{fmt.int(payload[0].payload.docs_alta)}</b></div>
              <div>Monto en excepción: <b className="num">{fmt.mxn(payload[0].payload.monto_excepcion)}</b></div>
            </Box>
          ) : null} />
        <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 12 }} />
        <Bar dataKey="docs_excepcion" name="Documentos en excepción" fill={CATEGORICA[0]} radius={[4, 4, 0, 0]} />
        <Bar dataKey="docs_alta" name="Prioridad alta" fill={ESTADO.critico} radius={[4, 4, 0, 0]} />
      </BarChart>
    </ResponsiveContainer>
  );
}

/** Excepciones por sociedad (barras horizontales coloreadas por país). */
export function PorSociedad({ data }: { data: { pais: string; sociedad: string; docs_excepcion: number; docs: number; pct_excepcion: number; monto_excepcion: number }[] }) {
  return (
    <ResponsiveContainer width="100%" height={Math.max(140, data.length * 46)}>
      <BarChart data={data} layout="vertical" margin={{ top: 0, right: 40, left: 8, bottom: 0 }} barCategoryGap="28%">
        <XAxis type="number" hide />
        <YAxis type="category" dataKey="sociedad" {...axis} width={80} tickFormatter={(s) => {
          const r = data.find((x) => x.sociedad === s); return `${s} · ${r?.pais.slice(0, 3)}`; }} />
        <Tooltip cursor={{ fill: "rgba(0,0,0,0.04)" }} content={({ active, payload }) =>
          active && payload?.length ? (
            <Box>
              <div className="mb-1 font-medium">{payload[0].payload.sociedad} · {payload[0].payload.pais}</div>
              <div><b className="num">{fmt.int(payload[0].payload.docs_excepcion)}</b> en excepción de {fmt.int(payload[0].payload.docs)} ({fmt.pct(payload[0].payload.pct_excepcion, 2)})</div>
              <div>Monto: <b className="num">{fmt.mxn(payload[0].payload.monto_excepcion)}</b></div>
            </Box>
          ) : null} />
        <Bar dataKey="docs_excepcion" radius={[0, 4, 4, 0]} label={{ position: "right", fontSize: 11, fill: "#52514e", formatter: (v: unknown) => fmt.int(Number(v)) }}>
          {data.map((r) => <Cell key={r.sociedad} fill={COLOR_PAIS[r.pais] ?? NEUTRO} />)}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}

/** Barras horizontales simples (regla → documentos). */
export function BarrasH({ data, color = CATEGORICA[0], valueLabel = "docs" }: { data: { nombre: string; valor: number; extra?: string }[]; color?: string; valueLabel?: string }) {
  return (
    <ResponsiveContainer width="100%" height={Math.max(120, data.length * 34)}>
      <BarChart data={data} layout="vertical" margin={{ top: 0, right: 44, left: 8, bottom: 0 }} barCategoryGap="26%">
        <XAxis type="number" hide />
        <YAxis type="category" dataKey="nombre" {...axis} width={210} />
        <Tooltip cursor={{ fill: "rgba(0,0,0,0.04)" }} content={({ active, payload }) =>
          active && payload?.length ? <Box><div className="font-medium">{payload[0].payload.nombre}</div><div><b className="num">{fmt.int(payload[0].payload.valor)}</b> {valueLabel}{payload[0].payload.extra ? ` · ${payload[0].payload.extra}` : ""}</div></Box> : null} />
        <Bar dataKey="valor" fill={color} radius={[0, 4, 4, 0]} label={{ position: "right", fontSize: 11, fill: "#52514e", formatter: (v: unknown) => fmt.int(Number(v)) }} />
      </BarChart>
    </ResponsiveContainer>
  );
}

/** Línea mensual simple (usuario). */
export function LineaMensual({ data }: { data: { mes: number; docs: number; docs_excepcion: number }[] }) {
  const d = data.map((x) => ({ ...x, m: MESES[x.mes] }));
  return (
    <ResponsiveContainer width="100%" height={200}>
      <AreaChart data={d} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
        {grid}
        <XAxis dataKey="m" {...axis} />
        <YAxis {...axis} />
        <Tooltip content={({ active, payload, label }) => active && payload?.length ? (
          <Box><div className="font-medium">{label}</div><div>Documentos: <b>{fmt.int(payload[0].payload.docs)}</b></div><div>En excepción: <b>{fmt.int(payload[0].payload.docs_excepcion)}</b></div></Box>) : null} />
        <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 12 }} />
        <Area type="monotone" dataKey="docs" name="Documentos" stroke={CATEGORICA[0]} fill={CATEGORICA[0]} fillOpacity={0.12} strokeWidth={2} />
        <Line type="monotone" dataKey="docs_excepcion" name="En excepción" stroke={ESTADO.critico} strokeWidth={2} dot={{ r: 3 }} />
      </AreaChart>
    </ResponsiveContainer>
  );
}

/** Usuario vs sus pares: % de documentos que tocan cada cuenta. */
export function UsuarioVsPares({ data }: { data: { cuenta_desc: string; pct_usuario: number | null; pct_pares: number | null }[] }) {
  const d = data.slice(0, 12).map((x) => ({ nombre: x.cuenta_desc, usuario: x.pct_usuario ?? 0, pares: x.pct_pares ?? 0 }));
  return (
    <ResponsiveContainer width="100%" height={Math.max(160, d.length * 38)}>
      <BarChart data={d} layout="vertical" margin={{ top: 0, right: 24, left: 8, bottom: 0 }} barGap={2} barCategoryGap="24%">
        <XAxis type="number" {...axis} tickFormatter={(v) => `${v}%`} />
        <YAxis type="category" dataKey="nombre" {...axis} width={200} />
        <Tooltip cursor={{ fill: "rgba(0,0,0,0.04)" }} content={({ active, payload }) => active && payload?.length ? (
          <Box><div className="mb-1 font-medium">{payload[0].payload.nombre}</div>
            <div>Este usuario: <b>{fmt.pct(payload[0].payload.usuario)}</b> de sus documentos</div>
            <div>Sus pares: <b>{fmt.pct(payload[0].payload.pares)}</b> en promedio</div></Box>) : null} />
        <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 12 }} />
        <Bar dataKey="usuario" name="Este usuario" fill={ESTADO.critico} radius={[0, 4, 4, 0]} />
        <Bar dataKey="pares" name="Promedio de sus pares (misma área)" fill={CATEGORICA[0]} radius={[0, 4, 4, 0]} />
      </BarChart>
    </ResponsiveContainer>
  );
}

/** Leaderboard del laboratorio: PR-AUC ± d.e. por método. */
export function PrAucBarras({ data }: { data: { nombre: string; pr_auc: number; pr_auc_sd: number; elegido: boolean; explicabilidad: number }[] }) {
  return (
    <ResponsiveContainer width="100%" height={Math.max(200, data.length * 30)}>
      <BarChart data={data} layout="vertical" margin={{ top: 0, right: 64, left: 8, bottom: 0 }} barCategoryGap="22%">
        <XAxis type="number" {...axis} domain={[0, "auto"]} />
        <YAxis type="category" dataKey="nombre" {...axis} width={230} />
        <Tooltip cursor={{ fill: "rgba(0,0,0,0.04)" }} content={({ active, payload }) => active && payload?.length ? (
          <Box><div className="font-medium">{payload[0].payload.nombre}</div>
            <div>PR-AUC <b>{fmt.dec2(payload[0].payload.pr_auc)}</b> ± {fmt.dec2(payload[0].payload.pr_auc_sd)}</div>
            <div>Explicabilidad {payload[0].payload.explicabilidad}/5</div></Box>) : null} />
        <Bar dataKey="pr_auc" radius={[0, 4, 4, 0]} label={{ position: "right", fontSize: 11, fill: "#52514e", formatter: (v: unknown) => fmt.dec2(Number(v)) }}>
          {data.map((r) => <Cell key={r.nombre} fill={r.elegido ? CATEGORICA[0] : r.nombre.startsWith("Reglas") ? "#008300" : NEUTRO} />)}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}

