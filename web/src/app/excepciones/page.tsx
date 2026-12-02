import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { rpc } from "@/lib/db";
import { filtroDe, qsDe, str, type SP } from "@/lib/filtros";
import { argsBandeja, type Bandeja } from "@/lib/bandeja";
import { fmt } from "@/lib/utils";
import { Tip } from "@/components/ui";
import { Empty, Prioridad, Reglas, Veredicto } from "@/components/app/common";
import { BandejaControles, Paginacion } from "@/components/app/bandeja-controles";
import { Bar, Num, Reveal } from "@/components/app/motion";
import { BandejaUsuarios, type UsuarioRiesgo } from "@/components/app/bandeja-usuarios";
import { cn } from "@/lib/utils";

/** Interruptor de vista de la bandeja: por documento o por usuario (se conserva el alcance de la URL). */
function Vistas({ sp, actual }: { sp: SP; actual: "documentos" | "usuarios" }) {
  const op = [["documentos", "Por documento"], ["usuarios", "Por usuario"]] as const;
  return (
    <div className="mb-10 flex justify-center">
      <div className="inline-flex rounded-full bg-black/[0.05] p-1">
        {op.map(([v, t]) => (
          <Link key={v} href={`/excepciones${qsDe(sp, { vista: v === "documentos" ? null : v, pagina: null, estado: null, regla: null, texto: null })}`}
                className={cn("rounded-full px-5 py-2 text-[15px] font-medium transition", actual === v ? "bg-white text-tinta shadow-sm" : "text-gris hover:text-tinta")}>
            {t}
          </Link>
        ))}
      </div>
    </div>
  );
}

const TAM = 50;
const COLS = "grid-cols-[minmax(200px,1.15fr)_96px_minmax(140px,0.9fr)_112px_132px_minmax(220px,1.6fr)_112px_16px]";

