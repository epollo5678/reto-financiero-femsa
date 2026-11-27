"use client";

/**
 * Explorador 3D del grafo contable (three.js vía react-force-graph-3d), presentado como un render de producto sobre
 * fondo blanco. Cada esfera es una cuenta (tamaño = documentos), el color es su ciclo contable (comunidad Leiden) y las
 * aristas rojas con partículas son relaciones raras (≤ 10 documentos). Clic en una cuenta o arista → documentos detrás.
 */
import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";
import Link from "next/link";
import ForceGraph3D, { type ForceGraphMethods } from "react-force-graph-3d";
import * as THREE from "three";
import SpriteText from "three-spritetext";
import { AnimatePresence, motion } from "framer-motion";
import { ChevronRight, Loader2, LocateFixed, Pause, Play, Search, X } from "lucide-react";
import { CATEGORICA, cn, fmt, GRUPO_LABEL } from "@/lib/utils";
import { documentosDeGrafo } from "@/app/actions";
import { Prioridad, Reglas } from "@/components/app/common";
import { Num } from "@/components/app/motion";

export interface Nodo { id: string; label: string; grupo: string; rubro: string; comunidad: number; docs: number; docs_global: number; pagerank: number; intermediacion: number; participacion: number; x: number; y: number }
export interface Arista { source: string; target: string; docs: number; docs_global: number; rara: boolean; pmi: number }
export interface Comunidad { comunidad: number; nombre: string; n_cuentas: number; documentos: number; monto_mxn: number }
interface DocsResp { total: number; monto: number; usuarios: { usuario: string; n: number }[]; documentos: { doc_id: string; fecha_contable: string; usuario: string; pais: string; sociedad: string; tipo_doc: string; monto_mxn: number; score: number; prioridad: string; n_reglas: number; reglas_violadas: string[] }[] }

type Sel = { tipo: "nodo"; id: string } | { tipo: "arista"; a: string; b: string } | null;
type Obj3 = { grupo: THREE.Group; esfera: THREE.Mesh; texto: SpriteText };
type N3 = Nodo & { x?: number; y?: number; z?: number; fx?: number; fy?: number; fz?: number; __obj?: Obj3 };
type L3 = Omit<Arista, "source" | "target"> & { source: string | N3; target: string | N3 };

const ROJO = "#ff3b30";
const TINTA = "#1d1d1f";
const LINEA = "#b9b9c0";
const VISTA = { x: 0, y: 70, z: 800 };
const PISO_Y = -300;
const colorCom = (c: number) => CATEGORICA[c % CATEGORICA.length];
const idDe = (v: string | N3) => (typeof v === "string" ? v : v.id);
const easeOutBack = (t: number) => 1 + 2.2 * Math.pow(t - 1, 3) + 1.2 * Math.pow(t - 1, 2);

