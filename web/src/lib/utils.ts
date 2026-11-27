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

/** Paleta categórica estilo Apple para fondo blanco (orden fijo, nunca ciclada).
 *  El rojo de alerta (#ff3b30) se reserva para lo que pide atención. */
export const CATEGORICA = ["#0071e3", "#ff9f0a", "#34c759", "#bf5af2", "#ff2d55", "#30b0c7", "#5856d6", "#a2845e"];
export const COLOR_PAIS: Record<string, string> = { México: "#0071e3", Colombia: "#bf5af2", Guatemala: "#30b0c7" };
export const ESTADO = { bueno: "#34c759", alerta: "#ff9f0a", serio: "#ff6a00", critico: "#ff3b30" };
export const NEUTRO = "#d2d2d7";
export const colorPais = (p: string) => COLOR_PAIS[p] ?? NEUTRO;
export const TINTA = { texto: "#1d1d1f", suave: "#6e6e73", linea: "#d2d2d7", fondo: "#ffffff" };

export const GRUPO_LABEL: Record<string, string> = {
  EFECTIVO: "Efectivo", INGRESOS: "Ingresos", GASTOS: "Gastos", COSTO: "Costo", CLIENTES: "Clientes",
  INVENTARIOS: "Inventarios", ACTIVO_FIJO: "Activo fijo", INVERSIONES_PROCESO: "Inversiones en proceso",
  OTROS_ACTIVOS: "Otros activos", PASIVOS: "Pasivos", PROVEEDORES_FAR: "Proveedores FAR", IMPUESTOS: "Impuestos",
  PROVISIONES: "Provisiones", CAPITAL: "Capital",
};
