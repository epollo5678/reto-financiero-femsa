"use client";

/**
 * Explorador 3D del grafo contable (three.js vía react-force-graph-3d).
 * Cada esfera es una cuenta (tamaño = documentos), el color es su ciclo contable (comunidad Leiden) y las aristas
 * rojas con partículas son relaciones raras (≤ 10 documentos). Clic en una cuenta o arista → documentos detrás.
 */
import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";
import Link from "next/link";
import ForceGraph3D, { type ForceGraphMethods } from "react-force-graph-3d";
import * as THREE from "three";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import SpriteText from "three-spritetext";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowUpRight, Loader2, LocateFixed, Pause, Play, Search, X } from "lucide-react";
import { CATEGORICA, cn, fmt, GRUPO_LABEL } from "@/lib/utils";
import { documentosDeGrafo } from "@/app/actions";
import { Prioridad, Reglas } from "@/components/app/common";
import { Num } from "@/components/app/motion";

export interface Nodo { id: string; label: string; grupo: string; rubro: string; comunidad: number; docs: number; docs_global: number; pagerank: number; intermediacion: number; participacion: number; x: number; y: number }
export interface Arista { source: string; target: string; docs: number; docs_global: number; rara: boolean; pmi: number }
export interface Comunidad { comunidad: number; nombre: string; n_cuentas: number; documentos: number; monto_mxn: number }
interface DocsResp { total: number; monto: number; usuarios: { usuario: string; n: number }[]; documentos: { doc_id: string; fecha_contable: string; usuario: string; pais: string; sociedad: string; tipo_doc: string; monto_mxn: number; score: number; prioridad: string; n_reglas: number; reglas_violadas: string[] }[] }

type Sel = { tipo: "nodo"; id: string } | { tipo: "arista"; a: string; b: string } | null;
type N3 = Nodo & { x?: number; y?: number; z?: number; fx?: number; fy?: number; fz?: number; __obj?: { esfera: THREE.Mesh; halo: THREE.Sprite; texto: SpriteText } };
type L3 = Omit<Arista, "source" | "target"> & { source: string | N3; target: string | N3 };

const SIGNAL = "#ff5a36";
const colorCom = (c: number) => CATEGORICA[c % CATEGORICA.length];
const idDe = (v: string | N3) => (typeof v === "string" ? v : v.id);

/** Textura de halo (gradiente radial) compartida por todas las esferas. */
function texturaHalo() {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d")!;
  const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grd.addColorStop(0, "rgba(255,255,255,0.9)");
  grd.addColorStop(0.25, "rgba(255,255,255,0.25)");
  grd.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grd;
  g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

/** Centros de los ciclos sobre una esfera de Fibonacci, para que cada ciclo ocupe su propia región del espacio. */
function centros(n: number, r: number) {
  const out: { x: number; y: number; z: number }[] = [];
  const phi = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < n; i++) {
    const y = 1 - (i / Math.max(1, n - 1)) * 2;
    const rad = Math.sqrt(1 - y * y);
    out.push({ x: Math.cos(phi * i) * rad * r, y: y * r * 0.7, z: Math.sin(phi * i) * rad * r });
  }
  return out;
}

