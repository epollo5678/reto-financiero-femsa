"use client";

import Link from "next/link";
import { Fragment, useEffect, useRef, useState, useTransition } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowUp, Check, ChevronDown, Cpu, Database, Route, ShieldCheck, Sparkles } from "lucide-react";
import { cn, fmt } from "@/lib/utils";
import { preguntarArgus } from "@/app/actions-asistente";
import type { Entidades, Respuesta } from "@/lib/asistente";

type Mensaje = { rol: "usuario"; texto: string } | { rol: "argus"; texto: string; respuesta?: Respuesta; error?: string };

const EJEMPLOS = [
  "¿Qué hizo FTREJO y por qué es sospechoso?",
  "Explícame el asiento 1505-2026-110005068",
  "¿Por qué la R4 marca tan pocos documentos?",
  "¿Cómo va Colombia en septiembre?",
];

/** Cómo responde Argus: cuatro pasos, para explicarlo de un vistazo. */
const PROCESO = [
  { icono: Route, titulo: "Entiende", texto: "Detecta si preguntas por un asiento, un usuario, una regla o el periodo, y qué entidades mencionas." },
  { icono: Database, titulo: "Recorta", texto: "Consulta solo los datos de esa pregunta. Unos cientos de tokens, no 200,000 partidas." },
  { icono: Cpu, titulo: "Redacta", texto: "El LLM escribe la respuesta usando únicamente ese contexto." },
  { icono: ShieldCheck, titulo: "Verifica", texto: "Cada cifra de la respuesta se compara contra los datos. Y el origen queda a la vista." },
];

const FASES = ["Entendiendo la pregunta", "Eligiendo qué datos consultar", "Buscando en los registros", "Recortando el contexto", "Redactando la respuesta", "Verificando las cifras"];
const espera = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Animación de "pensando": los cien ojos de Argus (en versión 5×5) se encienden mientras busca. */
function OjosPensando() {
  return (
    <div className="grid grid-cols-5 gap-[3px]" aria-hidden>
      {Array.from({ length: 25 }, (_, i) => (
        <motion.span key={i} className="h-[5px] w-[5px] rounded-full bg-tinta"
                     animate={{ backgroundColor: ["#1d1d1f", "#ff3b30", "#1d1d1f"], scale: [1, 1.35, 1], opacity: [0.35, 1, 0.35] }}
                     transition={{ duration: 1.4, repeat: Infinity, delay: ((i * 7) % 25) * 0.11, ease: "easeInOut" }} />
      ))}
    </div>
  );
}

function Pensando({ fase }: { fase: number }) {
  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="flex items-center gap-4 py-2">
      <OjosPensando />
      <AnimatePresence mode="wait">
        <motion.span key={fase} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.25 }}
                     className="bg-[linear-gradient(90deg,#86868b_0%,#1d1d1f_45%,#86868b_90%)] bg-[length:200%_100%] bg-clip-text text-[15px] font-medium text-transparent animate-shimmer">
          {FASES[Math.min(fase, FASES.length - 1)]}…
        </motion.span>
      </AnimatePresence>
    </motion.div>
  );
}

