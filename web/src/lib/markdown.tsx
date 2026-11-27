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

export function Markdown({ texto }: { texto: string }) {
  const out: React.ReactNode[] = [];
  let lista: string[] = [];
  const flush = (k: number) => {
    if (lista.length) {
      out.push(<ul key={`ul-${k}`} className="my-2 list-disc space-y-1 pl-5">{lista.map((x, i) => <li key={i}>{inline(x, `li-${k}-${i}`)}</li>)}</ul>);
      lista = [];
    }
  };
  texto.split("\n").forEach((raw, k) => {
    const l = raw.trimEnd();
    if (l.startsWith("- ")) { lista.push(l.slice(2)); return; }
    flush(k);
    if (!l.trim()) return;
    if (l.startsWith("# ")) out.push(<h1 key={k} className="mb-3 text-xl font-semibold tracking-tight">{inline(l.slice(2), `h1-${k}`)}</h1>);
    else if (l.startsWith("## ")) out.push(<h2 key={k} className="mb-2 mt-8 border-b border-[#d9d4c7] pb-1.5 text-[15px] font-semibold">{inline(l.slice(3), `h2-${k}`)}</h2>);
    else if (l.startsWith("> ")) out.push(<div key={k} className="mt-4 border-l-2 border-[#ff5a36] bg-[#ff5a36]/[0.06] px-4 py-3 text-[13px]">{inline(l.slice(2), `q-${k}`)}</div>);
    else if (l === "---") out.push(<hr key={k} className="my-6 border-[#d9d4c7]" />);
    else out.push(<p key={k} className="my-1.5 leading-relaxed">{inline(l, `p-${k}`)}</p>);
  });
  flush(-1);
  return <div className="text-[14.5px] leading-relaxed">{out}</div>;
}
