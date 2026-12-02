import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { rpc } from "@/lib/db";
import { qsDe, type SP } from "@/lib/filtros";
import { fmt } from "@/lib/utils";
import { Prioridad, Reglas, type Evidencia } from "@/components/app/common";
import { LineaMensual, UsuarioVsPares } from "@/components/app/charts";
import { InView, Num, Reveal } from "@/components/app/motion";

interface Det {
  usuario: { usuario: string; usuario_nombre: string; area: string; usuario_sociedad: string; tipo_usuario: string; estatus: string; fecha_baja: string | null } | null;
  perfil: { distancia_pares: number | null; n_pares: number | null; combinaciones_exclusivas: number; docs_exclusivos: number } | null;
  pares: string[];
  cuentas: { cuenta: string; cuenta_desc: string; grupo_analisis: string; pct_usuario: number | null; pct_pares: number | null }[];
  mensual: { mes: number; docs: number; docs_excepcion: number }[];
  top: { doc_id: string; fecha_contable: string; sociedad: string; monto_mxn: number; score: number; prioridad: string; reglas_violadas: string[]; explicacion: Evidencia[] }[];
}

export default async function UsuarioPage({ params, searchParams }: { params: { id: string }; searchParams: SP }) {
  const id = decodeURIComponent(params.id);
  const d = await rpc<Det>("app_usuario", { p_usuario: id });
  if (!d.usuario) notFound();
  const u = d.usuario;
  const qs = qsDe(searchParams);
  const docs = d.mensual.reduce((s, m) => s + m.docs, 0);
  const exc = d.mensual.reduce((s, m) => s + m.docs_excepcion, 0);
  const cifras: { v: number | null; t: string; f: "int" | "dec2"; rojo?: boolean }[] = [
    { v: docs, t: "Documentos", f: "int" },
    { v: exc, t: "En excepción", f: "int", rojo: exc > 0 },
    { v: d.perfil?.distancia_pares ?? null, t: "Distancia a pares", f: "dec2", rojo: (d.perfil?.distancia_pares ?? 0) > 0.3 },
    { v: d.perfil?.combinaciones_exclusivas ?? 0, t: "Combos únicos", f: "int" },
  ];
  return (
    <>
      <Link href={`/excepciones${qs ? qs + "&" : "?"}vista=usuarios`} className="group mb-10 inline-flex items-center gap-0.5 text-[15px] text-azul-texto hover:underline">
        <ChevronLeft className="h-4 w-4 transition group-hover:-translate-x-0.5" />Bandeja por usuario
      </Link>

      <Reveal className="mb-20">
        <div className="flex flex-wrap items-center gap-2">
          {u.estatus === "Baja" && <span className="rounded-full bg-alerta/10 px-3 py-1 text-[13px] font-semibold text-alerta-texto">Baja desde {fmt.fecha(u.fecha_baja)}</span>}
          {u.tipo_usuario === "Genérico" && <span className="rounded-full bg-alerta/10 px-3 py-1 text-[13px] font-semibold text-alerta-texto">Usuario genérico</span>}
          <span className="text-[15px] text-gris">{u.area} · {u.tipo_usuario} · {u.usuario_sociedad}</span>
        </div>
        <h1 className="display mt-5 break-words text-[clamp(64px,9vw,128px)] leading-[0.95] tracking-[-0.05em]">{u.usuario}</h1>
        <div className="mt-4 text-[21px] tracking-[-0.015em] text-gris">{u.usuario_nombre}</div>

        <div className="mt-14 grid grid-cols-2 gap-y-10 md:grid-cols-4 md:divide-x md:divide-black/[0.08]">
          {cifras.map((c, i) => (
            <div key={c.t} className={i === 0 ? "md:pr-8" : "md:px-8"}>
              <div className="eyebrow">{c.t}</div>
              <div className={`num mt-2 text-[48px] font-semibold leading-none tracking-[-0.045em] md:text-[56px] ${c.rojo ? "text-alerta-texto" : "text-tinta"}`}>
                {c.v == null ? <span className="text-gris-linea">—</span> : <Num value={c.v} format={c.f} />}
              </div>
            </div>
          ))}
        </div>
      </Reveal>

      <div className="mb-24 grid gap-5 xl:grid-cols-[1.25fr_1fr]">
        <InView className="tile p-8 md:p-10">
          <h2 className="text-[28px] font-semibold tracking-[-0.025em] text-tinta">Contra sus pares</h2>
          <p className="mb-8 mt-1 text-[15px] text-gris">% de documentos que tocan cada cuenta.</p>
          <div className="rounded-3xl bg-white p-6 shadow-tile">
            <UsuarioVsPares data={d.cuentas} />
          </div>
          <div className="mt-5 text-[13px] text-gris">Pares: {d.pares.join(", ") || "sin pares"}</div>
        </InView>
        <InView delay={0.1} className="tile p-8 md:p-10">
          <h2 className="text-[28px] font-semibold tracking-[-0.025em] text-tinta">Su año</h2>
          <p className="mb-8 mt-1 text-[15px] text-gris">Documentos y excepciones por mes.</p>
          <div className="rounded-3xl bg-white p-6 shadow-tile">
            <LineaMensual data={d.mensual} />
          </div>
        </InView>
      </div>

      <InView>
        <h2 className="display mb-8 text-[32px] leading-tight md:text-[40px]">Sus documentos más sospechosos.</h2>
        <ul className="divide-y divide-black/[0.06] overflow-hidden rounded-4xl bg-white shadow-tile">
          {d.top.map((t, i) => (
            <li key={t.doc_id}>
              <Link href={`/documento/${encodeURIComponent(t.doc_id)}${qs}`}
                    className="group grid grid-cols-[28px_minmax(170px,200px)_90px_110px_1fr_auto_16px] items-center gap-5 px-6 py-4 transition-colors hover:bg-gris-suave">
                <span className="num text-[15px] font-semibold text-gris-claro">{i + 1}</span>
                <div className="min-w-0">
                  <div className="truncate font-mono text-[13px] text-azul-texto">{t.doc_id}</div>
                  <div className="text-[13px] text-gris">{fmt.fecha(t.fecha_contable)} · {t.sociedad}</div>
                </div>
                <Prioridad p={t.prioridad} />
                <span className="num text-[15px] font-semibold text-tinta">{fmt.mxn(t.monto_mxn)}</span>
                <span className="line-clamp-1 text-[14px] text-gris">{t.explicacion?.slice(0, 2).map((e) => e.evidencia).join(" · ")}</span>
                <Reglas ids={t.reglas_violadas} />
                <ChevronRight className="h-4 w-4 text-gris-linea transition group-hover:translate-x-0.5 group-hover:text-gris" />
              </Link>
            </li>
          ))}
        </ul>
      </InView>
    </>
  );
}
