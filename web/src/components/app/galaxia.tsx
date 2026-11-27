"use client";

/**
 * "El universo": cada punto es un documento contable real del alcance filtrado.
 * Los puntos forman una esfera dividida en gajos: cada gajo es una sociedad y su ancho es proporcional
 * a su número de documentos. En rojo los de prioridad alta, en ámbar el resto de las excepciones;
 * los demás, puntos finos de tinta. La posición dentro del gajo es decorativa; los conteos no.
 * Pensada para fondo blanco: mezcla normal (no aditiva), puntos nítidos con borde antialias.
 */
import { useEffect, useRef } from "react";
import * as THREE from "three";

export interface Brazo { sociedad: string; pais: string; docs: number; docs_excepcion: number; docs_alta: number }

const R = 150;
const DIST = 620;

const VERT = /* glsl */ `
  attribute float aSize;
  attribute vec3 aColor;
  attribute float aTipo;
  uniform float uTime;
  uniform float uPixel;
  uniform float uAnim;
  varying vec3 vColor;
  varying float vAlpha;
  varying float vSize;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    // 0 = cara frontal, 1 = cara trasera (la esfera se lee en volumen)
    float depth = clamp((-mv.z - (${DIST.toFixed(1)} - ${R.toFixed(1)})) / ${(2 * R).toFixed(1)}, 0.0, 1.0);
    float pulse = aTipo > 1.5 ? 1.0 + uAnim * 0.18 * sin(uTime * 2.0 + position.x * 0.07 + position.y * 0.05) : 1.0;
    float s = aSize * pulse * uPixel * (${DIST.toFixed(1)} / -mv.z);
    gl_PointSize = max(s, 1.0);
    gl_Position = projectionMatrix * mv;
    vColor = aColor;
    vSize = gl_PointSize;
    float front = aTipo > 0.5 ? 1.0 : 0.62;
    float back = aTipo > 0.5 ? 0.22 : 0.07;
    vAlpha = mix(front, back, smoothstep(0.15, 0.85, depth));
  }
`;
const FRAG = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;
  varying float vSize;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    float aa = 1.0 / max(vSize, 1.0);
    float a = 1.0 - smoothstep(0.5 - aa, 0.5, d);
    if (a <= 0.0) discard;
    gl_FragColor = vec4(vColor, a * vAlpha);
  }
