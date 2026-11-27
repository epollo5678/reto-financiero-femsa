"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useTransition } from "react";
import { motion } from "framer-motion";
import { BookOpenCheck, FlaskConical, Inbox, LayoutGrid, Sparkle, Users, Loader2, Orbit } from "lucide-react";
import { cn, MESES } from "@/lib/utils";
import { Tip } from "@/components/ui";
import { cambiarAuditor } from "@/app/actions";

const NAV = [
  { href: "/", label: "Resumen", icon: LayoutGrid },
  { href: "/grafo", label: "Grafo", icon: Orbit },
  { href: "/excepciones", label: "Bandeja", icon: Inbox },
  { href: "/reglas", label: "Reglas", icon: BookOpenCheck },
  { href: "/sugerencias", label: "Sugeridas", icon: Sparkle },
  { href: "/usuarios", label: "Usuarios", icon: Users },
  { href: "/laboratorio", label: "Laboratorio", icon: FlaskConical },
];

/** Marca: tres cuentas y una arista rara. */
export function Marca({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden>
      <line x1="8" y1="22" x2="16" y2="8" stroke="#ece9e2" strokeOpacity=".35" strokeWidth="1.2" />
      <line x1="16" y1="8" x2="24" y2="21" stroke="#ece9e2" strokeOpacity=".35" strokeWidth="1.2" />
      <line x1="8" y1="22" x2="24" y2="21" stroke="#ff5a36" strokeWidth="1.6" strokeDasharray="2.2 2" />
      <circle cx="16" cy="8" r="3.2" fill="#ece9e2" />
      <circle cx="8" cy="22" r="2.6" fill="#ece9e2" fillOpacity=".8" />
      <circle cx="24" cy="21" r="3.6" fill="#ff5a36" />
    </svg>
  );
}

function activo(path: string, href: string) {
  if (href === "/") return path === "/";
  if (href === "/excepciones") return path.startsWith("/excepciones") || path.startsWith("/documento") || path.startsWith("/cedula");
  return path.startsWith(href);
}

export function Sidebar({ pendientes }: { pendientes: number }) {
  const path = usePathname();
  const sp = useSearchParams();
  const keep = new URLSearchParams();
  ["pais", "sociedad", "desde", "hasta"].forEach((k) => sp.get(k) && keep.set(k, sp.get(k)!));
  const q = keep.toString() ? `?${keep}` : "";
  return (
    <aside className="fixed inset-y-0 left-0 z-40 flex w-[76px] flex-col items-center border-r border-white/[0.06] bg-ink/80 py-5 backdrop-blur-xl print:hidden">
      <Link href={`/${q}`} className="mb-8 grid h-10 w-10 place-items-center rounded-xl transition hover:bg-white/[0.05]" aria-label="LedgerGraph">
        <Marca className="h-7 w-7" />
      </Link>
      <nav className="flex flex-1 flex-col items-center gap-1.5">
        {NAV.map(({ href, label, icon: Icon }) => {
          const on = activo(path, href);
          return (
            <Tip key={href} side="right" content={label}>
              <Link
                href={`${href}${q}`}
                aria-label={label}
                className={cn(
                  "relative grid h-11 w-11 place-items-center rounded-xl transition-colors",
                  on ? "text-foreground" : "text-muted-foreground/70 hover:bg-white/[0.04] hover:text-foreground",
                )}
              >
                {on && (
                  <motion.span
                    layoutId="nav-activo"
                    className="absolute inset-0 rounded-xl border border-white/10 bg-white/[0.06]"
                    transition={{ type: "spring", stiffness: 380, damping: 32 }}
                  />
                )}
                <Icon className="relative h-[18px] w-[18px]" strokeWidth={1.6} />
                {href === "/sugerencias" && pendientes > 0 && (
                  <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-signal shadow-[0_0_10px_#ff5a36]" />
                )}
              </Link>
            </Tip>
          );
        })}
      </nav>
      <div className="eyebrow rotate-180 text-[9px] text-muted-foreground/50 [writing-mode:vertical-rl]">LedgerGraph · KOF · 2026</div>
    </aside>
  );
}

interface Catalogos {
  paises: string[];
  sociedades: { sociedad: string; sociedad_nombre: string; pais: string }[];
  auditores: { id: string; nombre: string; rol: string }[];
}

/** Selector con aspecto de "pastilla": muestra el valor elegido y abre el select nativo (accesible). */
function Pill({ value, onChange, label, children, activo }: {
  value: string; onChange: (v: string) => void; label: string; children: React.ReactNode; activo?: boolean;
}) {
  return (
    <label className={cn(
      "relative flex h-8 cursor-pointer items-center rounded-full border px-3.5 text-[12px] transition-colors",
      activo ? "border-white/20 bg-white/[0.07] text-foreground" : "border-white/[0.07] text-muted-foreground hover:border-white/15 hover:text-foreground",
    )}>
      <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value)} className="absolute inset-0 cursor-pointer opacity-0">
        {children}
      </select>
      <span className="pointer-events-none">{label}</span>
    </label>
  );
}

