import Link from "next/link";
import { rpc } from "@/lib/db";
import { filtroDe, qsDe, str, type SP } from "@/lib/filtros";
import { cn, fmt } from "@/lib/utils";
import { PageHeader } from "@/components/app/shell";
import { Empty } from "@/components/app/common";
import { LibroControles } from "@/components/app/libro-controles";
import { Paginacion } from "@/components/app/bandeja-controles";
import { Num } from "@/components/app/motion";

const TAM = 40;

interface Fila {
  doc_id: string; fecha_contable: string; pais: string; sociedad: string; usuario: string; tipo_doc: string; captura_manual: boolean;
  score: number | null; prioridad: string | null; reglas_violadas: string[]; atencion: boolean;
  num_linea: number; cuenta: string; cuenta_desc: string; grupo_analisis: string; dh: string; moneda: string;
  importe_mo: number; cargo_mxn: number; abono_mxn: number;
}
interface Libro { total_docs: number; docs_universo: number; docs_atencion: number; filas: Fila[] }

/** Tono de la fila según el riesgo de su documento: rojo = prioridad alta; ámbar = viola una regla activa. */
function tono(f: Fila) {
  if (f.prioridad === "alta") return { fila: "bg-alerta/[0.06] hover:bg-alerta/[0.1]", marca: "bg-alerta" };
  if (f.atencion) return { fila: "bg-ambar/[0.08] hover:bg-ambar/[0.13]", marca: "bg-ambar" };
  return { fila: "hover:bg-gris-suave", marca: "bg-transparent" };
}

const COLS = ["", "Fecha", "Documento", "Soc.", "Usuario", "Cuenta", "Descripción", "Cargo MXN", "Abono MXN", "Señal"];

export default async function LibroPage({ searchParams }: { searchParams: SP }) {
  const pagina = Math.max(1, Number(str(searchParams.pagina) ?? 1));
  const l = await rpc<Libro>("app_libro", {
    f: filtroDe(searchParams), p_vista: str(searchParams.vista) ?? "todos", p_texto: str(searchParams.texto) ?? null,
    p_orden: str(searchParams.orden) ?? "fecha", p_pagina: pagina, p_tam: TAM,
  });
  const qs = qsDe(searchParams);
  const cargos = l.filas.reduce((s, f) => s + (f.cargo_mxn ?? 0), 0);
  const abonos = l.filas.reduce((s, f) => s + (f.abono_mxn ?? 0), 0);
  return (
    <>
      <PageHeader eyebrow="Libro diario"
                  title={<>Cada partida.<br /><span className="text-signal-gradient">Las raras, en rojo.</span></>}
                  subtitle="El libro mayor como hoja de cálculo: todas las partidas, con el riesgo de su asiento pintado en la fila.">
        <div className="flex gap-10 text-right">
          <div><div className="num text-[40px] font-semibold leading-none tracking-[-0.04em] text-tinta"><Num value={l.docs_universo} /></div><div className="eyebrow mt-2">asientos</div></div>
          <div><div className="num text-[40px] font-semibold leading-none tracking-[-0.04em] text-alerta"><Num value={l.docs_atencion} /></div><div className="eyebrow mt-2">piden atención</div></div>
        </div>
      </PageHeader>

      <div className="mb-5"><LibroControles universo={l.docs_universo} atencion={l.docs_atencion} /></div>

      {l.filas.length === 0 ? <Empty>No hay asientos con estos filtros.</Empty> : (
        <div className="overflow-hidden rounded-2xl bg-white shadow-tile ring-1 ring-black/[0.06]">
          <div className="max-h-[70vh] overflow-auto">
            <table className="w-full border-separate border-spacing-0 text-[13px]">
              <thead className="sticky top-0 z-10">
                <tr>
                  {COLS.map((c, i) => (
                    <th key={i} className={cn("border-b border-r border-black/[0.08] bg-gris-fondo px-3 py-2.5 text-left text-[12px] font-semibold text-gris last:border-r-0",
                      (c === "Cargo MXN" || c === "Abono MXN") && "text-right", i === 0 && "w-12 text-center")}>{c}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {l.filas.map((f, i) => {
                  const primera = i === 0 || l.filas[i - 1].doc_id !== f.doc_id;
                  const t = tono(f);
                  const celda = cn("border-b border-r border-black/[0.05] px-3 py-2 align-top last:border-r-0", primera && i > 0 && "border-t border-t-black/[0.12]");
                  return (
                    <tr key={`${f.doc_id}-${f.num_linea}`} className={cn("transition-colors", t.fila)}>
                      <td className={cn(celda, "relative w-12 text-center font-mono text-[11px] text-gris-claro")}>
                        <span className={cn("absolute inset-y-0 left-0 w-[3px]", t.marca)} />
                        {f.num_linea}
                      </td>
                      <td className={cn(celda, "whitespace-nowrap")}>{primera ? fmt.fecha(f.fecha_contable) : ""}</td>
                      <td className={cn(celda, "whitespace-nowrap")}>
                        {primera && <Link href={`/documento/${encodeURIComponent(f.doc_id)}${qs}`} className="font-mono text-[12px] text-azul-texto hover:underline">{f.doc_id}</Link>}
                      </td>
                      <td className={cn(celda, "whitespace-nowrap text-gris")}>{primera ? `${f.sociedad} · ${f.pais.slice(0, 3)}` : ""}</td>
                      <td className={cn(celda, "whitespace-nowrap")}>{primera ? <>{f.usuario}{f.captura_manual && <span className="ml-1.5 text-[11px] text-gris">manual</span>}</> : ""}</td>
                      <td className={cn(celda, "font-mono text-[12px] text-gris")}>{f.cuenta}</td>
                      <td className={cn(celda, "max-w-[230px] truncate", f.dh === "H" && "pl-8")} title={f.cuenta_desc}>{f.cuenta_desc}</td>
                      <td className={cn(celda, "num whitespace-nowrap text-right font-mono text-[12.5px]")}>{f.cargo_mxn ? fmt.dec2(f.cargo_mxn) : ""}</td>
                      <td className={cn(celda, "num whitespace-nowrap text-right font-mono text-[12.5px]")}>{f.abono_mxn ? fmt.dec2(f.abono_mxn) : ""}</td>
                      <td className={cn(celda, "min-w-[150px]")}>
                        {primera && (f.prioridad === "alta" || f.reglas_violadas?.length > 0) && (
                          <span className="flex flex-wrap items-center gap-1.5">
                            {f.prioridad === "alta" && <span className="rounded-full bg-alerta px-2 py-0.5 text-[11px] font-semibold text-white">Alta · {fmt.dec1(f.score)}</span>}
                            {f.reglas_violadas?.map((r) => <span key={r} className="rounded-full bg-alerta/10 px-2 py-0.5 text-[11px] font-semibold text-alerta-texto">{r}</span>)}
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot className="sticky bottom-0">
                <tr className="bg-gris-fondo text-[12.5px] font-semibold">
                  <td colSpan={7} className="border-t border-black/[0.1] px-3 py-2.5 text-gris">Sumas de esta página (cada asiento cuadra: cargos = abonos)</td>
                  <td className="num border-t border-black/[0.1] px-3 py-2.5 text-right font-mono">{fmt.dec2(cargos)}</td>
                  <td className="num border-t border-black/[0.1] px-3 py-2.5 text-right font-mono">{fmt.dec2(abonos)}</td>
                  <td className="border-t border-black/[0.1]" />
                </tr>
              </tfoot>
            </table>
          </div>
          <Paginacion pagina={pagina} total={l.total_docs} tam={TAM} />
        </div>
      )}
    </>
  );
}
