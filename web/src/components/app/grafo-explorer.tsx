"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import Link from "next/link";
import Graph from "graphology";
import type Sigma from "sigma";
import { Loader2, Search, X } from "lucide-react";
import { Badge, Button, Card, Input } from "@/components/ui";
import { CATEGORICA, ESTADO, fmt, GRUPO_LABEL } from "@/lib/utils";
import { documentosDeGrafo } from "@/app/actions";
import { Prioridad, Reglas } from "@/components/app/common";

export interface Nodo { id: string; label: string; grupo: string; rubro: string; comunidad: number; docs: number; docs_global: number; pagerank: number; intermediacion: number; participacion: number; x: number; y: number }
export interface Arista { source: string; target: string; docs: number; docs_global: number; rara: boolean; pmi: number }
export interface Comunidad { comunidad: number; nombre: string; n_cuentas: number; documentos: number; monto_mxn: number }
interface DocsResp { total: number; monto: number; usuarios: { usuario: string; n: number }[]; documentos: { doc_id: string; fecha_contable: string; usuario: string; pais: string; sociedad: string; tipo_doc: string; monto_mxn: number; score: number; prioridad: string; n_reglas: number; reglas_violadas: string[] }[] }

type Sel = { tipo: "nodo"; id: string } | { tipo: "arista"; a: string; b: string } | null;

