import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowUpRight } from "lucide-react";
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
  return (
    <>
      <Link href={`/usuarios${qs}`} className="group mb-10 inline-flex items-center gap-2 font-mono text-[10.5px] uppercase tracking-[0.14em] text-muted-foreground transition hover:text-foreground">
        <ArrowLeft className="h-3.5 w-3.5 transition group-hover:-translate-x-0.5" />Usuarios
      </Link>
      <Reveal className="mb-20 flex flex-wrap items-end justify-between gap-10">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            {u.estatus === "Baja" && <span className="rounded-full border border-signal/30 bg-signal/10 px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.1em] text-signal-soft">Baja desde {fmt.fecha(u.fecha_baja)}</span>}
            {u.tipo_usuario === "Genérico" && <span className="rounded-full border border-signal/30 bg-signal/10 px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.1em] text-signal-soft">Usuario genérico</span>}
            <span className="eyebrow">{u.area} · {u.tipo_usuario} · {u.usuario_sociedad}</span>
          </div>
          <h1 className="display mt-4 text-[clamp(56px,7vw,96px)] leading-[0.92]">{u.usuario}</h1>
          <div className="mt-3 text-[15px] text-muted-foreground">{u.usuario_nombre}</div>
        </div>
        <div className="flex gap-12">
          {[
            [docs, "documentos", "int"], [exc, "en excepción", "int"],
            [d.perfil?.distancia_pares ?? null, "distancia a pares", "dec2"], [d.perfil?.combinaciones_exclusivas ?? 0, "combos únicos", "int"],
          ].map(([v, t, f], i) => (
            <div key={t as string}>
              <div className={`display num text-[44px] leading-none ${i === 1 && (v as number) > 0 ? "text-signal-gradient" : "text-gradient"}`}>
                {v == null ? "n/a" : <Num value={v as number} format={f as "int" | "dec2"} />}
              </div>
              <div className="eyebrow mt-2 text-[9.5px]">{t as string}</div>
            </div>
          ))}
        </div>
      </Reveal>

      <div className="mb-20 grid gap-16 xl:grid-cols-[1.2fr_1fr]">
        <InView>
          <div className="mb-6 flex items-baseline gap-4"><span className="font-mono text-[11px] text-signal">01</span><h2 className="display text-[28px] leading-none">Contra sus pares</h2></div>
          <UsuarioVsPares data={d.cuentas} />
          <div className="mt-5 font-mono text-[10.5px] text-muted-foreground">% de documentos que tocan cada cuenta · pares: {d.pares.join(", ") || "sin pares"}</div>
        </InView>
        <InView delay={0.1}>
          <div className="mb-6 flex items-baseline gap-4"><span className="font-mono text-[11px] text-signal">02</span><h2 className="display text-[28px] leading-none">Su año</h2></div>
          <LineaMensual data={d.mensual} />
        </InView>
      </div>

      <InView>
        <div className="mb-6 flex items-baseline gap-4"><span className="font-mono text-[11px] text-signal">03</span><h2 className="display text-[28px] leading-none">Sus documentos más sospechosos</h2></div>
        <ul className="border-t border-white/[0.06]">
          {d.top.map((t) => (
            <li key={t.doc_id}>
              <Link href={`/documento/${encodeURIComponent(t.doc_id)}${qs}`}
                    className="group grid grid-cols-[200px_110px_120px_1fr_auto_20px] items-center gap-6 border-b border-white/[0.04] px-2 py-4 transition hover:bg-white/[0.025]">
                <div><div className="font-mono text-[12px] transition group-hover:text-signal-soft">{t.doc_id}</div><div className="text-[11.5px] text-muted-foreground">{fmt.fecha(t.fecha_contable)} · {t.sociedad}</div></div>
                <Prioridad p={t.prioridad} />
                <span className="num text-[14px]">{fmt.mxn(t.monto_mxn)}</span>
                <span className="line-clamp-1 text-[12.5px] text-muted-foreground">{t.explicacion?.slice(0, 2).map((e) => e.evidencia).join(" · ")}</span>
                <Reglas ids={t.reglas_violadas} />
                <ArrowUpRight className="h-4 w-4 text-muted-foreground opacity-0 transition group-hover:opacity-100" />
              </Link>
            </li>
          ))}
        </ul>
      </InView>
    </>
  );
}