export default function GrafoExplorer({ nodos, aristas, comunidades, totalDocs, filtro, qs }: {
  nodos: Nodo[]; aristas: Arista[]; comunidades: Comunidad[]; totalDocs: number; filtro: object; qs: string;
}) {
  const fg = useRef<ForceGraphMethods<N3, L3>>();
  const wrap = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [sel, setSel] = useState<Sel>(null);
  const [hover, setHover] = useState<string | null>(null);
  const [focoCom, setFocoCom] = useState<number | null>(null);
  const [soloRaras, setSoloRaras] = useState(false);
  const [buscar, setBuscar] = useState("");
  const [girar, setGirar] = useState(true);
  const [docs, setDocs] = useState<DocsResp | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const nombreCom = useMemo(() => Object.fromEntries(comunidades.map((c) => [c.comunidad, c.nombre])), [comunidades]);
  const byId = useMemo(() => Object.fromEntries(nodos.map((n) => [n.id, n])), [nodos]);
  const raras = useMemo(() => aristas.filter((a) => a.rara).sort((a, b) => a.docs_global - b.docs_global), [aristas]);
  const vecinos = useMemo(() => {
    const m = new Map<string, Set<string>>();
    aristas.forEach((a) => {
      if (!m.has(a.source)) m.set(a.source, new Set());
      if (!m.has(a.target)) m.set(a.target, new Set());
      m.get(a.source)!.add(a.target);
      m.get(a.target)!.add(a.source);
    });
    return m;
  }, [aristas]);

  // Posiciones: cada ciclo es una "constelación" en su propia región; dentro, las cuentas más usadas al centro.
  // (Posiciones fijas y deterministas: la misma red se ve igual cada vez.) La librería muta los objetos: se clonan.
  const data = useMemo(() => {
    const ids = [...new Set(nodos.map((n) => n.comunidad))].sort((a, b) => a - b);
    const cs = centros(ids.length, 240);
    const centro = Object.fromEntries(ids.map((c, i) => [c, cs[i]]));
    const ns: N3[] = [];
    ids.forEach((c) => {
      const miembros = nodos.filter((n) => n.comunidad === c).sort((a, b) => b.docs - a.docs);
      const rad = 26 + 13 * Math.sqrt(miembros.length);
      const capa = centros(Math.max(miembros.length - 1, 1), 1);
      miembros.forEach((n, i) => {
        const o = i === 0 ? { x: 0, y: 0, z: 0 } : capa[i - 1];
        const k = i === 0 ? 0 : rad * (0.75 + 0.25 * ((i * 7) % 5) / 4);
        const p = { x: centro[c].x + o.x * k, y: centro[c].y + o.y * k * 1.4, z: centro[c].z + o.z * k };
        ns.push({ ...n, x: p.x, y: p.y, z: p.z, fx: p.x, fy: p.y, fz: p.z } as N3);
      });
    });
    const ls: L3[] = aristas.filter((a) => byId[a.source] && byId[a.target]).map((a) => ({ ...a }));
    return { nodes: ns, links: ls, centro };
  }, [nodos, aristas, byId]);

  const maxDocs = useMemo(() => Math.max(...nodos.map((n) => n.docs), 1), [nodos]);
  const maxE = useMemo(() => Math.max(...aristas.map((a) => Math.log1p(a.docs)), 1), [aristas]);
  const halo = useMemo(() => (typeof document === "undefined" ? null : texturaHalo()), []);

  // Tamaño del lienzo
  useEffect(() => {
    if (!wrap.current) return;
    const ro = new ResizeObserver(([e]) => setSize({ w: e.contentRect.width, h: e.contentRect.height }));
    ro.observe(wrap.current);
    return () => ro.disconnect();
  }, []);

  // La instancia de three se crea un instante después del montaje: se espera a que exista
  const [listo, setListo] = useState(false);
  useEffect(() => {
    if (!size.w || listo) return;
    const t = setInterval(() => { if (fg.current) { setListo(true); clearInterval(t); } }, 50);
    return () => clearInterval(t);
  }, [size.w, listo]);

  // Escena: bloom, polvo estelar, fuerza de agrupación por ciclo y rotación lenta
  useEffect(() => {
    const g = fg.current;
    if (!g || !size.w || !listo) return;
    const composer = g.postProcessingComposer();
    if (composer.passes.length < 2) {
      composer.addPass(new UnrealBloomPass(new THREE.Vector2(size.w, size.h), 0.85, 0.45, 0.22));
      const geo = new THREE.BufferGeometry();
      const N = 2200;
      const pos = new Float32Array(N * 3);
      for (let i = 0; i < N; i++) {
        const r = 700 + Math.random() * 900;
        const t = Math.random() * Math.PI * 2;
        const p = Math.acos(2 * Math.random() - 1);
        pos.set([r * Math.sin(p) * Math.cos(t), r * Math.sin(p) * Math.sin(t), r * Math.cos(p)], i * 3);
      }
      geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
      g.scene().add(new THREE.Points(geo, new THREE.PointsMaterial({ color: 0x8b8a85, size: 1.4, transparent: true, opacity: 0.45, sizeAttenuation: true })));
      g.scene().fog = new THREE.FogExp2(0x08090b, 0.0011);
    }
    // El panel lateral tapa ~400 px a la derecha: se desplaza el encuadre para centrar la red en el espacio libre
    const cam = g.camera() as THREE.PerspectiveCamera;
    cam.setViewOffset(size.w, size.h, size.w > 900 ? 120 : 0, 0, size.w, size.h);
    cam.updateProjectionMatrix();
    g.cameraPosition({ x: 0, y: 80, z: 700 });
  }, [data, size.w, size.h, listo]);

  useEffect(() => {
    const c = fg.current?.controls() as { autoRotate?: boolean; autoRotateSpeed?: number } | undefined;
    if (!c) return;
    c.autoRotate = girar && !sel;
    c.autoRotateSpeed = 0.35;
  }, [girar, sel, listo]);

  // Resaltado: qué cuentas quedan "encendidas"
  const q = buscar.trim().toLowerCase();
  const encendidas = useMemo(() => {
    const foco = hover ?? (sel?.tipo === "nodo" ? sel.id : null);
    if (foco) return new Set([foco, ...(vecinos.get(foco) ?? [])]);
    if (sel?.tipo === "arista") return new Set([sel.a, sel.b]);
    if (focoCom != null) return new Set(nodos.filter((n) => n.comunidad === focoCom).map((n) => n.id));
    if (q) return new Set(nodos.filter((n) => n.label.toLowerCase().includes(q) || n.id.includes(q)).map((n) => n.id));
    return null;
  }, [hover, sel, focoCom, q, vecinos, nodos]);

  useEffect(() => {
    data.nodes.forEach((n) => {
      const o = n.__obj;
      if (!o) return;
      const on = !encendidas || encendidas.has(n.id);
      (o.esfera.material as THREE.MeshBasicMaterial).opacity = on ? 0.95 : 0.08;
      (o.halo.material as THREE.SpriteMaterial).opacity = on ? 0.4 : 0.03;
      o.texto.material.opacity = on ? (encendidas ? 1 : 0.7) : 0.05;
    });
  }, [encendidas, data]);

  const nodeObject = useCallback((n: N3) => {
    const r = 2.2 + 9 * Math.sqrt(n.docs / maxDocs);
    const color = new THREE.Color(colorCom(n.comunidad));
    const grupo = new THREE.Group();
    const esfera = new THREE.Mesh(new THREE.SphereGeometry(r, 28, 28), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.95 }));
    const h = new THREE.Sprite(new THREE.SpriteMaterial({ map: halo ?? undefined, color, transparent: true, opacity: 0.4, depthWrite: false, blending: THREE.AdditiveBlending }));
    h.scale.set(r * 3.4, r * 3.4, 1);
    const texto = new SpriteText(n.label.length > 26 ? `${n.label.slice(0, 25)}…` : n.label, 3.1, "rgba(236,233,226,0.9)");
    texto.fontFace = "Geist, ui-sans-serif, system-ui";
    texto.fontWeight = "500";
    texto.material.transparent = true;
    texto.material.opacity = 0.7;
    texto.material.depthWrite = false;
    texto.position.set(0, r + 4.5, 0);
    grupo.add(h, esfera, texto);
    n.__obj = { esfera, halo: h, texto };
    return grupo;
  }, [maxDocs, halo]);

  const linkOn = useCallback((l: L3) => {
    const a = idDe(l.source), b = idDe(l.target);
    if (sel?.tipo === "arista") return (a === sel.a && b === sel.b) || (a === sel.b && b === sel.a);
    if (!encendidas) return true;
    return encendidas.has(a) && encendidas.has(b);
  }, [encendidas, sel]);

  /** Vuela la cámara hacia un punto conservando el ángulo de vista actual. */
  const volarA = useCallback((x: number, y: number, z: number, dist = 150) => {
    const g = fg.current;
    if (!g) return;
    const cp = g.camera().position;
    const d = new THREE.Vector3(cp.x - x, cp.y - y, cp.z - z);
    if (d.length() < 1) d.set(0, 0.2, 1);
    d.normalize().multiplyScalar(dist);
    g.cameraPosition({ x: x + d.x, y: y + d.y, z: z + d.z }, { x, y, z }, 1400);
  }, []);

  const elegirNodo = useCallback((id: string) => {
    setFocoCom(null);
    setSel({ tipo: "nodo", id });
    const n = data.nodes.find((x) => x.id === id);
    if (n?.x != null) volarA(n.x, n.y ?? 0, n.z ?? 0);
  }, [data, volarA]);

  const elegirArista = useCallback((a: string, b: string) => {
    setFocoCom(null);
    const [p, q2] = a < b ? [a, b] : [b, a];
    setSel({ tipo: "arista", a: p, b: q2 });
    const na = data.nodes.find((x) => x.id === a), nb = data.nodes.find((x) => x.id === b);
    if (na?.x != null && nb?.x != null) {
      const sep = Math.hypot(na.x - nb.x, (na.y ?? 0) - (nb.y ?? 0), (na.z ?? 0) - (nb.z ?? 0));
      volarA((na.x + nb.x) / 2, ((na.y ?? 0) + (nb.y ?? 0)) / 2, ((na.z ?? 0) + (nb.z ?? 0)) / 2, Math.max(200, sep * 1.25));
    }
  }, [data, volarA]);

  const elegirCom = (c: number) => {
    setSel(null);
    setFocoCom((v) => (v === c ? null : c));
    const ns = data.nodes.filter((n) => n.comunidad === c && n.x != null);
    if (ns.length) {
      const m = ns.reduce((s, n) => ({ x: s.x + n.x! / ns.length, y: s.y + (n.y ?? 0) / ns.length, z: s.z + (n.z ?? 0) / ns.length }), { x: 0, y: 0, z: 0 });
      volarA(m.x, m.y, m.z, 230);
    }
  };

  const reiniciar = () => {
    setSel(null); setFocoCom(null); setBuscar("");
    fg.current?.cameraPosition({ x: 0, y: 80, z: 700 }, { x: 0, y: 0, z: 0 }, 1400);
  };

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

  const arista = sel?.tipo === "arista" ? aristas.find((x) => (x.source === sel.a && x.target === sel.b) || (x.source === sel.b && x.target === sel.a)) : null;
  const nodo = sel?.tipo === "nodo" ? byId[sel.id] : null;
  const hoverN = hover ? byId[hover] : null;

  return (
    <div className="fixed inset-0 left-[76px] top-[61px] overflow-hidden">
      {/* Lienzo */}
      <div ref={wrap} className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,#111218_0%,#08090b_70%)]">
        {size.w > 0 && (
          <ForceGraph3D<N3, L3>
            ref={fg}
            width={size.w}
            height={size.h}
            graphData={data}
            backgroundColor="rgba(0,0,0,0)"
            showNavInfo={false}
            controlType="orbit"
            nodeId="id"
            nodeThreeObject={nodeObject}
            nodeLabel={() => ""}
            linkLabel={() => ""}
            linkVisibility={(l) => (!soloRaras || l.rara) && (linkOn(l) || !encendidas)}
            linkColor={(l) => (linkOn(l) ? (l.rara ? (encendidas || soloRaras ? SIGNAL : "#a83a22") : "rgba(236,233,226,0.6)") : "rgba(236,233,226,0.04)")}
            linkOpacity={0.42}
            linkWidth={(l) => {
              const on = sel?.tipo === "arista" && linkOn(l);
              if (on) return 1.3;
              return l.rara ? (soloRaras || encendidas ? 0.9 : 0.35) : 0.3 + 1.8 * (Math.log1p(l.docs) / maxE);
            }}
            linkDirectionalParticles={(l) => (l.rara && (soloRaras || (encendidas && linkOn(l))) ? 3 : l.rara ? 1 : 0)}
            linkDirectionalParticleWidth={1.8}
            linkDirectionalParticleSpeed={() => 0.005}
            linkDirectionalParticleColor={() => "#ffb39f"}
            linkHoverPrecision={4}
            onNodeHover={(n) => { setHover(n ? (n.id as string) : null); if (wrap.current) wrap.current.style.cursor = n ? "pointer" : "grab"; }}
            onNodeClick={(n) => elegirNodo(n.id as string)}
            onLinkClick={(l) => elegirArista(idDe(l.source), idDe(l.target))}
            onBackgroundClick={() => { setSel(null); setFocoCom(null); }}
            cooldownTicks={0}
            enableNodeDrag={false}
          />
        )}
      </div>

      {/* Titular */}
      <div className="pointer-events-none absolute left-10 top-9 max-w-md">
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 1 }}>
          <div className="eyebrow mb-3 flex items-center gap-2"><span className="h-px w-6 bg-signal" />Grafo contable</div>
          <h1 className="display text-[52px] leading-[0.98]">La red del<br /><em className="text-signal-gradient">libro mayor</em></h1>
          <div className="mt-6 flex gap-8">
            {[[nodos.length, "cuentas"], [aristas.length, "relaciones"], [raras.length, "raras"]].map(([v, t], i) => (
              <div key={t as string}>
                <div className={cn("display num text-[30px] leading-none", i === 2 && "text-signal")}><Num value={v as number} /></div>
                <div className="eyebrow mt-1.5 text-[9.5px]">{t}</div>
              </div>
            ))}
          </div>
        </motion.div>
      </div>

      {/* Controles */}
      <div className="absolute bottom-8 left-10 flex items-center gap-2">
        <div className="glass relative flex h-10 items-center rounded-full border border-white/10">
          <Search className="pointer-events-none absolute left-3.5 h-4 w-4 text-muted-foreground" />
          <input value={buscar} onChange={(e) => { setBuscar(e.target.value); setSel(null); setFocoCom(null); }} placeholder="Buscar cuenta"
                 className="h-10 w-52 bg-transparent pl-10 pr-4 text-[13px] outline-none placeholder:text-muted-foreground/70" />
        </div>
        <button onClick={() => setSoloRaras((v) => !v)}
                className={cn("glass flex h-10 items-center gap-2 rounded-full border px-4 text-[12.5px] transition",
                  soloRaras ? "border-signal/50 text-signal-soft shadow-[0_0_30px_-6px_rgba(255,90,54,0.6)]" : "border-white/10 text-muted-foreground hover:text-foreground")}>
          <span className="h-[2px] w-4 rounded" style={{ background: SIGNAL, boxShadow: `0 0 8px ${SIGNAL}` }} />Solo raras
        </button>
        <button onClick={() => setGirar((v) => !v)} aria-label={girar ? "Pausar rotación" : "Rotar"}
                className="glass grid h-10 w-10 place-items-center rounded-full border border-white/10 text-muted-foreground transition hover:text-foreground">
          {girar ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
        </button>
        <button onClick={reiniciar} aria-label="Vista inicial"
                className="glass grid h-10 w-10 place-items-center rounded-full border border-white/10 text-muted-foreground transition hover:text-foreground">
          <LocateFixed className="h-4 w-4" />
        </button>
      </div>

      {/* Tooltip de hover */}
      <AnimatePresence>
        {hoverN && !sel && (
          <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
                      className="glass pointer-events-none absolute bottom-24 left-10 rounded-xl border border-white/10 px-4 py-3">
            <div className="eyebrow text-[9.5px]" style={{ color: colorCom(hoverN.comunidad) }}>{nombreCom[hoverN.comunidad]}</div>
            <div className="mt-1 text-[14px]">{hoverN.label}</div>
            <div className="mt-1 font-mono text-[11px] text-muted-foreground">{hoverN.id} · {fmt.int(hoverN.docs)} docs</div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Panel lateral */}
      <motion.aside initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.9, delay: 0.2 }}
                    className="glass absolute bottom-6 right-6 top-6 flex w-[380px] flex-col overflow-hidden rounded-2xl border border-white/[0.08]">
        <AnimatePresence mode="wait">
          {!sel ? (
            <motion.div key="idle" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex min-h-0 flex-1 flex-col">
              <div className="p-6 pb-3">
                <div className="eyebrow">Ciclos contables</div>
                <div className="mt-1 text-[12px] text-muted-foreground/80">Encontrados por el algoritmo, sin saber contabilidad.</div>
              </div>
              <ul className="px-3">
                {comunidades.map((c) => (
                  <li key={c.comunidad}>
                    <button onClick={() => elegirCom(c.comunidad)}
                            className={cn("flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left transition",
                              focoCom === c.comunidad ? "bg-white/[0.07]" : "hover:bg-white/[0.04]")}>
                      <span className="h-2.5 w-2.5 rounded-full" style={{ background: colorCom(c.comunidad), boxShadow: `0 0 12px ${colorCom(c.comunidad)}` }} />
                      <span className="flex-1 text-[13px]">{c.nombre}</span>
                      <span className="num font-mono text-[11px] text-muted-foreground">{c.n_cuentas}</span>
                    </button>
                  </li>
                ))}
              </ul>
              <div className="mx-6 my-4 h-px bg-white/[0.06]" />
              <div className="flex items-baseline justify-between px-6 pb-2">
                <div className="eyebrow text-signal-soft">Relaciones raras</div>
                <div className="font-mono text-[10px] text-muted-foreground">docs</div>
              </div>
              <ul className="min-h-0 flex-1 overflow-auto px-3 pb-4">
                {raras.map((a) => (
                  <li key={`${a.source}-${a.target}`}>
                    <button onClick={() => elegirArista(a.source, a.target)}
                            className="group flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left transition hover:bg-signal/[0.06]">
                      <span className="flex-1 truncate text-[12.5px] text-foreground/85">
                        {byId[a.source]?.label}<span className="mx-1.5 text-signal">⟷</span>{byId[a.target]?.label}
                      </span>
                      <span className="num font-mono text-[11px] text-signal-soft">{fmt.int(a.docs_global)}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </motion.div>
          ) : (
            <motion.div key={JSON.stringify(sel)} initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0 }} className="flex min-h-0 flex-1 flex-col">
              <div className="p-6 pb-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="eyebrow">{sel.tipo === "nodo" ? "Cuenta" : "Relación"}</div>
                  <button onClick={() => setSel(null)} aria-label="Cerrar" className="-mr-2 -mt-2 rounded-full p-1.5 text-muted-foreground transition hover:bg-white/10 hover:text-foreground"><X className="h-4 w-4" /></button>
                </div>
                {nodo && (
                  <>
                    <div className="display mt-2 text-[28px] leading-tight">{nodo.label}</div>
                    <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-[11px] text-muted-foreground">
                      <span>{nodo.id}</span><span>·</span><span>{GRUPO_LABEL[nodo.grupo] ?? nodo.grupo}</span>
                    </div>
                    <div className="mt-2 flex items-center gap-2 text-[12px]" style={{ color: colorCom(nodo.comunidad) }}>
                      <span className="h-2 w-2 rounded-full" style={{ background: colorCom(nodo.comunidad) }} />{nombreCom[nodo.comunidad]}
                    </div>
                  </>
                )}
                {sel.tipo === "arista" && (
                  <>
                    <div className="display mt-2 text-[24px] leading-tight">
                      {byId[sel.a]?.label}<span className="mx-2 text-signal">⟷</span>{byId[sel.b]?.label}
                    </div>
                    {arista && (
                      <div className="mt-3 text-[12.5px] text-muted-foreground">
                        Juntas en <span className={cn("num font-medium", arista.rara ? "text-signal-soft" : "text-foreground")}>{fmt.int(arista.docs_global)}</span> de {fmt.int(totalDocs)} documentos
                      </div>
                    )}
                  </>
                )}
                {docs && (
                  <div className="mt-6 grid grid-cols-2 gap-6">
                    <div><div className="display num text-[32px] leading-none"><Num value={docs.total} /></div><div className="eyebrow mt-1.5 text-[9.5px]">documentos</div></div>
                    <div><div className="display num text-[32px] leading-none"><Num value={docs.monto} format="mxn" /></div><div className="eyebrow mt-1.5 text-[9.5px]">monto</div></div>
                  </div>
                )}
                {docs && docs.usuarios.length > 0 && (
                  <div className="mt-5 flex flex-wrap gap-1.5">
                    {docs.usuarios.slice(0, 6).map((u) => (
                      <Link key={u.usuario} href={`/usuarios/${encodeURIComponent(u.usuario)}${qs}`}
                            className="rounded-full border border-white/10 px-2.5 py-1 font-mono text-[10.5px] text-muted-foreground transition hover:border-white/25 hover:text-foreground">
                        {u.usuario} <span className="text-foreground/70">{u.n}</span>
                      </Link>
                    ))}
                  </div>
                )}
              </div>
              <div className="h-px bg-white/[0.06]" />
              <div className="min-h-0 flex-1 overflow-auto">
                {pending && <div className="flex items-center gap-2 p-6 text-[13px] text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin text-signal" />Buscando documentos</div>}
                {error && <div className="p-6 text-[13px] text-signal">{error}</div>}
                {docs && (
                  <ul>
                    {docs.documentos.map((d, i) => (
                      <motion.li key={d.doc_id} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(i, 12) * 0.03 }}>
                        <Link href={`/documento/${encodeURIComponent(d.doc_id)}${qs}`} className="group block border-b border-white/[0.04] px-6 py-3.5 transition hover:bg-white/[0.03]">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono text-[11.5px] text-foreground/90">{d.doc_id}</span>
                            <Prioridad p={d.prioridad} />
                          </div>
                          <div className="mt-1.5 flex items-center justify-between gap-2 text-[12px] text-muted-foreground">
                            <span>{d.usuario} · {d.pais} · {fmt.fecha(d.fecha_contable)}</span>
                            <span className="num flex items-center gap-1 text-foreground">{fmt.mxn(d.monto_mxn)}<ArrowUpRight className="h-3 w-3 opacity-0 transition group-hover:opacity-100" /></span>
                          </div>
                          {d.n_reglas > 0 && <div className="mt-2"><Reglas ids={d.reglas_violadas} /></div>}
                        </Link>
                      </motion.li>
                    ))}
                    {docs.total > docs.documentos.length && (
                      <li className="px-6 py-4 font-mono text-[10.5px] text-muted-foreground">Top {docs.documentos.length} por score de {fmt.int(docs.total)}</li>
                    )}
                  </ul>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.aside>
    </div>
  );
}
