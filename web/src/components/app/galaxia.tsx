"use client";

/**
 * "El universo": cada punto es un documento contable real del alcance filtrado.
 * Cada brazo de la galaxia es una sociedad (el número de puntos por brazo es su número de documentos);
 * en rojo los de prioridad alta, en ámbar el resto de los que están en excepción, y el resto tenue en el color de su país.
 * La posición dentro del brazo es decorativa; los conteos no.
 */
import { useEffect, useRef } from "react";
import * as THREE from "three";
import { COLOR_PAIS } from "@/lib/utils";

export interface Brazo { sociedad: string; pais: string; docs: number; docs_excepcion: number; docs_alta: number }

const VERT = /* glsl */ `
  attribute float aSize;
  attribute vec3 aColor;
  attribute float aPulse;
  uniform float uTime;
  uniform float uPixel;
  varying vec3 vColor;
  varying float vAlpha;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    float pulse = aPulse > 0.5 ? 0.75 + 0.45 * sin(uTime * 2.2 + position.x * 0.05 + position.z * 0.05) : 1.0;
    gl_PointSize = aSize * pulse * uPixel * (320.0 / -mv.z);
    gl_Position = projectionMatrix * mv;
    vColor = aColor;
    vAlpha = aPulse > 0.5 ? 1.0 : 0.55;
  }
`;
const FRAG = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;
  void main() {
    vec2 c = gl_PointCoord - 0.5;
    float d = length(c);
    if (d > 0.5) discard;
    float a = smoothstep(0.5, 0.0, d);
    gl_FragColor = vec4(vColor, a * a * vAlpha);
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
    const w = el.clientWidth, h = el.clientHeight;
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(w, h);
    el.appendChild(renderer.domElement);
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(50, w / h, 1, 3000);
    camera.position.set(0, 330, 470);
    camera.lookAt(0, 0, 0);
    // El texto vive a la izquierda: la galaxia se encuadra a la derecha
    const encuadre = (W: number, H: number) => camera.setViewOffset(W, H, W > 900 ? -W * 0.2 : 0, -H * 0.03, W, H);
    encuadre(w, h);

    const total = brazos.reduce((s, b) => s + b.docs, 0);
    const pos = new Float32Array(total * 3);
    const col = new Float32Array(total * 3);
    const size = new Float32Array(total);
    const pulse = new Float32Array(total);
    const r = rnd(42);
    const gauss = () => { let u = 0, v = 0; while (u === 0) u = r(); while (v === 0) v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
    const signal = new THREE.Color("#ff5a36"), ember = new THREE.Color("#f2b544");
    let i = 0;
    brazos.forEach((b, k) => {
      const base = new THREE.Color(COLOR_PAIS[b.pais] ?? "#8b8a85").lerp(new THREE.Color("#ece9e2"), 0.25);
      const ang0 = (k / brazos.length) * Math.PI * 2;
      // Los documentos en excepción se reparten al azar dentro del brazo de su sociedad
      const alta = b.docs_alta, exc = Math.max(0, b.docs_excepcion - b.docs_alta);
      for (let j = 0; j < b.docs; j++, i++) {
        const t = Math.pow(r(), 0.55);
        const rad = 18 + t * 300;
        const spread = (1 - t * 0.6) * 15;
        const a = ang0 + t * 3.4 + gauss() * 0.11;
        pos[i * 3] = Math.cos(a) * rad + gauss() * spread;
        pos[i * 3 + 1] = gauss() * (14 * (1 - t) + 3);
        pos[i * 3 + 2] = Math.sin(a) * rad + gauss() * spread;
        const tipo = j < alta ? 2 : j < alta + exc ? 1 : 0;
        const c = tipo === 2 ? signal : tipo === 1 ? ember : base;
        const dim = tipo ? 1 : 0.55 + 0.4 * (1 - t);
        col[i * 3] = c.r * dim; col[i * 3 + 1] = c.g * dim; col[i * 3 + 2] = c.b * dim;
        size[i] = tipo === 2 ? 8 : tipo === 1 ? 5 : 1.8 + r() * 1.6;
        pulse[i] = tipo === 2 ? 1 : 0;
      }
    });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    geo.setAttribute("aColor", new THREE.BufferAttribute(col, 3));
    geo.setAttribute("aSize", new THREE.BufferAttribute(size, 1));
    geo.setAttribute("aPulse", new THREE.BufferAttribute(pulse, 1));
    const mat = new THREE.ShaderMaterial({
      vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uTime: { value: 0 }, uPixel: { value: renderer.getPixelRatio() } },
    });
    const pts = new THREE.Points(geo, mat);
    scene.add(pts);

    // Núcleo
    const core = new THREE.Sprite(new THREE.SpriteMaterial({
      map: (() => {
        const c = document.createElement("canvas"); c.width = c.height = 128;
        const g = c.getContext("2d")!; const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
        gr.addColorStop(0, "rgba(255,220,200,0.35)"); gr.addColorStop(0.3, "rgba(255,120,80,0.08)"); gr.addColorStop(1, "rgba(0,0,0,0)");
        g.fillStyle = gr; g.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c);
      })(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    }));
    core.scale.set(260, 260, 1);
    scene.add(core);

    const mouse = { x: 0, y: 0 }, cur = { x: 0, y: 0 };
    const onMove = (e: PointerEvent) => {
      const b = el.getBoundingClientRect();
      mouse.x = (e.clientX - b.left) / b.width - 0.5;
      mouse.y = (e.clientY - b.top) / b.height - 0.5;
    };
    window.addEventListener("pointermove", onMove);
    const onResize = () => {
      const W = el.clientWidth, H = el.clientHeight;
      renderer.setSize(W, H); camera.aspect = W / H; encuadre(W, H); camera.updateProjectionMatrix();
    };
    window.addEventListener("resize", onResize);

    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const clock = new THREE.Clock();
    let raf = 0;
    const loop = () => {
      const t = clock.getElapsedTime();
      mat.uniforms.uTime.value = t;
      if (!reduce) pts.rotation.y = t * 0.035;
      cur.x += (mouse.x - cur.x) * 0.04; cur.y += (mouse.y - cur.y) * 0.04;
      camera.position.x = cur.x * 120;
      camera.position.y = 330 - cur.y * 90;
      camera.lookAt(0, 0, 0);
      renderer.render(scene, camera);
      raf = requestAnimationFrame(loop);
    };
    loop();
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("resize", onResize);
      geo.dispose(); mat.dispose(); renderer.dispose();
      el.removeChild(renderer.domElement);
    };
  }, [brazos]);

  return <div ref={ref} className={className} aria-label="Cada punto es un documento; en rojo los de prioridad alta" role="img" />;
}
