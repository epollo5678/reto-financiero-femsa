"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useTransition } from "react";
import { motion } from "framer-motion";
import { ChevronDown, Loader2 } from "lucide-react";
import { cn, MESES } from "@/lib/utils";
import { cambiarAuditor } from "@/app/actions";

/** Altura total del encabezado fijo (barra de navegación 48 px + barra de alcance 52 px + bordes). */
export const ALTO_ENCABEZADO = 102;

const NAV = [
  { href: "/", label: "Resumen" },
  { href: "/grafo", label: "Grafo" },
  { href: "/excepciones", label: "Bandeja" },
  { href: "/reglas", label: "Reglas" },
  { href: "/sugerencias", label: "Sugeridas" },
  { href: "/usuarios", label: "Usuarios" },
  { href: "/laboratorio", label: "Laboratorio" },
];

const TITULOS: Record<string, string> = {
  "/": "Resumen ejecutivo", "/grafo": "Grafo contable", "/excepciones": "Bandeja de excepciones", "/documento": "Documento",
  "/reglas": "Constructor de reglas", "/sugerencias": "Reglas sugeridas", "/usuarios": "Riesgo por usuario",
  "/laboratorio": "Laboratorio de modelos", "/cedula": "Cédula",
};

/** Marca: tres cuentas y una arista rara. */
export function Marca({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden>
      <line x1="8" y1="22" x2="16" y2="8" stroke="#1d1d1f" strokeOpacity=".35" strokeWidth="1.6" />
      <line x1="16" y1="8" x2="24" y2="21" stroke="#1d1d1f" strokeOpacity=".35" strokeWidth="1.6" />
      <line x1="8" y1="22" x2="24" y2="21" stroke="#ff3b30" strokeWidth="1.8" strokeDasharray="2.4 2" />
      <circle cx="16" cy="8" r="3.4" fill="#1d1d1f" />
      <circle cx="8" cy="22" r="2.8" fill="#1d1d1f" />
      <circle cx="24" cy="21" r="3.8" fill="#ff3b30" />
    </svg>
  );
}

function activo(path: string, href: string) {
  if (href === "/") return path === "/";
  if (href === "/excepciones") return path.startsWith("/excepciones") || path.startsWith("/documento") || path.startsWith("/cedula");
  return path.startsWith(href);
}

/** Barra superior translúcida, como la de apple.com. */
export function Navegacion({ pendientes, auditores, auditor }: {
  pendientes: number; auditores: { id: string; nombre: string }[]; auditor: string;
}) {
  const path = usePathname();
  const sp = useSearchParams();
  const [pending, start] = useTransition();
  const keep = new URLSearchParams();
  ["pais", "sociedad", "desde", "hasta"].forEach((k) => sp.get(k) && keep.set(k, sp.get(k)!));
  const q = keep.toString() ? `?${keep}` : "";
  const aud = auditores.find((a) => a.id === auditor);
  const iniciales = (aud?.nombre ?? "A").replace(/\(.*?\)/g, "").split(/\s+/).filter(Boolean).map((w) => w[0]).slice(0, 2).join("").toUpperCase();
  return (
    <div className="glass border-b border-black/[0.08]">
      <nav className="mx-auto flex h-12 max-w-[1240px] items-center gap-8 px-8">
        <Link href={`/${q}`} className="flex items-center gap-2" aria-label="LedgerGraph, inicio">
          <Marca className="h-[22px] w-[22px]" />
          <span className="text-[15px] font-semibold tracking-[-0.02em] text-tinta">LedgerGraph</span>
        </Link>
        <div className="flex flex-1 items-center justify-center gap-1">
          {NAV.map(({ href, label }) => {
            const on = activo(path, href);
            return (
              <Link key={href} href={`${href}${q}`}
                    className={cn("relative rounded-full px-3.5 py-1.5 text-[13px] transition-colors",
                      on ? "font-medium text-tinta" : "text-tinta/70 hover:text-tinta")}>
                {on && <motion.span layoutId="nav-activo" className="absolute inset-0 rounded-full bg-black/[0.06]" transition={{ type: "spring", stiffness: 420, damping: 36 }} />}
                <span className="relative">{label}</span>
                {href === "/sugerencias" && pendientes > 0 && (
                  <span className="relative ml-1.5 inline-grid h-[17px] min-w-[17px] place-items-center rounded-full bg-alerta px-1 text-[10.5px] font-semibold text-white">{pendientes}</span>
                )}
              </Link>
            );
          })}
        </div>
        <label className="relative flex cursor-pointer items-center gap-2 rounded-full py-1 pl-1 pr-2.5 text-[13px] text-tinta/80 transition hover:bg-black/[0.05]">
          <select aria-label="Auditor activo" className="absolute inset-0 cursor-pointer opacity-0" value={auditor}
                  onChange={(e) => start(() => cambiarAuditor(e.target.value))}>
            {auditores.map((a) => <option key={a.id} value={a.id}>{a.nombre}</option>)}
          </select>
          <span className="grid h-7 w-7 place-items-center rounded-full bg-gradient-to-br from-[#0071e3] to-[#5e5ce6] text-[11px] font-semibold text-white">{iniciales}</span>
          <span className="pointer-events-none hidden lg:inline">{aud?.nombre ?? "Auditor"}</span>
          {pending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ChevronDown className="h-3.5 w-3.5 text-gris-claro" />}
        </label>
      </nav>
    </div>
  );
}