export function Filtros({ cat, auditor }: { cat: Catalogos & { usuarios?: { usuario: string }[] }; auditor: string }) {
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
  const periodo = desde || hasta;
  const aud = cat.auditores.find((a) => a.id === auditor);
  const iniciales = (aud?.nombre ?? "A").split(/\s+/).map((w) => w[0]).slice(0, 2).join("").toUpperCase();
  return (
    <div className="flex items-center gap-2">
      <span className="eyebrow mr-2 hidden text-[10px] text-muted-foreground/70 lg:inline">Alcance</span>
      <Pill label={pais || "Todos los países"} value={pais} onChange={(v) => set("pais", v)} activo={!!pais}>
        <option value="">Todos los países</option>
        {cat.paises.map((p) => <option key={p} value={p}>{p}</option>)}
      </Pill>
      <Pill label={soc ? `Sociedad ${soc}` : "Todas las sociedades"} value={soc} onChange={(v) => set("sociedad", v)} activo={!!soc}>
        <option value="">Todas las sociedades</option>
        {socs.map((s) => <option key={s.sociedad} value={s.sociedad}>{s.sociedad} · {s.pais}</option>)}
      </Pill>
      <Pill label={`${MESES[Number(desde) || 1]}`} value={desde} onChange={(v) => set("desde", v)} activo={!!desde}>
        <option value="">Desde ene</option>
        {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((m) => <option key={m} value={m}>Desde {MESES[m].toLowerCase()}</option>)}
      </Pill>
      <span className="text-muted-foreground/50">—</span>
      <Pill label={`${MESES[Number(hasta) || 9]} 2026`} value={hasta} onChange={(v) => set("hasta", v)} activo={!!hasta}>
        <option value="">Hasta sep</option>
        {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((m) => <option key={m} value={m}>Hasta {MESES[m].toLowerCase()}</option>)}
      </Pill>
      {mostrarUsuario && cat.usuarios && (
        <Pill label={usuario || "Todos los usuarios"} value={usuario} onChange={(v) => set("usuario", v)} activo={!!usuario}>
          <option value="">Todos los usuarios</option>
          {cat.usuarios.map((u) => <option key={u.usuario} value={u.usuario}>{u.usuario}</option>)}
        </Pill>
      )}
      {(pais || soc || periodo || usuario) && (
        <button
          onClick={() => start(() => router.replace(path, { scroll: false }))}
          className="ml-1 text-[11px] text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
        >
          limpiar
        </button>
      )}
      {pending && <Loader2 className="h-3.5 w-3.5 animate-spin text-signal" />}
      <div className="ml-auto">
        <label className="relative flex h-8 cursor-pointer items-center gap-2 rounded-full border border-white/[0.07] pl-1 pr-3 text-[12px] text-muted-foreground transition hover:border-white/15 hover:text-foreground">
          <select
            aria-label="Auditor activo"
            className="absolute inset-0 cursor-pointer opacity-0"
            value={auditor}
            onChange={(e) => start(() => cambiarAuditor(e.target.value))}
          >
            {cat.auditores.map((a) => <option key={a.id} value={a.id}>{a.nombre}</option>)}
          </select>
          <span className="grid h-6 w-6 place-items-center rounded-full bg-gradient-to-br from-[#ff8a6b] to-[#c2381c] font-mono text-[9.5px] font-semibold text-white">{iniciales}</span>
          <span className="pointer-events-none hidden md:inline">{aud?.nombre ?? "Auditor"}</span>
        </label>
      </div>
    </div>
  );
}

export function PageHeader({ title, subtitle, eyebrow, children }: { title: React.ReactNode; subtitle?: React.ReactNode; eyebrow?: string; children?: React.ReactNode }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
      className="mb-10 flex flex-wrap items-end justify-between gap-6"
    >
      <div>
        {eyebrow && <div className="eyebrow mb-3 flex items-center gap-2"><span className="h-px w-6 bg-signal" />{eyebrow}</div>}
        <h1 className="display text-[44px] leading-[1.02] md:text-[56px]">{title}</h1>
        {subtitle && <p className="mt-3 max-w-xl text-[14px] leading-relaxed text-muted-foreground">{subtitle}</p>}
      </div>
      {children}
    </motion.div>
  );
}
