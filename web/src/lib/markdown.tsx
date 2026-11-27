import { Fragment } from "react";

/**
 * Renderizador mínimo de Markdown para las cédulas (las generamos nosotros: #, ##, listas, **negritas**, _itálicas_, > notas).
 * No interpreta HTML: todo el texto se escapa por React.
 */
function inline(t: string, key: string) {
  const parts = t.split(/(\*\*[^*]+\*\*|_[^_]+_)/g).filter(Boolean);
  return parts.map((p, i) =>
    p.startsWith("**") ? <strong key={`${key}-${i}`}>{p.slice(2, -2)}</strong>
      : p.startsWith("_") && p.endsWith("_") ? <em key={`${key}-${i}`}>{p.slice(1, -1)}</em>
        : <Fragment key={`${key}-${i}`}>{p}</Fragment>,
  );
}

/** Notas: rojo suave si hablan de riesgo; azul suave en otro caso. */
const ROJAS = /riesgo|alerta|atenci[oó]n|excepci[oó]n|investigar|fraude/i;
const cita = (l: string) =>
  `mt-5 rounded-r-2xl border-l-[3px] px-5 py-3.5 text-[15px] leading-snug print:bg-transparent ${
    ROJAS.test(l) ? "border-alerta bg-alerta/[0.05]" : "border-azul bg-azul/[0.05]"}`;

export function Markdown({ texto }: { texto: string }) {
  const out: React.ReactNode[] = [];
  let lista: string[] = [];
  const flush = (k: number) => {
    if (lista.length) {
      out.push(<ul key={`ul-${k}`} className="my-3 list-disc space-y-1.5 pl-5 marker:text-gris-claro">{lista.map((x, i) => <li key={i}>{inline(x, `li-${k}-${i}`)}</li>)}</ul>);
      lista = [];
    }
  };
  texto.split("\n").forEach((raw, k) => {
    const l = raw.trimEnd();
    if (l.startsWith("- ")) { lista.push(l.slice(2)); return; }
    flush(k);
    if (!l.trim()) return;
    if (l.startsWith("# ")) out.push(<h1 key={k} className="mb-4 text-[34px] font-semibold leading-[1.1] tracking-[-0.03em] text-tinta md:text-[40px]">{inline(l.slice(2), `h1-${k}`)}</h1>);
    else if (l.startsWith("## ")) out.push(<h2 key={k} className="mb-3 mt-10 border-b border-black/[0.08] pb-2.5 text-[21px] font-semibold tracking-[-0.02em] text-tinta">{inline(l.slice(3), `h2-${k}`)}</h2>);
    else if (l.startsWith("> ")) out.push(<div key={k} className={cita(l)}>{inline(l.slice(2), `q-${k}`)}</div>);
    else if (l === "---") out.push(<hr key={k} className="my-8 border-black/[0.08]" />);
    else out.push(<p key={k} className="my-2 leading-[1.6]">{inline(l, `p-${k}`)}</p>);
  });
  flush(-1);
  return <div className="text-[16px] leading-[1.6] text-tinta [&_strong]:font-semibold">{out}</div>;
}