`;

function rnd(seed: number) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

export function Galaxia({ brazos, className }: { brazos: Brazo[]; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let w = el.clientWidth, h = el.clientHeight;
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setClearColor(0xffffff, 0);
    renderer.setSize(w, h);
    el.appendChild(renderer.domElement);
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(34, w / h, 1, 3000);
    camera.position.set(0, 0, DIST);
    camera.lookAt(0, 0, 0);
    // Si el lienzo es bajo, la esfera se ajusta para no cortarse
    const encuadre = () => {
      const visible = 2 * DIST * Math.tan(THREE.MathUtils.degToRad(17));
      camera.zoom = Math.min(1, (visible * camera.aspect) / (R * 2.9));
      camera.updateProjectionMatrix();
    };
    encuadre();

    // ── Puntos: normales primero, luego excepciones y al final prioridad alta (se pintan encima) ──
    const total = brazos.reduce((s, b) => s + b.docs, 0);
    const pos = new Float32Array(total * 3);
    const col = new Float32Array(total * 3);
    const size = new Float32Array(total);
    const tipo = new Float32Array(total);
    const r = rnd(42);
    const gauss = () => { let u = 0, v = 0; while (u === 0) u = r(); while (v === 0) v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
    const tinta = new THREE.Color("#1d1d1f"), alerta = new THREE.Color("#ff3b30"), ambar = new THREE.Color("#ff9f0a");
    const GAP = brazos.length > 1 ? 0.07 : 0;
    const util = Math.PI * 2 - GAP * brazos.length;
    type P = { x: number; y: number; z: number; t: number };
    const capas: P[][] = [[], [], []];
    let phi = 0;
    brazos.forEach((b) => {
      const ancho = total ? (b.docs / total) * util : 0;
      const alta = b.docs_alta, exc = Math.max(0, b.docs_excepcion - b.docs_alta);
      for (let j = 0; j < b.docs; j++) {
        const t = j < alta ? 2 : j < alta + exc ? 1 : 0;
        const lon = phi + r() * ancho;
        const y = r() * 2 - 1; // uniforme sobre la esfera
        const rr = Math.sqrt(1 - y * y);
        const rad = R + gauss() * (t ? 2.2 : 1.4);
        capas[t].push({ x: Math.cos(lon) * rr * rad, y: y * rad, z: Math.sin(lon) * rr * rad, t });
      }
      phi += ancho + GAP;
    });
    let i = 0;
    for (const capa of capas) {
      for (const p of capa) {
        pos[i * 3] = p.x; pos[i * 3 + 1] = p.y; pos[i * 3 + 2] = p.z;
        const c = p.t === 2 ? alerta : p.t === 1 ? ambar : tinta;
        col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
        size[i] = p.t === 2 ? 3.6 : p.t === 1 ? 2.6 : 1.25 + r() * 0.45;
        tipo[i] = p.t;
        i++;
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    geo.setAttribute("aColor", new THREE.BufferAttribute(col, 3));
    geo.setAttribute("aSize", new THREE.BufferAttribute(size, 1));
    geo.setAttribute("aTipo", new THREE.BufferAttribute(tipo, 1));
    const mat = new THREE.ShaderMaterial({
      vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, depthTest: false,
      blending: THREE.NormalBlending,
      uniforms: { uTime: { value: 0 }, uPixel: { value: renderer.getPixelRatio() }, uAnim: { value: reduce ? 0 : 1 } },
    });
    const esfera = new THREE.Points(geo, mat);

    // Órbita fina alrededor del ecuador (decorativa, como un render de producto)
    const orbitaGeo = new THREE.BufferGeometry().setFromPoints(
      Array.from({ length: 257 }, (_, k) => {
        const a = (k / 256) * Math.PI * 2;
        return new THREE.Vector3(Math.cos(a) * R * 1.32, 0, Math.sin(a) * R * 1.32);
      }),
    );
    const orbitaMat = new THREE.LineBasicMaterial({ color: 0x1d1d1f, transparent: true, opacity: 0.12, depthWrite: false });
    const orbita = new THREE.Line(orbitaGeo, orbitaMat);

    const grupo = new THREE.Group();
    grupo.add(esfera, orbita);
    grupo.rotation.x = 0.38;
    grupo.rotation.z = -0.12;
    scene.add(grupo);

    // ── Interacción: parallax suave con el puntero ──
    const mouse = { x: 0, y: 0 }, cur = { x: 0, y: 0 };
    const onMove = (e: PointerEvent) => {
      mouse.x = e.clientX / window.innerWidth - 0.5;
      mouse.y = e.clientY / window.innerHeight - 0.5;
    };
    if (!reduce) window.addEventListener("pointermove", onMove);

    const render = () => renderer.render(scene, camera);
    const onResize = () => {
      w = el.clientWidth; h = el.clientHeight;
      renderer.setSize(w, h); camera.aspect = w / h; encuadre();
      if (reduce) render();
    };
    window.addEventListener("resize", onResize);

    // Solo se anima mientras está en pantalla
    let visible = true;
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; });
    io.observe(el);

    const clock = new THREE.Clock();
    let raf = 0;
    const loop = () => {
      raf = requestAnimationFrame(loop);
      if (!visible) return;
      const t = clock.getElapsedTime();
      mat.uniforms.uTime.value = t;
      cur.x += (mouse.x - cur.x) * 0.035; cur.y += (mouse.y - cur.y) * 0.035;
      esfera.rotation.y = t * 0.06 + cur.x * 0.5;
      grupo.rotation.x = 0.38 + cur.y * 0.22;
      camera.position.x = cur.x * 40;
      camera.position.y = -cur.y * 30;
      camera.lookAt(0, 0, 0);
      render();
    };
    if (reduce) {
      esfera.rotation.y = 0.6;
      render();
    } else loop();

    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("resize", onResize);
      geo.dispose(); mat.dispose(); orbitaGeo.dispose(); orbitaMat.dispose(); renderer.dispose();
      el.removeChild(renderer.domElement);
    };
  }, [brazos]);

  return <div ref={ref} className={className} aria-label="Cada punto es un documento; cada gajo, una sociedad; en rojo los de prioridad alta" role="img" />;
}