export function GrafoExplorer({ nodos, aristas, comunidades, totalDocs, filtro, qs }: {
  nodos: Nodo[]; aristas: Arista[]; comunidades: Comunidad[]; totalDocs: number; filtro: object; qs: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const sigmaRef = useRef<Sigma | null>(null);
  const [sel, setSel] = useState<Sel>(null);
  const [hover, setHover] = useState<string | null>(null);
  const [soloRaras, setSoloRaras] = useState(false);
  const [buscar, setBuscar] = useState("");
  const [docs, setDocs] = useState<DocsResp | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const nombreCom = useMemo(() => Object.fromEntries(comunidades.map((c) => [c.comunidad, c.nombre])), [comunidades]);
  const byId = useMemo(() => Object.fromEntries(nodos.map((n) => [n.id, n])), [nodos]);
  const nRaras = aristas.filter((a) => a.rara).length;

  // Construcción del grafo y de Sigma (una vez por conjunto de datos)
  useEffect(() => {
    if (!ref.current) return;
    let killed = false;
    const g = new Graph();
    const maxDocs = Math.max(...nodos.map((n) => n.docs), 1);
    nodos.forEach((n) =>
      g.addNode(n.id, {
        x: n.x, y: n.y, label: n.label, size: 4 + 16 * Math.sqrt(n.docs / maxDocs),
        color: CATEGORICA[n.comunidad % CATEGORICA.length], comunidad: n.comunidad,
      }),
    );
    const maxE = Math.max(...aristas.map((a) => Math.log1p(a.docs)), 1);
    aristas.forEach((a) => {
      if (!g.hasNode(a.source) || !g.hasNode(a.target)) return;
      g.addEdge(a.source, a.target, {
        size: a.rara ? 1.6 : 0.6 + 4.5 * (Math.log1p(a.docs) / maxE),
        color: a.rara ? ESTADO.critico : "#c9c8c2",
        rara: a.rara, docs: a.docs, zIndex: a.rara ? 1 : 0,
      });
    });
    import("sigma").then(({ default: SigmaCls }) => {
      if (killed || !ref.current) return;
      const s = new SigmaCls(g, ref.current, {
        renderEdgeLabels: false, enableEdgeEvents: true, zIndex: true, labelSize: 12, labelWeight: "500",
        labelColor: { color: "#1f2937" }, labelRenderedSizeThreshold: 6, defaultEdgeType: "line",
      });
      s.on("clickNode", ({ node }) => setSel({ tipo: "nodo", id: node }));
      s.on("clickEdge", ({ edge }) => {
        const [a, b] = g.extremities(edge);
        setSel({ tipo: "arista", a: a < b ? a : b, b: a < b ? b : a });
      });
      s.on("clickStage", () => setSel(null));
      s.on("enterNode", ({ node }) => setHover(node));
      s.on("leaveNode", () => setHover(null));
      sigmaRef.current = s;
    });
    return () => {
      killed = true;
      sigmaRef.current?.kill();
      sigmaRef.current = null;
    };
  }, [nodos, aristas]);

  // Resaltado (hover / selección / búsqueda / solo raras) vía reducers
  useEffect(() => {
    const s = sigmaRef.current;
    if (!s) return;
    const g = s.getGraph();
    const foco = hover ?? (sel?.tipo === "nodo" ? sel.id : null);
    const vecinos = foco && g.hasNode(foco) ? new Set([foco, ...g.neighbors(foco)]) : null;
    const q = buscar.trim().toLowerCase();
    s.setSetting("nodeReducer", (node, data) => {
      const res = { ...data } as Record<string, unknown>;
      const match = q && (String(data.label).toLowerCase().includes(q) || node.toLowerCase().includes(q));
      if (vecinos && !vecinos.has(node)) { res.color = "#e5e4df"; res.label = ""; }
      if (q && !match) { res.color = "#e5e4df"; res.label = ""; }
      if (match || node === foco) { res.highlighted = true; }
      if (sel?.tipo === "arista" && (node === sel.a || node === sel.b)) res.highlighted = true;
      return res;
    });
    s.setSetting("edgeReducer", (edge, data) => {
      const res = { ...data } as Record<string, unknown>;
      const [a, b] = g.extremities(edge);
      if (soloRaras && !data.rara) res.hidden = true;
      if (vecinos && !(a === foco || b === foco)) res.hidden = true;
      if (sel?.tipo === "arista" && ((a === sel.a && b === sel.b) || (a === sel.b && b === sel.a))) {
        res.color = "#111827"; res.size = 3.5; res.hidden = false;
      }
      return res;
    });
    s.refresh();
  }, [hover, sel, buscar, soloRaras]);

  // Documentos detrás de la selección
  useEffect(() => {
    setDocs(null);
    setError(null);
    if (!sel) return;
    start(async () => {
      const r = sel.tipo === "nodo" ? await documentosDeGrafo(filtro, sel.id, null) : await documentosDeGrafo(filtro, sel.a, sel.b);
      if (r.ok) setDocs(r.data as DocsResp);
      else setError(r.error);
    });
  }, [sel, filtro]);

  const arista = sel?.tipo === "arista" ? aristas.find((x) => x.source === sel.a && x.target === sel.b) : null;
  const nodo = sel?.tipo === "nodo" ? byId[sel.id] : null;

  return (
    <div className="grid gap-4 xl:grid-cols-[1fr_380px]">
      <Card className="relative overflow-hidden">
        <div className="absolute left-3 top-3 z-10 flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input value={buscar} onChange={(e) => setBuscar(e.target.value)} placeholder="Buscar cuenta…" className="h-9 w-56 bg-card/95 pl-8" />
          </div>
          <Button variant={soloRaras ? "default" : "outline"} size="sm" onClick={() => setSoloRaras((v) => !v)}>
            <span className="inline-block h-0.5 w-4 rounded" style={{ background: soloRaras ? "white" : ESTADO.critico }} />
            Solo aristas raras ({nRaras})
          </Button>
        </div>
        <div ref={ref} className="h-[600px] w-full bg-[#fcfcfb]" />
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t bg-card px-4 py-2.5 text-[11px] text-muted-foreground">
          <span className="font-semibold text-foreground">Ciclos contables:</span>
          {comunidades.map((c) => (
            <span key={c.comunidad} className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full" style={{ background: CATEGORICA[c.comunidad % CATEGORICA.length] }} />
              {c.nombre}
            </span>
          ))}
          <span className="flex items-center gap-1.5"><span className="h-0.5 w-3" style={{ background: ESTADO.critico }} />Arista rara (≤ 10 docs)</span>
        </div>
      </Card>

      <Card className="flex max-h-[650px] flex-col overflow-hidden">
        {!sel && (
          <div className="p-5 text-[13px] leading-relaxed text-muted-foreground">
            <div className="mb-2 text-[15px] font-semibold text-foreground">Cómo leer el grafo</div>
            <p>Cada punto es una <b>cuenta contable</b>; su tamaño es cuántos documentos la usan. Dos cuentas se unen si aparecen
              en el mismo asiento; la línea es más gruesa mientras más documentos las juntan.</p>
            <p className="mt-2">Los colores son <b>comunidades</b> que el algoritmo Leiden encontró solo, sin saber contabilidad: coinciden con los ciclos contables.</p>
            <p className="mt-2">Las líneas <span className="font-semibold text-[#b02a2a]">rojas</span> son relaciones que casi nunca ocurren: ahí empieza la investigación.</p>
            <p className="mt-3 rounded-md bg-accent p-3 text-accent-foreground">Haz clic en una cuenta o en una línea para ver los documentos que hay detrás.</p>
            <div className="mt-4 grid grid-cols-3 gap-2 text-center">
              <div className="rounded-md border p-2"><div className="num text-lg font-semibold text-foreground">{nodos.length}</div>cuentas</div>
              <div className="rounded-md border p-2"><div className="num text-lg font-semibold text-foreground">{aristas.length}</div>relaciones</div>
              <div className="rounded-md border p-2"><div className="num text-lg font-semibold text-foreground">{fmt.int(totalDocs)}</div>documentos</div>
            </div>
          </div>
        )}
        {sel && (
          <>
            <div className="border-b p-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">{sel.tipo === "nodo" ? "Cuenta" : "Relación entre cuentas"}</div>
                  {nodo && (
                    <>
                      <div className="text-[15px] font-semibold">{nodo.label}</div>
                      <div className="mt-1 flex flex-wrap gap-1.5 text-[12px] text-muted-foreground">
                        <span className="font-mono">{nodo.id}</span>·<span>{GRUPO_LABEL[nodo.grupo] ?? nodo.grupo}</span>·
                        <span>{nombreCom[nodo.comunidad]}</span>
                      </div>
                      <div className="mt-2 text-[12px] text-muted-foreground">
                        Intermediación {fmt.dec2(nodo.intermediacion)} · participación entre ciclos {fmt.dec2(nodo.participacion)}
                      </div>
                    </>
                  )}
                  {sel.tipo === "arista" && (
                    <>
                      <div className="text-[15px] font-semibold">{byId[sel.a]?.label} ↔ {byId[sel.b]?.label}</div>
                      {arista && (
                        <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[12px] text-muted-foreground">
                          {arista.rara ? <Badge variant="critico">Rara</Badge> : <Badge variant="secondary">Frecuente</Badge>}
                          Juntas en <b className="num text-foreground">{fmt.int(arista.docs_global)}</b> de {fmt.int(totalDocs)} documentos · PMI {fmt.dec2(arista.pmi)}
                        </div>
                      )}
                    </>
                  )}
                </div>
                <Button variant="ghost" size="icon" onClick={() => setSel(null)} aria-label="Cerrar"><X /></Button>
              </div>
              {docs && (
                <div className="mt-3 grid grid-cols-2 gap-2 text-[12px]">
                  <div className="rounded-md bg-secondary p-2"><div className="num text-base font-semibold">{fmt.int(docs.total)}</div>documentos (filtro actual)</div>
                  <div className="rounded-md bg-secondary p-2"><div className="num text-base font-semibold">{fmt.mxn(docs.monto)}</div>monto</div>
                  <div className="col-span-2 text-muted-foreground">Usuarios: {docs.usuarios.map((u) => `${u.usuario} (${u.n})`).join(" · ")}</div>
                </div>
              )}
            </div>
            <div className="flex-1 overflow-auto">
              {pending && <div className="flex items-center gap-2 p-4 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" />Buscando documentos…</div>}
              {error && <div className="p-4 text-sm text-destructive">{error}</div>}
              {docs && (
                <ul className="divide-y">
                  {docs.documentos.map((d) => (
                    <li key={d.doc_id} className="px-4 py-2.5 hover:bg-secondary/50">
                      <div className="flex items-center justify-between gap-2">
                        <Link href={`/documento/${encodeURIComponent(d.doc_id)}${qs}`} className="font-mono text-[12px] text-primary hover:underline">{d.doc_id}</Link>
                        <Prioridad p={d.prioridad} />
                      </div>
                      <div className="mt-1 flex items-center justify-between gap-2 text-[12px] text-muted-foreground">
                        <span>{d.usuario} · {d.pais} · {fmt.fecha(d.fecha_contable)}</span>
                        <span className="num font-medium text-foreground">{fmt.mxn(d.monto_mxn)}</span>
                      </div>
                      {d.n_reglas > 0 && <div className="mt-1"><Reglas ids={d.reglas_violadas} /></div>}
                    </li>
                  ))}
                  {docs.total > docs.documentos.length && (
                    <li className="px-4 py-2 text-[12px] text-muted-foreground">Mostrando los {docs.documentos.length} con mayor score de {fmt.int(docs.total)}.</li>
                  )}
                </ul>
              )}
            </div>
          </>
        )}
      </Card>
    </div>
  );
}