/** Sombra de piso: gradiente radial gris muy tenue, como el reflejo bajo un producto en apple.com. */
function texturaSombra() {
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const g = c.getContext("2d")!;
  const grd = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  grd.addColorStop(0, "rgba(29,29,31,0.10)");
  grd.addColorStop(0.45, "rgba(29,29,31,0.045)");
  grd.addColorStop(1, "rgba(29,29,31,0)");
  g.fillStyle = grd;
  g.fillRect(0, 0, 256, 256);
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

/** Pastilla blanca flotante para los controles inferiores. */
const PASTILLA = "flex h-11 items-center rounded-full border border-black/[0.06] bg-white/90 shadow-[0_2px_10px_rgba(0,0,0,0.06),0_12px_28px_-12px_rgba(0,0,0,0.18)] backdrop-blur-xl transition";

export default function GrafoExplorer({ nodos, aristas, comunidades, totalDocs, filtro, qs }: {
  nodos: Nodo[]; aristas: Arista[]; comunidades: Comunidad[]; totalDocs: number; filtro: object; qs: string;
}) {
  const fg = useRef<ForceGraphMethods<N3, L3>>();
  const wrap = useRef<HTMLDivElement>(null);
  const intro = useRef(false);
  const armado = useRef(false);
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
    return { nodes: ns, links: ls, centro, orden: ids };
  }, [nodos, aristas, byId]);

  const maxDocs = useMemo(() => Math.max(...nodos.map((n) => n.docs), 1), [nodos]);
  const maxE = useMemo(() => Math.max(...aristas.map((a) => Math.log1p(a.docs)), 1), [aristas]);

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

  // Escena de estudio: luces suaves, mapeo tonal neutro y una sombra de piso muy tenue (sin bloom ni niebla)
  useEffect(() => {
    const g = fg.current;
    if (!g || !size.w || !listo) return;
    const scene = g.scene();
    if (!scene.userData.estudio) {
      scene.userData.estudio = true;
      const llave = new THREE.DirectionalLight(0xffffff, 2.4);
      llave.position.set(320, 520, 420);
      const relleno = new THREE.DirectionalLight(0xf2f4ff, 0.7);
      relleno.position.set(-420, -80, -260);
      g.lights([new THREE.HemisphereLight(0xffffff, 0xdcdce2, 1.5), llave, relleno]);
      const r = g.renderer();
      r.toneMapping = THREE.NeutralToneMapping;
      r.toneMappingExposure = 1.05;
      const piso = new THREE.Mesh(
        new THREE.CircleGeometry(620, 64),
        new THREE.MeshBasicMaterial({ map: texturaSombra(), transparent: true, depthWrite: false, toneMapped: false }),
      );
      piso.rotation.x = -Math.PI / 2;
      piso.position.y = PISO_Y;
      piso.renderOrder = -1;
      scene.add(piso);
    }
    // El panel lateral tapa ~420 px a la derecha: se desplaza el encuadre para centrar la red en el espacio libre
    const cam = g.camera() as THREE.PerspectiveCamera;
    cam.setViewOffset(size.w, size.h, size.w > 900 ? 150 : 0, size.w > 900 ? -55 : 0, size.w, size.h);
    cam.updateProjectionMatrix();
    if (!intro.current) {
      // Entrada: la cámara llega desde lejos y arriba mientras las constelaciones se arman
      intro.current = true;
      g.cameraPosition({ x: 0, y: 520, z: 1650 }, { x: 0, y: 0, z: 0 });
      setTimeout(() => fg.current?.cameraPosition(VISTA, { x: 0, y: 0, z: 0 }, 2600), 60);
    } else {
      g.cameraPosition(VISTA);
    }
  }, [data, size.w, size.h, listo]);

  // Las esferas aparecen por ciclo, con un pequeño rebote
  useEffect(() => {
    if (!listo) return;
    const orden = Object.fromEntries(data.orden.map((c, i) => [c, i]));
    const t0 = performance.now();
    let raf = 0;
    const paso = (t: number) => {
      let vivo = false;
      data.nodes.forEach((n, i) => {
        const o = n.__obj;
        if (!o) { vivo = true; return; }
        const d = 250 + orden[n.comunidad] * 140 + (i % 6) * 35;
        const p = Math.min(1, Math.max(0, (t - t0 - d) / 750));
        if (p < 1) vivo = true;
        const s = p === 0 ? 0.001 : easeOutBack(p);
        o.grupo.scale.setScalar(s);
      });
      if (vivo && t - t0 < 6000) raf = requestAnimationFrame(paso);
      else { armado.current = true; data.nodes.forEach((n) => n.__obj?.grupo.scale.setScalar(1)); }
    };
    raf = requestAnimationFrame(paso);
    return () => cancelAnimationFrame(raf);
  }, [listo, data]);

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
      const m = o.esfera.material as THREE.MeshPhysicalMaterial;
      m.opacity = on ? 1 : 0.14;
      m.depthWrite = on;
      o.texto.material.opacity = on ? (encendidas ? 1 : 0.78) : 0.1;
    });
  }, [encendidas, data]);

  const nodeObject = useCallback((n: N3) => {
    const r = 2.4 + 9 * Math.sqrt(n.docs / maxDocs);
    const color = new THREE.Color(colorCom(n.comunidad));
    const grupo = new THREE.Group();
    const esfera = new THREE.Mesh(
      new THREE.SphereGeometry(r, 40, 40),
      new THREE.MeshPhysicalMaterial({ color, roughness: 0.32, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.12, sheen: 0.4, sheenColor: new THREE.Color(0xffffff), transparent: true, opacity: 1 }),
    );
    const texto = new SpriteText(n.label.length > 26 ? `${n.label.slice(0, 25)}…` : n.label, 4, TINTA);
    texto.fontFace = "Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', system-ui, sans-serif";
    texto.fontWeight = "600";
    texto.fontSize = 120;
    texto.material.transparent = true;
    texto.material.opacity = 0.78;
    texto.material.depthWrite = false;
    texto.material.toneMapped = false;
    texto.position.set(0, r + 4.8, 0);
    grupo.add(esfera, texto);
    grupo.scale.setScalar(armado.current ? 1 : 0.001);
    n.__obj = { grupo, esfera, texto };
    return grupo;
  }, [maxDocs]);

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
    fg.current?.cameraPosition(VISTA, { x: 0, y: 0, z: 0 }, 1400);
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
  const maxCuentas = Math.max(...comunidades.map((c) => c.n_cuentas), 1);

  return (
    <div className="fixed inset-x-0 bottom-0 top-[102px] overflow-hidden bg-white">
      {/* Lienzo */}
      <div ref={wrap} className="absolute inset-0 bg-[radial-gradient(ellipse_at_42%_45%,#ffffff_0%,#fbfbfd_45%,#f5f5f7_100%)]">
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
            linkColor={(l) => (linkOn(l) ? (l.rara ? (encendidas || soloRaras ? ROJO : "#ffb3ae") : encendidas ? "#8e8e93" : LINEA) : "#e5e5ea")}
            linkOpacity={0.7}
            linkWidth={(l) => {
              const on = sel?.tipo === "arista" && linkOn(l);
              if (on) return 1.4;
              return l.rara ? (soloRaras || encendidas ? 0.9 : 0.45) : 0.25 + 1.5 * (Math.log1p(l.docs) / maxE);
            }}
            linkDirectionalParticles={(l) => (l.rara && (soloRaras || (encendidas && linkOn(l))) ? 3 : l.rara ? 1 : 0)}
            linkDirectionalParticleWidth={2}
            linkDirectionalParticleSpeed={() => 0.005}
            linkDirectionalParticleColor={() => ROJO}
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
      <div className="pointer-events-none absolute left-8 top-8 max-w-lg md:left-12 md:top-10">
        <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}>
          <div className="eyebrow">Grafo contable</div>
          <h1 className="display mt-2 text-[44px] leading-[1.04] md:text-[56px]">
            La red del<br />libro mayor.
          </h1>
          <div className="mt-7 flex divide-x divide-black/[0.08]">
            {([[nodos.length, "cuentas", false], [aristas.length, "relaciones", false], [raras.length, "raras", true]] as const).map(([v, t, rojo], i) => (
              <motion.div key={t} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.35 + i * 0.12, duration: 0.7 }}
                          className={cn("pr-7", i > 0 && "pl-7")}>
                <div className={cn("num text-[36px] font-semibold leading-none tracking-[-0.04em]", rojo ? "text-alerta" : "text-tinta")}>
                  <Num value={v} />
                </div>
                <div className="mt-2 text-[14px] text-gris">{t}</div>
              </motion.div>
            ))}
          </div>
        </motion.div>
      </div>

      {/* Controles */}
      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.6, duration: 0.8 }}
                  className="absolute bottom-8 left-8 flex flex-wrap items-center gap-2.5 md:left-12">
        <div className={cn(PASTILLA, "relative focus-within:ring-4 focus-within:ring-azul/15")}>
          <Search className="pointer-events-none absolute left-4 h-4 w-4 text-gris" />
          <input value={buscar} onChange={(e) => { setBuscar(e.target.value); setSel(null); setFocoCom(null); }} placeholder="Buscar cuenta"
                 className="h-11 w-56 rounded-full bg-transparent pl-11 pr-4 text-[15px] text-tinta outline-none placeholder:text-gris-claro" />
        </div>
        <button onClick={() => setSoloRaras((v) => !v)} aria-pressed={soloRaras}
                className={cn(PASTILLA, "gap-2.5 px-5 text-[15px] font-medium",
                  soloRaras ? "border-alerta bg-alerta text-white" : "text-tinta hover:bg-white")}>
          <span className={cn("h-[3px] w-4 rounded-full", soloRaras ? "bg-white" : "bg-alerta")} />Solo raras
        </button>
        <button onClick={() => setGirar((v) => !v)} aria-label={girar ? "Pausar rotación" : "Rotar"}
                className={cn(PASTILLA, "w-11 justify-center text-tinta hover:bg-white")}>
          {girar ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
        </button>
        <button onClick={reiniciar} aria-label="Vista inicial"
                className={cn(PASTILLA, "w-11 justify-center text-tinta hover:bg-white")}>
          <LocateFixed className="h-4 w-4" />
        </button>
      </motion.div>

      {/* Tooltip de hover */}
      <AnimatePresence>
        {hoverN && !sel && (
          <motion.div initial={{ opacity: 0, y: 6, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }}
                      className="glass pointer-events-none absolute bottom-[104px] left-8 min-w-[240px] rounded-2xl border border-black/[0.06] px-5 py-4 shadow-flota md:left-12">
            <div className="flex items-center gap-2 text-[13px] font-semibold" style={{ color: colorCom(hoverN.comunidad) }}>
              <span className="h-2 w-2 rounded-full" style={{ background: colorCom(hoverN.comunidad) }} />{nombreCom[hoverN.comunidad]}
            </div>
            <div className="mt-1.5 text-[17px] font-semibold tracking-[-0.01em] text-tinta">{hoverN.label}</div>
            <div className="mt-1 text-[13px] text-gris"><span className="font-mono">{hoverN.id}</span> · {fmt.int(hoverN.docs)} documentos</div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Panel lateral */}
      <motion.aside initial={{ opacity: 0, x: 28 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.9, delay: 0.25, ease: [0.22, 1, 0.36, 1] }}
                    className="glass absolute bottom-6 right-6 top-6 flex w-[392px] flex-col overflow-hidden rounded-4xl border border-black/[0.06] shadow-flota">
        <AnimatePresence mode="wait">
          {!sel ? (
            <motion.div key="idle" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex min-h-0 flex-1 flex-col">
              <div className="min-h-0 flex-1 overflow-auto px-5 pb-6 pt-7">
                <h2 className="px-2 text-[22px] font-semibold tracking-[-0.02em] text-tinta">Ciclos contables</h2>
                <p className="mt-1 px-2 text-[14px] text-gris">Agrupados por el algoritmo.</p>
                <ul className="mt-4 divide-y divide-black/[0.06] overflow-hidden rounded-2xl bg-white shadow-[0_1px_3px_rgba(0,0,0,0.04)]">
                  {comunidades.map((c) => (
                    <li key={c.comunidad}>
                      <button onClick={() => elegirCom(c.comunidad)}
                              className={cn("flex w-full items-center gap-3 px-4 py-3 text-left transition",
                                focoCom === c.comunidad ? "bg-azul/[0.06]" : "hover:bg-gris-suave")}>
                        <span className="h-3 w-3 shrink-0 rounded-full shadow-[inset_0_-2px_3px_rgba(0,0,0,0.15)]" style={{ background: colorCom(c.comunidad) }} />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[15px] text-tinta">{c.nombre}</span>
                          <span className="mt-1.5 block h-1 overflow-hidden rounded-full bg-black/[0.05]">
                            <span className="block h-full rounded-full" style={{ width: `${(c.n_cuentas / maxCuentas) * 100}%`, background: colorCom(c.comunidad) }} />
                          </span>
                        </span>
                        <span className="num w-7 text-right text-[15px] text-gris">{c.n_cuentas}</span>
                        <ChevronRight className="h-4 w-4 shrink-0 text-gris-claro" />
                      </button>
                    </li>
                  ))}
                </ul>

                <div className="mt-8 flex items-baseline justify-between px-2">
                  <h2 className="text-[22px] font-semibold tracking-[-0.02em] text-tinta">Relaciones raras</h2>
                  <span className="text-[13px] text-gris">documentos</span>
                </div>
                <ul className="mt-4 divide-y divide-black/[0.06] overflow-hidden rounded-2xl bg-white shadow-[0_1px_3px_rgba(0,0,0,0.04)]">
                  {raras.map((a) => (
                    <li key={`${a.source}-${a.target}`}>
                      <button onClick={() => elegirArista(a.source, a.target)}
                              className="group flex w-full items-center gap-3 px-4 py-3 text-left transition hover:bg-alerta/[0.04]">
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[14px] text-tinta">{byId[a.source]?.label}</span>
                          <span className="block truncate text-[14px] text-gris">
                            <span className="mr-1.5 text-alerta">↔</span>{byId[a.target]?.label}
                          </span>
                        </span>
                        <span className="num rounded-full bg-alerta/10 px-2.5 py-0.5 text-[13px] font-semibold text-alerta-texto">{fmt.int(a.docs_global)}</span>
                        <ChevronRight className="h-4 w-4 shrink-0 text-gris-claro" />
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            </motion.div>
          ) : (
            <motion.div key={JSON.stringify(sel)} initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0 }} className="flex min-h-0 flex-1 flex-col">
              <div className="px-7 pb-6 pt-7">
                <div className="flex items-center justify-between gap-3">
                  <div className="eyebrow">{sel.tipo === "nodo" ? "Cuenta" : "Relación"}</div>
                  <button onClick={() => setSel(null)} aria-label="Cerrar"
                          className="-mr-2 grid h-8 w-8 place-items-center rounded-full bg-black/[0.05] text-gris transition hover:bg-black/[0.09] hover:text-tinta">
                    <X className="h-4 w-4" />
                  </button>
                </div>
                {nodo && (
                  <>
                    <div className="mt-2 text-[28px] font-semibold leading-tight tracking-[-0.025em] text-tinta">{nodo.label}</div>
                    <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-[14px] text-gris">
                      <span className="font-mono text-[13px]">{nodo.id}</span><span>·</span><span>{GRUPO_LABEL[nodo.grupo] ?? nodo.grupo}</span>
                    </div>
                    <div className="mt-3 inline-flex items-center gap-2 rounded-full px-3 py-1 text-[13px] font-semibold"
                         style={{ color: colorCom(nodo.comunidad), background: `${colorCom(nodo.comunidad)}14` }}>
                      <span className="h-2 w-2 rounded-full" style={{ background: colorCom(nodo.comunidad) }} />{nombreCom[nodo.comunidad]}
                    </div>
                  </>
                )}
                {sel.tipo === "arista" && (
                  <>
                    <div className="mt-2 text-[24px] font-semibold leading-tight tracking-[-0.02em] text-tinta">
                      {byId[sel.a]?.label}<span className={cn("mx-2", arista?.rara ? "text-alerta" : "text-gris-claro")}>↔</span>{byId[sel.b]?.label}
                    </div>
                    {arista && (
                      <div className="mt-3 text-[15px] text-gris">
                        Juntas en <span className={cn("num font-semibold", arista.rara ? "text-alerta-texto" : "text-tinta")}>{fmt.int(arista.docs_global)}</span> de {fmt.int(totalDocs)} documentos
                      </div>
                    )}
                  </>
                )}
                {docs && (
                  <div className="mt-6 grid grid-cols-2 divide-x divide-black/[0.08] rounded-2xl bg-white py-5 shadow-[0_1px_3px_rgba(0,0,0,0.04)]">
                    <div className="px-5">
                      <div className="num text-[34px] font-semibold leading-none tracking-[-0.04em] text-tinta"><Num value={docs.total} /></div>
                      <div className="mt-2 text-[13px] text-gris">documentos</div>
                    </div>
                    <div className="px-5">
                      <div className="num text-[34px] font-semibold leading-none tracking-[-0.04em] text-tinta"><Num value={docs.monto} format="mxn" /></div>
                      <div className="mt-2 text-[13px] text-gris">monto</div>
                    </div>
                  </div>
                )}
                {docs && docs.usuarios.length > 0 && (
                  <div className="mt-4 flex flex-wrap gap-1.5">
                    {docs.usuarios.slice(0, 6).map((u) => (
                      <Link key={u.usuario} href={`/usuarios/${encodeURIComponent(u.usuario)}${qs}`}
                            className="rounded-full bg-black/[0.05] px-3 py-1 text-[13px] text-tinta transition hover:bg-azul/10 hover:text-azul-texto">
                        <span className="font-mono">{u.usuario}</span> <span className="num text-gris">{u.n}</span>
                      </Link>
                    ))}
                  </div>
                )}
              </div>
              <div className="h-px bg-black/[0.06]" />
              <div className="min-h-0 flex-1 overflow-auto">
                {pending && <div className="flex items-center gap-2 px-7 py-6 text-[15px] text-gris"><Loader2 className="h-4 w-4 animate-spin text-azul" />Buscando documentos</div>}
                {error && <div className="px-7 py-6 text-[15px] text-alerta-texto">{error}</div>}
                {docs && (
                  <ul className="divide-y divide-black/[0.06]">
                    {docs.documentos.map((d, i) => (
                      <motion.li key={d.doc_id} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(i, 12) * 0.03 }}>
                        <Link href={`/documento/${encodeURIComponent(d.doc_id)}${qs}`} className="group flex items-center gap-3 px-7 py-4 transition hover:bg-white/80">
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-mono text-[13px] text-tinta">{d.doc_id}</span>
                              <Prioridad p={d.prioridad} />
                            </div>
                            <div className="mt-1 flex items-center justify-between gap-2 text-[13px] text-gris">
                              <span className="truncate">{d.usuario} · {d.pais} · {fmt.fecha(d.fecha_contable)}</span>
                              <span className="num shrink-0 font-medium text-tinta">{fmt.mxn(d.monto_mxn)}</span>
                            </div>
                            {d.n_reglas > 0 && <div className="mt-2"><Reglas ids={d.reglas_violadas} /></div>}
                          </div>
                          <ChevronRight className="h-4 w-4 shrink-0 text-gris-claro transition group-hover:translate-x-0.5 group-hover:text-gris" />
                        </Link>
                      </motion.li>
                    ))}
                    {docs.total > docs.documentos.length && (
                      <li className="px-7 py-4 text-[13px] text-gris">Top {docs.documentos.length} por score de {fmt.int(docs.total)}</li>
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