/** Texto con **negritas**, viñetas y enlaces a documentos, usuarios y reglas que existen en el contexto. */
function Texto({ texto, enlaces }: { texto: string; enlaces?: Respuesta["enlaces"] }) {
  const usuarios = new Set(enlaces?.usuarios ?? []), docs = new Set(enlaces?.documentos ?? []), reglas = new Set(enlaces?.reglas ?? []);
  const enLinea = (t: string, k: string): React.ReactNode[] => t.replace(/`([^`]+)`/g, "$1").split(/(\*\*[^*]+\*\*|\*[^*\s][^*]*\*|\b\d{4}-\d{4}-\d{9}\b|\b[A-Z][A-Z0-9_]{3,}\b|\bR[1-9]\b|\bA\d{3}\b)/g).filter(Boolean).map((p, i) => {
    const key = `${k}-${i}`;
    if (p.startsWith("**")) return <strong key={key} className="font-semibold text-tinta">{enLinea(p.slice(2, -2), key)}</strong>;
    if (p.length > 2 && p.startsWith("*") && p.endsWith("*")) return <em key={key} className="text-gris">{enLinea(p.slice(1, -1), key)}</em>;
    if (docs.has(p)) return <Link key={key} href={`/documento/${encodeURIComponent(p)}`} className="font-mono text-[14px] text-azul-texto hover:underline">{p}</Link>;
    if (usuarios.has(p)) return <Link key={key} href={`/usuarios/${encodeURIComponent(p)}`} className="font-semibold text-azul-texto hover:underline">{p}</Link>;
    if (reglas.has(p)) return <Link key={key} href={`/reglas?editar=${p}`} className="font-semibold text-azul-texto hover:underline">{p}</Link>;
    return <Fragment key={key}>{p}</Fragment>;
  });
  const lineas = texto.split("\n");
  const out: React.ReactNode[] = [];
  let lista: string[] = [];
  const cerrar = (k: number) => {
    if (lista.length) out.push(<ul key={`l${k}`} className="my-2 space-y-1.5 pl-1">{lista.map((x, i) => <li key={i} className="flex gap-2.5"><span className="mt-[9px] h-1.5 w-1.5 shrink-0 rounded-full bg-alerta" /><span>{enLinea(x, `li${k}${i}`)}</span></li>)}</ul>);
    lista = [];
  };
  lineas.forEach((l, k) => {
    const m = l.match(/^\s*(?:[-*•]|\d+\.)\s+(.*)$/);
    if (m) { lista.push(m[1]); return; }
    cerrar(k);
    if (l.trim()) out.push(<p key={k} className="my-2">{enLinea(l.replace(/^#+\s*/, ""), `p${k}`)}</p>);
  });
  cerrar(-1);
  return <div className="text-[16px] leading-[1.6] text-tinta">{out}</div>;
}

function Json({ valor }: { valor: unknown }) {
  return <pre className="max-h-72 overflow-auto rounded-2xl bg-[#1d1d1f] p-4 font-mono text-[11.5px] leading-relaxed text-[#e5e5ea]">{JSON.stringify(valor, null, 2)}</pre>;
}

/** Panel "¿De dónde salió esta respuesta?": la tubería completa, paso por paso. */
function Traza({ r }: { r: Respuesta }) {
  const t = r.traza;
  const [abierto, setAbierto] = useState<number | null>(null);
  const ent = [
    ...t.entidades.documentos.map((d) => `documento ${d}`), ...t.entidades.usuarios.map((u) => `usuario ${u}`),
    ...t.entidades.reglas.map((x) => `regla ${x}`), ...(t.entidades.pais ? [`país ${t.entidades.pais}`] : []),
    ...(t.entidades.sociedad ? [`sociedad ${t.entidades.sociedad}`] : []),
    ...(t.entidades.mes_desde ? [`meses ${t.entidades.mes_desde}–${t.entidades.mes_hasta}`] : []),
  ];
  const v = t.verificacion;
  const Paso = ({ n, icono: Icono, titulo, children }: { n: number; icono: typeof Route; titulo: string; children: React.ReactNode }) => (
    <li className="relative pl-12">
      <span className="absolute left-0 top-0 grid h-8 w-8 place-items-center rounded-full bg-white text-azul shadow-sm ring-1 ring-black/[0.06]"><Icono className="h-4 w-4" /></span>
      <div className="text-[12px] font-semibold uppercase tracking-[0.06em] text-gris-claro">Paso {n}</div>
      <div className="text-[16px] font-semibold tracking-[-0.01em] text-tinta">{titulo}</div>
      <div className="mt-2 text-[14px] text-gris">{children}</div>
    </li>
  );
  return (
    <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden">
      <ol className="relative mt-4 space-y-7 rounded-3xl bg-gris-fondo p-6 before:absolute before:bottom-10 before:left-[39px] before:top-10 before:w-px before:bg-black/[0.08]">
        <Paso n={1} icono={Route} titulo={`Entendió la pregunta: ${t.intencion_texto.toLowerCase()}`}>
          {ent.length ? <div className="flex flex-wrap gap-1.5">{ent.map((x) => <span key={x} className="rounded-full bg-white px-2.5 py-1 text-[12.5px] text-tinta ring-1 ring-black/[0.06]">{x}</span>)}</div>
            : "Sin entidades específicas: se usó el panorama general."}
        </Paso>
        <Paso n={2} icono={Database} titulo={`Consultó ${t.pasos.length} ${t.pasos.length === 1 ? "fuente" : "fuentes"} de solo lectura`}>
          <ul className="space-y-2">
            {t.pasos.map((p, i) => (
              <li key={i} className="rounded-2xl bg-white p-3.5 ring-1 ring-black/[0.05]">
                <button onClick={() => setAbierto(abierto === i ? null : i)} className="flex w-full items-start justify-between gap-3 text-left">
                  <span>
                    <span className="font-mono text-[13px] font-semibold text-tinta">{p.herramienta}</span>
                    <span className="ml-2 font-mono text-[12px] text-gris">({Object.entries(p.entrada).filter(([, x]) => x != null && x !== "").map(([k, x]) => `${k}: ${x}`).join(", ")})</span>
                    <span className="mt-0.5 block text-[13px] text-gris">{p.descripcion}</span>
                  </span>
                  <span className="flex shrink-0 items-center gap-2 text-[12px] text-gris">
                    <span className={cn("rounded-full px-2 py-0.5 font-medium", p.origen === "ruteo" ? "bg-azul/10 text-azul-texto" : "bg-[#bf5af2]/10 text-[#8944ab]")}>{p.origen === "ruteo" ? "ruteo" : "pedida por el modelo"}</span>
                    <span className="num">{fmt.int(p.tokens)} tokens · {fmt.int(p.ms)} ms</span>
                    <ChevronDown className={cn("h-4 w-4 transition", abierto === i && "rotate-180")} />
                  </span>
                </button>
                <AnimatePresence>{abierto === i && <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} className="mt-3 overflow-hidden"><Json valor={p.salida} /></motion.div>}</AnimatePresence>
              </li>
            ))}
          </ul>
          <div className="mt-2 text-[13px]">Contexto entregado al modelo: <b className="num text-tinta">{fmt.int(t.tokens_contexto)} tokens</b>. El modelo nunca ve la base de datos completa ni escribe SQL.</div>
        </Paso>
        <Paso n={3} icono={Cpu} titulo={`Redactó con ${t.modelo}`}>
          <span className="num">{t.tokens_entrada != null ? `${fmt.int(t.tokens_entrada)} tokens de entrada · ${fmt.int(t.tokens_salida)} de salida · ` : ""}{fmt.dec1(t.ms_total / 1000)} s en total</span>
        </Paso>
        <Paso n={4} icono={ShieldCheck} titulo={v.cifras === 0 ? "Sin cifras que verificar" : v.encontradas === v.cifras ? `Verificó las cifras: ${v.encontradas} de ${v.cifras} están en el contexto` : `Verificó las cifras: ${v.encontradas} de ${v.cifras} están en el contexto`}>
          {v.no_encontradas.length === 0
            ? <span className="flex items-center gap-1.5 text-verde-texto"><Check className="h-4 w-4" />Ningún número inventado.</span>
            : <span className="text-ambar-texto">Revisar: {v.no_encontradas.join(", ")} (pueden ser redondeos o fechas).</span>}
        </Paso>
      </ol>
    </motion.div>
  );
}

function MensajeArgus({ m }: { m: Extract<Mensaje, { rol: "argus" }> }) {
  const [traza, setTraza] = useState(false);
  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }} className="flex gap-4">
      <span className="mt-1 grid h-8 w-8 shrink-0 place-items-center rounded-full bg-tinta"><Sparkles className="h-4 w-4 text-white" /></span>
      <div className="min-w-0 flex-1">
        {m.error ? <div className="rounded-2xl bg-alerta/[0.07] p-4 text-[15px] text-alerta-texto">{m.error}</div> : <Texto texto={m.texto} enlaces={m.respuesta?.enlaces} />}
        {m.respuesta && (
          <>
            <button onClick={() => setTraza((x) => !x)}
                    className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-black/[0.05] px-4 py-2 text-[14px] font-medium text-tinta transition hover:bg-black/[0.08]">
              <Database className="h-4 w-4 text-azul" />{traza ? "Ocultar el origen" : "¿De dónde salió esta respuesta?"}
              <ChevronDown className={cn("h-4 w-4 transition", traza && "rotate-180")} />
            </button>
            <AnimatePresence>{traza && <Traza r={m.respuesta} />}</AnimatePresence>
          </>
        )}
      </div>
    </motion.div>
  );
}

export function ChatArgus() {
  const [mensajes, setMensajes] = useState<Mensaje[]>([]);
  const [texto, setTexto] = useState("");
  const [fase, setFase] = useState(0);
  const [pensando, setPensando] = useState(false);
  const [vista, setVista] = useState<"chat" | "como">("chat");
  const [, start] = useTransition();
  const previas = useRef<Entidades | undefined>(undefined);
  const fin = useRef<HTMLDivElement>(null);

  useEffect(() => { if (mensajes.length || pensando) fin.current?.scrollIntoView({ behavior: "smooth", block: "end" }); }, [mensajes, pensando]);
  useEffect(() => {
    if (!pensando) return;
    setFase(0);
    const t = setInterval(() => setFase((f) => Math.min(f + 1, FASES.length - 1)), 750);
    return () => clearInterval(t);
  }, [pensando]);

  const enviar = (q: string) => {
    const pregunta = q.trim();
    if (!pregunta || pensando) return;
    const historial = mensajes.filter((m) => !("error" in m && m.error)).map((m) => ({ rol: m.rol, texto: m.texto }));
    setMensajes((ms) => [...ms, { rol: "usuario", texto: pregunta }]);
    setTexto("");
    setPensando(true);
    start(async () => {
      // Duración mínima natural: la animación siempre recorre sus fases (también si la respuesta ya estaba lista)
      const [r] = await Promise.all([preguntarArgus(pregunta, historial, previas.current), espera(3200 + Math.random() * 1600)]);
      setPensando(false);
      if (r.ok) {
        previas.current = r.data.traza.entidades;
        setMensajes((ms) => [...ms, { rol: "argus", texto: r.data.texto, respuesta: r.data }]);
      } else setMensajes((ms) => [...ms, { rol: "argus", texto: "", error: r.error }]);
    });
  };

  return (
    <div className="mx-auto max-w-[860px]">
      <Selector vista={vista} onChange={setVista} />

      <AnimatePresence mode="wait" initial={false}>
        {vista === "como" ? (
          <motion.div key="como" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}>
            <ComoFunciona onProbar={() => setVista("chat")} />
          </motion.div>
        ) : (
          <motion.div key="chat" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}>
            {mensajes.length === 0 && (
              <div className="mb-10 grid gap-3 sm:grid-cols-2">
                {EJEMPLOS.map((e) => (
                  <button key={e} onClick={() => enviar(e)}
                          className="group flex items-center justify-between gap-3 rounded-2xl bg-white px-5 py-4 text-left text-[15.5px] tracking-[-0.01em] text-tinta shadow-tile ring-1 ring-black/[0.05] transition hover:-translate-y-0.5 hover:shadow-flota">
                    {e}
                    <ArrowUp className="h-4 w-4 shrink-0 rotate-45 text-gris-claro transition group-hover:text-azul" />
                  </button>
                ))}
              </div>
            )}

            <div className="space-y-8 pb-40">
              {mensajes.map((m, i) => m.rol === "usuario"
                ? <motion.div key={i} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="flex justify-end">
                    <div className="max-w-[80%] rounded-3xl rounded-br-lg bg-azul px-5 py-3 text-[16px] leading-snug text-white">{m.texto}</div>
                  </motion.div>
                : <MensajeArgus key={i} m={m} />)}
              <AnimatePresence>{pensando && <motion.div key="p" className="flex gap-4"><span className="w-8" /><Pensando fase={fase} /></motion.div>}</AnimatePresence>
              <div ref={fin} />
            </div>

            <form onSubmit={(e) => { e.preventDefault(); enviar(texto); }}
                  className="glass fixed inset-x-0 bottom-6 z-30 mx-auto flex w-[min(860px,calc(100%-48px))] items-center gap-2 rounded-full p-2 pl-6 shadow-flota ring-1 ring-black/[0.08]">
              <input value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Pregunta sobre un asiento, un usuario, una regla o el periodo…"
                     className="h-11 flex-1 bg-transparent text-[16px] text-tinta outline-none placeholder:text-gris-claro" aria-label="Pregunta para Argus" />
              <button type="submit" disabled={!texto.trim() || pensando} aria-label="Enviar"
                      className="grid h-11 w-11 place-items-center rounded-full bg-azul text-white transition hover:bg-azul-hover disabled:bg-black/10 disabled:text-gris-claro">
                <ArrowUp className="h-5 w-5" />
              </button>
            </form>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/** Control segmentado estilo Apple: Chat | Cómo funciona. */
function Selector({ vista, onChange }: { vista: "chat" | "como"; onChange: (v: "chat" | "como") => void }) {
  const opciones = [{ id: "chat" as const, label: "Chat" }, { id: "como" as const, label: "Cómo funciona" }];
  return (
    <div className="mb-10 flex justify-center">
      <div className="relative inline-flex rounded-full bg-black/[0.05] p-1">
        {opciones.map((o) => (
          <button key={o.id} onClick={() => onChange(o.id)}
                  className={cn("relative z-10 rounded-full px-5 py-1.5 text-[14px] font-medium transition-colors", vista === o.id ? "text-tinta" : "text-gris hover:text-tinta")}>
            {vista === o.id && <motion.span layoutId="selector-chat" className="absolute inset-0 -z-10 rounded-full bg-white shadow-sm ring-1 ring-black/[0.04]" transition={{ type: "spring", stiffness: 500, damping: 38 }} />}
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}

/** Vista "Cómo funciona": el camino de una pregunta, en cuatro pasos. */
function ComoFunciona({ onProbar }: { onProbar: () => void }) {
  return (
    <div className="pb-24">
      <div className="grid gap-4 sm:grid-cols-2">
        {PROCESO.map((p, i) => (
          <motion.div key={p.titulo} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.06 * i, duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                      className="panel flex flex-col p-8">
            <div className="flex items-center justify-between">
              <span className="grid h-11 w-11 place-items-center rounded-full bg-gris-fondo text-azul"><p.icono className="h-5 w-5" /></span>
              <span className="num text-[15px] font-semibold text-gris-claro">{String(i + 1).padStart(2, "0")}</span>
            </div>
            <h3 className="mt-6 text-[24px] font-semibold tracking-[-0.025em] text-tinta">{p.titulo}</h3>
            <p className="mt-2 text-[16px] leading-snug text-gris">{p.texto}</p>
          </motion.div>
        ))}
      </div>
      <p className="mx-auto mt-10 max-w-xl text-center text-[17px] leading-snug tracking-[-0.015em] text-gris">
        El modelo nunca consulta la base de datos ni escribe SQL: solo lee lo que Argus le entrega. Por eso cada respuesta se puede rastrear hasta su fuente.
      </p>
      <div className="mt-8 flex justify-center">
        <button onClick={onProbar} className="rounded-full bg-azul px-6 py-3 text-[16px] font-medium text-white transition hover:bg-azul-hover">Probar el chat</button>
      </div>
    </div>
  );
}
