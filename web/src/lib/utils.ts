import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const nf0 = new Intl.NumberFormat("es-MX", { maximumFractionDigits: 0 });
const nf1 = new Intl.NumberFormat("es-MX", { maximumFractionDigits: 1, minimumFractionDigits: 1 });
const nf2 = new Intl.NumberFormat("es-MX", { maximumFractionDigits: 2, minimumFractionDigits: 2 });

export const fmt = {
  int: (v: number | null | undefined) => (v == null ? "—" : nf0.format(v)),
  dec1: (v: number | null | undefined) => (v == null ? "—" : nf1.format(v)),
  dec2: (v: number | null | undefined) => (v == null ? "—" : nf2.format(v)),
  pct: (v: number | null | undefined, d = 1) =>
    v == null ? "—" : `${new Intl.NumberFormat("es-MX", { maximumFractionDigits: d, minimumFractionDigits: d }).format(v)}%`,
  /** Monto en pesos con sufijo legible: $1.2 M, $340 k */
  mxn: (v: number | null | undefined) => {
    if (v == null) return "—";
    const a = Math.abs(v);
    if (a >= 1e9) return `$${nf2.format(v / 1e9)} mil M`;
    if (a >= 1e6) return `$${nf1.format(v / 1e6)} M`;
    if (a >= 1e3) return `$${nf0.format(v / 1e3)} k`;
    return `$${nf0.format(v)}`;
  },
  /** Monto completo con centavos */
  mxnFull: (v: number | null | undefined) => (v == null ? "—" : `$${nf2.format(v)}`),
  fecha: (v: string | null | undefined) => {
    if (!v) return "—";
    const d = new Date(v.length === 10 ? `${v}T12:00:00` : v);
    return d.toLocaleDateString("es-MX", { day: "2-digit", month: "short", year: "numeric" });
  },
  fechaHora: (v: string | null | undefined) =>
    v ? new Date(v).toLocaleString("es-MX", { dateStyle: "medium", timeStyle: "short" }) : "—",
};

export const MESES = ["", "Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"];

/** Paleta categórica validada (orden fijo, nunca ciclado). La misma que pipeline/viz.py. */
export const CATEGORICA = ["#2a78d6", "#eb6834", "#1baf7a", "#eda100", "#e87ba4", "#008300", "#6250d6", "#e34948"];
export const COLOR_PAIS: Record<string, string> = { México: CATEGORICA[0], Colombia: CATEGORICA[1], Guatemala: CATEGORICA[2] };
export const ESTADO = { bueno: "#0ca30c", alerta: "#fab219", serio: "#ec835a", critico: "#d03b3b" };
export const NEUTRO = "#b8b7b1";

export const GRUPO_LABEL: Record<string, string> = {
  EFECTIVO: "Efectivo", INGRESOS: "Ingresos", GASTOS: "Gastos", COSTO: "Costo", CLIENTES: "Clientes",
  INVENTARIOS: "Inventarios", ACTIVO_FIJO: "Activo fijo", INVERSIONES_PROCESO: "Inversiones en proceso",
  OTROS_ACTIVOS: "Otros activos", PASIVOS: "Pasivos", PROVEEDORES_FAR: "Proveedores FAR", IMPUESTOS: "Impuestos",
  PROVISIONES: "Provisiones", CAPITAL: "Capital",
};