interface Catalogos {
  paises: string[];
  sociedades: { sociedad: string; sociedad_nombre: string; pais: string }[];
}

/** Selector con aspecto de "pastilla": muestra el valor y abre el select nativo (accesible con teclado). */
function Pill({ value, onChange, label, children, on }: {
  value: string; onChange: (v: string) => void; label: string; children: React.ReactNode; on?: boolean;
}) {
  return (
    <label className={cn(
      "relative flex h-8 cursor-pointer items-center gap-1.5 rounded-full px-3.5 text-[13px] transition-colors",
      on ? "bg-tinta text-white" : "bg-black/[0.04] text-tinta hover:bg-black/[0.07]",
    )}>
      <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value)} className="absolute inset-0 cursor-pointer opacity-0">
        {children}
      </select>
      <span className="pointer-events-none">{label}</span>
      <ChevronDown className={cn("pointer-events-none h-3.5 w-3.5", on ? "text-white/70" : "text-gris-claro")} />
    </label>
  );
}

/** Barra de alcance (país, sociedad, periodo): como la sub-navegación de producto de apple.com. */
export function Filtros({ cat }: { cat: Catalogos & { usuarios?: { usuario: string }[] } }) {
  const router = useRouter();
  const path = usePathname();
  const mostrarUsuario = path.startsWith("/grafo");
  const sp = useSearchParams();
  const [pending, start] = useTransition();
  const set = (k: string, v: string) => {
    const p = new URLSearchParams(sp.toString());
    if (v) p.set(k, v);
    else p.delete(k);
    if (k === "pais") p.delete("sociedad");
    p.delete("pagina");
    start(() => router.replace(`${path}?${p}`, { scroll: false }));
  };
  const pais = sp.get("pais") ?? "";
  const soc = sp.get("sociedad") ?? "";
  const desde = sp.get("desde") ?? "";
  const hasta = sp.get("hasta") ?? "";
  const usuario = sp.get("usuario") ?? "";
  const socs = cat.sociedades.filter((s) => !pais || s.pais === pais);
  const titulo = Object.entries(TITULOS).filter(([k]) => (k === "/" ? path === "/" : path.startsWith(k))).map(([, v]) => v)[0] ?? "";
  return (
    <div className="glass border-b border-black/[0.08]">
      <div className="mx-auto flex h-[52px] max-w-[1240px] items-center gap-2 px-8">
        <span className="mr-auto text-[19px] font-semibold tracking-[-0.025em] text-tinta">{titulo}</span>
        {pending && <Loader2 className="mr-1 h-4 w-4 animate-spin text-azul" />}
        <Pill label={pais || "Todos los países"} value={pais} onChange={(v) => set("pais", v)} on={!!pais}>
          <option value="">Todos los países</option>
          {cat.paises.map((p) => <option key={p} value={p}>{p}</option>)}
        </Pill>
        <Pill label={soc ? `Sociedad ${soc}` : "Todas las sociedades"} value={soc} onChange={(v) => set("sociedad", v)} on={!!soc}>
          <option value="">Todas las sociedades</option>
          {socs.map((s) => <option key={s.sociedad} value={s.sociedad}>{s.sociedad} · {s.pais}</option>)}
        </Pill>
        <Pill label={`Desde ${MESES[Number(desde) || 1].toLowerCase()}`} value={desde} onChange={(v) => set("desde", v)} on={!!desde}>
          <option value="">Desde ene</option>
          {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((m) => <option key={m} value={m}>Desde {MESES[m].toLowerCase()}</option>)}
        </Pill>
        <Pill label={`Hasta ${MESES[Number(hasta) || 9].toLowerCase()}`} value={hasta} onChange={(v) => set("hasta", v)} on={!!hasta}>
          <option value="">Hasta sep</option>
          {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((m) => <option key={m} value={m}>Hasta {MESES[m].toLowerCase()}</option>)}
        </Pill>
        {mostrarUsuario && cat.usuarios && (
          <Pill label={usuario || "Todos los usuarios"} value={usuario} onChange={(v) => set("usuario", v)} on={!!usuario}>
            <option value="">Todos los usuarios</option>
            {cat.usuarios.map((u) => <option key={u.usuario} value={u.usuario}>{u.usuario}</option>)}
          </Pill>
        )}
        {(pais || soc || desde || hasta || usuario) && (
          <button onClick={() => start(() => router.replace(path, { scroll: false }))} className="ml-1 text-[13px] text-azul-texto hover:underline">
            Limpiar
          </button>
        )}
      </div>
    </div>
  );
}

/** Encabezado de página: titular grande, centrado o a la izquierda, con poco texto. */
export function PageHeader({ title, subtitle, eyebrow, children, centrado }: {
  title: React.ReactNode; subtitle?: React.ReactNode; eyebrow?: string; children?: React.ReactNode; centrado?: boolean;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
      className={cn("mb-14 flex flex-wrap items-end justify-between gap-8", centrado && "flex-col items-center text-center")}
    >
      <div className={cn(centrado && "mx-auto")}>
        {eyebrow && <div className="mb-3 text-[17px] font-semibold tracking-[-0.02em] text-alerta">{eyebrow}</div>}
        <h1 className="display text-[48px] leading-[1.05] md:text-[56px]">{title}</h1>
        {subtitle && <p className={cn("mt-4 max-w-2xl text-[19px] leading-[1.45] tracking-[-0.015em] text-gris", centrado && "mx-auto")}>{subtitle}</p>}
      </div>
      {children}
    </motion.div>
  );
}
