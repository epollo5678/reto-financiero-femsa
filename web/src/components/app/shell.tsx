"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useTransition } from "react";
import {
  BarChart3, BookOpenCheck, FlaskConical, Inbox, LayoutDashboard, Lightbulb, Network, Users, Loader2,
} from "lucide-react";
import { cn, MESES } from "@/lib/utils";
import { NativeSelect } from "@/components/ui";
import { cambiarAuditor } from "@/app/actions";

const NAV = [
  { href: "/", label: "Resumen ejecutivo", icon: LayoutDashboard },
  { href: "/grafo", label: "Explorador del grafo", icon: Network },
  { href: "/excepciones", label: "Bandeja de excepciones", icon: Inbox },
  { href: "/reglas", label: "Constructor de reglas", icon: BookOpenCheck },
  { href: "/sugerencias", label: "Reglas sugeridas", icon: Lightbulb },
  { href: "/usuarios", label: "Riesgo por usuario", icon: Users },
  { href: "/laboratorio", label: "Laboratorio de modelos", icon: FlaskConical },
];

export function Sidebar({ pendientes }: { pendientes: number }) {
  const path = usePathname();
  const sp = useSearchParams();
  const keep = new URLSearchParams();
  ["pais", "sociedad", "desde", "hasta"].forEach((k) => sp.get(k) && keep.set(k, sp.get(k)!));
  const q = keep.toString() ? `?${keep}` : "";
  return (
    <aside className="fixed inset-y-0 left-0 z-30 flex w-60 flex-col bg-sidebar text-sidebar-foreground print:hidden">
      <div className="flex items-center gap-2.5 px-5 pb-5 pt-6">
        <div className="grid h-8 w-8 place-items-center rounded-md bg-primary">
          <BarChart3 className="h-4 w-4 text-white" />
        </div>
        <div>
          <div className="text-[15px] font-semibold tracking-tight">LedgerGraph</div>
          <div className="text-[11px] text-sidebar-muted">Auditoría Interna · KOF</div>
        </div>
      </div>
      <nav className="flex-1 space-y-0.5 px-3">
        {NAV.map(({ href, label, icon: Icon }) => {
          const active = href === "/" ? path === "/" : path.startsWith(href) || (href === "/excepciones" && path.startsWith("/documento"));
          return (
            <Link
              key={href}
              href={`${href}${q}`}
              className={cn(
                "flex items-center gap-2.5 rounded-md px-3 py-2 text-[13px] transition-colors",
                active ? "bg-white/10 font-medium text-white" : "text-sidebar-muted hover:bg-white/5 hover:text-white",
              )}
            >
              <Icon className="h-4 w-4" />
              <span className="flex-1">{label}</span>
              {href === "/sugerencias" && pendientes > 0 && (
                <span className="rounded-full bg-primary px-1.5 text-[10px] font-semibold text-white">{pendientes}</span>
              )}
            </Link>
          );
        })}
      </nav>
      <div className="border-t border-white/10 px-5 py-4 text-[11px] leading-relaxed text-sidebar-muted">
        Universo completo · ene–sep 2026
        <br />
        Datos sintéticos con formato SAP
      </div>
    </aside>
  );
}

interface Catalogos {
  paises: string[];
  sociedades: { sociedad: string; sociedad_nombre: string; pais: string }[];
  auditores: { id: string; nombre: string; rol: string }[];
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
  const socs = cat.sociedades.filter((s) => !pais || s.pais === pais);
  return (
    <div className="flex flex-wrap items-center gap-2">
      <NativeSelect value={pais} onChange={(e) => set("pais", e.target.value)} aria-label="País">
        <option value="">Todos los países</option>
        {cat.paises.map((p) => <option key={p} value={p}>{p}</option>)}
      </NativeSelect>
      <NativeSelect value={sp.get("sociedad") ?? ""} onChange={(e) => set("sociedad", e.target.value)} aria-label="Sociedad">
        <option value="">Todas las sociedades</option>
        {socs.map((s) => <option key={s.sociedad} value={s.sociedad}>{s.sociedad} · {s.pais}</option>)}
      </NativeSelect>
      <NativeSelect value={sp.get("desde") ?? ""} onChange={(e) => set("desde", e.target.value)} aria-label="Desde">
        <option value="">Desde ene</option>
        {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((m) => <option key={m} value={m}>Desde {MESES[m].toLowerCase()}</option>)}
      </NativeSelect>
      <NativeSelect value={sp.get("hasta") ?? ""} onChange={(e) => set("hasta", e.target.value)} aria-label="Hasta">
        <option value="">Hasta sep</option>
        {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((m) => <option key={m} value={m}>Hasta {MESES[m].toLowerCase()}</option>)}
      </NativeSelect>
      {mostrarUsuario && cat.usuarios && (
        <NativeSelect value={sp.get("usuario") ?? ""} onChange={(e) => set("usuario", e.target.value)} aria-label="Usuario">
          <option value="">Todos los usuarios</option>
          {cat.usuarios.map((u) => <option key={u.usuario} value={u.usuario}>{u.usuario}</option>)}
        </NativeSelect>
      )}
      {pending && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />}
      <div className="ml-auto flex items-center gap-2 text-xs text-muted-foreground">
        Auditor:
        <NativeSelect
          className="h-8 text-xs"
          value={auditor}
          onChange={(e) => start(() => cambiarAuditor(e.target.value))}
          aria-label="Auditor activo"
        >
          {cat.auditores.map((a) => <option key={a.id} value={a.id}>{a.nombre}</option>)}
        </NativeSelect>
      </div>
    </div>
  );
}

export function PageHeader({ title, subtitle, children }: { title: string; subtitle?: string; children?: React.ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">{title}</h1>
        {subtitle && <p className="mt-0.5 max-w-3xl text-[13px] text-muted-foreground">{subtitle}</p>}
      </div>
      {children}
    </div>
  );
}
