"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { Download, Loader2, Search } from "lucide-react";
import { Button, Input, NativeSelect } from "@/components/ui";

export function BandejaControles({ reglas }: { reglas: { id: string; nombre: string }[] }) {
  const router = useRouter();
  const path = usePathname();
  const sp = useSearchParams();
  const [pending, start] = useTransition();
  const [texto, setTexto] = useState(sp.get("texto") ?? "");
  const set = (k: string, v: string) => {
    const p = new URLSearchParams(sp.toString());
    if (v) p.set(k, v);
    else p.delete(k);
    if (k !== "pagina") p.delete("pagina");
    start(() => router.replace(`${path}?${p}`, { scroll: false }));
  };
  useEffect(() => {
    const t = setTimeout(() => (texto !== (sp.get("texto") ?? "") ? set("texto", texto) : null), 400);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [texto]);
  const exportar = (formato: string) => {
    const p = new URLSearchParams(sp.toString());
    p.set("formato", formato);
    window.location.href = `/api/export?${p}`;
  };
  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="relative">
        <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
        <Input value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Documento o usuario…" className="w-52 pl-8" />
      </div>
      <NativeSelect value={sp.get("estado") ?? "pendiente"} onChange={(e) => set("estado", e.target.value)} aria-label="Estado de revisión">
        <option value="pendiente">Pendientes de revisar</option>
        <option value="a_investigar">Marcadas a investigar</option>
        <option value="esperada">Marcadas como esperadas</option>
        <option value="todos">Todas</option>
      </NativeSelect>
      <NativeSelect value={sp.get("regla") ?? ""} onChange={(e) => set("regla", e.target.value)} aria-label="Regla">
        <option value="">Todas las reglas</option>
        {reglas.map((r) => <option key={r.id} value={r.id}>{r.id} · {r.nombre}</option>)}
      </NativeSelect>
      <NativeSelect value={sp.get("prioridad") ?? ""} onChange={(e) => set("prioridad", e.target.value)} aria-label="Prioridad">
        <option value="">Alta + reglas</option>
        <option value="alta">Solo prioridad alta</option>
        <option value="media">Prioridad media</option>
      </NativeSelect>
      <NativeSelect value={`${sp.get("orden") ?? "score"}:${sp.get("dir") ?? "desc"}`} onChange={(e) => {
        const [o, d] = e.target.value.split(":");
        const p = new URLSearchParams(sp.toString()); p.set("orden", o); p.set("dir", d); p.delete("pagina");
        start(() => router.replace(`${path}?${p}`, { scroll: false }));
      }} aria-label="Orden">
        <option value="score:desc">Mayor score primero</option>
        <option value="monto:desc">Mayor monto primero</option>
        <option value="reglas:desc">Más reglas violadas</option>
        <option value="fecha:desc">Más recientes</option>
        <option value="fecha:asc">Más antiguas</option>
      </NativeSelect>
      {pending && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />}
      <div className="ml-auto flex gap-2">
        <Button variant="outline" size="sm" onClick={() => exportar("xlsx")}><Download />Excel</Button>
        <Button variant="outline" size="sm" onClick={() => exportar("csv")}><Download />CSV</Button>
      </div>
    </div>
  );
}

export function Paginacion({ pagina, total, tam }: { pagina: number; total: number; tam: number }) {
  const router = useRouter();
  const path = usePathname();
  const sp = useSearchParams();
  const paginas = Math.max(1, Math.ceil(total / tam));
  const ir = (p: number) => {
    const q = new URLSearchParams(sp.toString());
    q.set("pagina", String(p));
    router.replace(`${path}?${q}`);
  };
  return (
    <div className="flex items-center justify-between px-5 py-3 text-[13px] text-muted-foreground">
      <span>Página {pagina} de {paginas} · {total.toLocaleString("es-MX")} documentos</span>
      <div className="flex gap-2">
        <Button variant="outline" size="sm" disabled={pagina <= 1} onClick={() => ir(pagina - 1)}>Anterior</Button>
        <Button variant="outline" size="sm" disabled={pagina >= paginas} onClick={() => ir(pagina + 1)}>Siguiente</Button>
      </div>
    </div>
  );
}