export default async function ExcepcionesPage({ searchParams }: { searchParams: SP }) {
  if (str(searchParams.vista) === "usuarios") {
    const us = await rpc<UsuarioRiesgo[]>("app_usuarios", { f: filtroDe(searchParams) });
    const conAlta = us.filter((u) => u.docs_alta > 0).length;
    return (
      <>
        <Vistas sp={searchParams} actual="usuarios" />
        <Reveal className="mb-14 text-center">
          <div className="text-[17px] font-semibold tracking-[-0.02em] text-alerta">Bandeja por usuario</div>
          <h1 className="display mx-auto mt-3 max-w-4xl text-[52px] leading-[1.04] md:text-[68px]">
            <span className="num text-signal-gradient"><Num value={conAlta} /></span> usuarios tienen
            <br className="hidden md:block" /> documentos en prioridad alta.
          </h1>
          <p className="mx-auto mt-5 max-w-xl text-[19px] leading-[1.45] tracking-[-0.015em] text-gris">
            Arriba, quien tiene más proporción de documentos raros. El motivo, en palabras. Abre uno para ver su historia.
          </p>
        </Reveal>
        <BandejaUsuarios usuarios={us} qs={qsDe(searchParams, { vista: null })} />
      </>
    );
  }
  const args = argsBandeja(searchParams, TAM);
  const [b, reglas] = await Promise.all([
    rpc<Bandeja>("app_bandeja", args),
    rpc<{ id: string; nombre: string; activa: boolean }[]>("app_reglas"),
  ]);
  const qs = qsDe(searchParams);
  const maxScore = Math.max(...b.filas.map((d) => d.score), 1);
  const altas = b.filas.filter((d) => d.prioridad === "alta").length;
  return (
    <>
      <Vistas sp={searchParams} actual="documentos" />
      {/* ── Héroe: la cifra es el titular ─────────────────────── */}
      <Reveal className="mb-16 text-center">
        <div className="text-[17px] font-semibold tracking-[-0.02em] text-alerta">Bandeja de excepciones</div>
        <h1 className="display mx-auto mt-3 max-w-4xl text-[56px] leading-[1.03] md:text-[76px]">
          <span className="num text-signal-gradient"><Num value={b.total} /></span> documentos
          <br className="hidden md:block" /> piden atención.
        </h1>
        <p className="mx-auto mt-5 max-w-xl text-[19px] leading-[1.45] tracking-[-0.015em] text-gris">
          Ordenados por qué tan raros son. Abre uno y decide.
        </p>
        <div className="mx-auto mt-12 grid max-w-3xl grid-cols-3 divide-x divide-black/[0.08]">
          <div className="px-4">
            <div className="num text-[40px] font-semibold leading-none tracking-[-0.04em] text-tinta md:text-[48px]"><Num value={b.total} /></div>
            <div className="mt-2 text-[14px] text-gris">documentos</div>
          </div>
          <div className="px-4">
            <div className="num text-[40px] font-semibold leading-none tracking-[-0.04em] text-tinta md:text-[48px]"><Num value={b.monto} format="mxn" /></div>
            <div className="mt-2 text-[14px] text-gris">monto en revisión</div>
          </div>
          <div className="px-4">
            <div className="num text-[40px] font-semibold leading-none tracking-[-0.04em] text-alerta md:text-[48px]"><Num value={altas} /></div>
            <div className="mt-2 text-[14px] text-gris">prioridad alta en esta página</div>
          </div>
        </div>
      </Reveal>

      <div className="glass sticky top-[102px] z-20 -mx-3 mb-6 rounded-3xl px-3 py-2.5">
        <BandejaControles reglas={reglas.filter((r) => r.activa)} />
      </div>

      {b.filas.length === 0 ? (
        <Empty>Nada con estos filtros.</Empty>
      ) : (
        <Reveal delay={0.15}>
          <div className="overflow-hidden rounded-4xl bg-white shadow-tile ring-1 ring-black/[0.04]">
            <div className="overflow-x-auto">
              <div className="min-w-[1080px]">
                <div className={`grid ${COLS} items-center gap-4 border-b border-black/[0.06] bg-gris-suave px-7 py-3.5 text-[13px] font-semibold text-gris`}>
                  <span>Documento</span><span>Prioridad</span><span>Usuario</span><span className="text-right">Monto</span><span>Score</span><span>Motivo principal</span><span>Revisión</span><span />
                </div>
                <ul className="divide-y divide-black/[0.06]">
                  {b.filas.map((d) => (
                    <li key={d.doc_id}>
                      <Link href={`/documento/${encodeURIComponent(d.doc_id)}${qs}`}
                            className={`group grid ${COLS} items-center gap-4 px-7 py-4 transition-colors hover:bg-gris-suave`}>
                        <div className="min-w-0">
                          <div className="truncate font-mono text-[13px] font-medium text-tinta transition-colors group-hover:text-azul-texto">{d.doc_id}</div>
                          <div className="mt-1 truncate text-[13px] text-gris">{fmt.fecha(d.fecha_contable)} · {d.pais} · {d.tipo_doc}{d.captura_manual ? " · manual" : ""}</div>
                        </div>
                        <Prioridad p={d.prioridad} />
                        <div className="min-w-0">
                          <div className="truncate text-[15px] text-tinta">{d.usuario}</div>
                          <div className="truncate text-[13px] text-gris">{d.area}</div>
                        </div>
                        <div className="num text-right text-[15px] font-semibold tracking-[-0.01em] text-tinta">{fmt.mxn(d.monto_mxn)}</div>
                        <Tip content={<>Percentil {fmt.dec1(d.percentil)}<br />Segunda opinión (autoencoder): percentil {fmt.dec1(d.segunda_opinion)}</>}>
                          <div className="flex items-center gap-3">
                            <Bar pct={(100 * d.score) / maxScore} color={d.prioridad === "alta" ? "#ff3b30" : d.prioridad === "media" ? "#ff9f0a" : "#86868b"}
                                 className="h-[6px] w-16 overflow-hidden rounded-full bg-black/[0.06]" />
                            <span className="num text-[14px] font-medium text-tinta">{fmt.dec1(d.score)}</span>
                          </div>
                        </Tip>
                        <div className="min-w-0">
                          {(d.reglas_violadas?.length ?? 0) > 0 && <div className="mb-1.5"><Reglas ids={d.reglas_violadas} /></div>}
                          <div className="line-clamp-1 text-[13px] text-gris">{d.explicacion?.slice(0, 2).map((e) => e.evidencia).join(" · ")}</div>
                        </div>
                        <Veredicto v={d.veredicto_auditor} />
                        <ChevronRight className="h-4 w-4 text-gris-linea transition group-hover:translate-x-0.5 group-hover:text-gris" />
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
            <div className="border-t border-black/[0.06]">
              <Paginacion pagina={args.p_pagina} total={b.total} tam={TAM} />
            </div>
          </div>
        </Reveal>
      )}
    </>
  );
}
