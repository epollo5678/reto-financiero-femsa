import Link from "next/link";
import { rpc } from "@/lib/db";
import { qsDe, type SP } from "@/lib/filtros";
import { argsBandeja, type Bandeja } from "@/lib/bandeja";
import { fmt } from "@/lib/utils";
import { Tip } from "@/components/ui";
import { Empty, Prioridad, Reglas, Veredicto } from "@/components/app/common";
import { PageHeader } from "@/components/app/shell";
import { BandejaControles, Paginacion } from "@/components/app/bandeja-controles";
import { Num } from "@/components/app/motion";

const TAM = 50;

export default async function ExcepcionesPage({ searchParams }: { searchParams: SP }) {
  const args = argsBandeja(searchParams, TAM);
  const [b, reglas] = await Promise.all([
    rpc<Bandeja>("app_bandeja", args),
    rpc<{ id: string; nombre: string; activa: boolean }[]>("app_reglas"),
  ]);
  const qs = qsDe(searchParams);
  const maxScore = Math.max(...b.filas.map((d) => d.score), 1);
  return (
    <>
      <PageHeader eyebrow="Bandeja de excepciones" title={<>Lo que hay que <em className="text-signal-gradient">mirar</em></>}>
        <div className="flex gap-12 text-right">
          <div><div className="display num text-[44px] leading-none"><Num value={b.total} /></div><div className="eyebrow mt-2">documentos</div></div>
          <div><div className="display num text-[44px] leading-none"><Num value={b.monto} format="mxn" /></div><div className="eyebrow mt-2">monto</div></div>
        </div>
      </PageHeader>

      <div className="mb-6"><BandejaControles reglas={reglas.filter((r) => r.activa)} /></div>

      {b.filas.length === 0 ? (
        <Empty>Nada con estos filtros.</Empty>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-white/[0.07]">
          <div className="grid grid-cols-[minmax(190px,1.1fr)_120px_minmax(150px,1fr)_130px_150px_minmax(220px,1.6fr)_110px] items-center gap-4 border-b border-white/[0.06] bg-white/[0.015] px-6 py-3 font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
            <span>Documento</span><span>Prioridad</span><span>Usuario</span><span className="text-right">Monto</span><span>Score</span><span>Por qué</span><span>Revisión</span>
          </div>
          <ul>
            {b.filas.map((d) => (
              <li key={d.doc_id}>
                <Link href={`/documento/${encodeURIComponent(d.doc_id)}${qs}`}
                      className="group grid grid-cols-[minmax(190px,1.1fr)_120px_minmax(150px,1fr)_130px_150px_minmax(220px,1.6fr)_110px] items-center gap-4 border-b border-white/[0.04] px-6 py-4 transition hover:bg-white/[0.025]">
                  <div>
                    <div className="font-mono text-[12px] text-foreground/90 transition group-hover:text-signal-soft">{d.doc_id}</div>
                    <div className="mt-1 text-[11.5px] text-muted-foreground">{fmt.fecha(d.fecha_contable)} · {d.pais} · {d.tipo_doc}{d.captura_manual ? " · manual" : ""}</div>
                  </div>
                  <Prioridad p={d.prioridad} />
                  <div>
                    <div className="text-[13px]">{d.usuario}</div>
                    <div className="text-[11px] text-muted-foreground">{d.area}</div>
                  </div>
                  <div className="num text-right text-[13.5px]">{fmt.mxn(d.monto_mxn)}</div>
                  <Tip content={<>Percentil {fmt.dec1(d.percentil)}<br />Segunda opinión (autoencoder): percentil {fmt.dec1(d.segunda_opinion)}</>}>
                    <div className="flex items-center gap-3">
                      <div className="h-[3px] w-16 overflow-hidden rounded-full bg-white/[0.06]">
                        <div className="h-full rounded-full" style={{ width: `${(100 * d.score) / maxScore}%`, background: d.prioridad === "alta" ? "#ff5a36" : "#f2b544" }} />
                      </div>
                      <span className="num font-mono text-[11.5px] text-muted-foreground">{fmt.dec1(d.score)}</span>
                    </div>
                  </Tip>
                  <div className="min-w-0">
                    <div className="mb-1"><Reglas ids={d.reglas_violadas} /></div>
                    <div className="line-clamp-1 text-[12px] text-muted-foreground">{d.explicacion?.slice(0, 2).map((e) => e.evidencia).join(" · ")}</div>
                  </div>
                  <Veredicto v={d.veredicto_auditor} />
                </Link>
              </li>
            ))}
          </ul>
          <Paginacion pagina={args.p_pagina} total={b.total} tam={TAM} />
        </div>
      )}
    </>
  );
}
