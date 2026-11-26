import { rpc } from "@/lib/db";
import { qsDe, type SP } from "@/lib/filtros";
import { argsBandeja, type Bandeja } from "@/lib/bandeja";
import { fmt } from "@/lib/utils";
import { Card, Table, TBody, TD, TH, THead, TR, Tip } from "@/components/ui";
import { DocLink, Empty, Explicacion, Prioridad, Reglas, Veredicto } from "@/components/app/common";
import { PageHeader } from "@/components/app/shell";
import { BandejaControles, Paginacion } from "@/components/app/bandeja-controles";

const TAM = 50;

export default async function ExcepcionesPage({ searchParams }: { searchParams: SP }) {
  const args = argsBandeja(searchParams, TAM);
  const [b, reglas] = await Promise.all([
    rpc<Bandeja>("app_bandeja", args),
    rpc<{ id: string; nombre: string; activa: boolean }[]>("app_reglas"),
  ]);
  const qs = qsDe(searchParams);
  return (
    <>
      <PageHeader
        title="Bandeja de excepciones"
        subtitle="Documentos que violan una regla activa del socio o que el score LedgerGraph pone en prioridad alta. Cada fila trae su explicación; abre el documento para ver el detalle y registrar tu veredicto."
      />
      <Card>
        <div className="border-b p-4">
          <BandejaControles reglas={reglas.filter((r) => r.activa)} />
          <div className="mt-3 text-[13px] text-muted-foreground">
            <b className="num text-foreground">{fmt.int(b.total)}</b> documentos · <b className="num text-foreground">{fmt.mxn(b.monto)}</b>
          </div>
        </div>
        {b.filas.length === 0 ? (
          <div className="p-5"><Empty>No hay documentos con estos filtros.</Empty></div>
        ) : (
          <Table>
            <THead>
              <TR>
                <TH>Documento</TH><TH>Fecha</TH><TH>País · Soc.</TH><TH>Usuario</TH><TH>Tipo</TH>
                <TH className="text-right">Monto MXN</TH><TH className="text-right">Score</TH><TH>Prioridad</TH>
                <TH>Reglas</TH><TH>Por qué se marcó</TH><TH>Revisión</TH>
              </TR>
            </THead>
            <TBody>
              {b.filas.map((d) => (
                <TR key={d.doc_id}>
                  <TD><DocLink id={d.doc_id} qs={qs} /></TD>
                  <TD className="whitespace-nowrap">{fmt.fecha(d.fecha_contable)}</TD>
                  <TD className="whitespace-nowrap">{d.pais} · {d.sociedad}</TD>
                  <TD><div className="font-medium">{d.usuario}</div><div className="text-[11px] text-muted-foreground">{d.area}</div></TD>
                  <TD><span className="font-mono text-[12px]">{d.tipo_doc}</span>{d.captura_manual && <span className="ml-1 text-[11px] text-muted-foreground">manual</span>}</TD>
                  <TD className="num text-right">{fmt.mxnFull(d.monto_mxn)}</TD>
                  <TD className="num text-right">
                    <Tip content={`Percentil ${fmt.dec1(d.percentil)} · segunda opinión (autoencoder): percentil ${fmt.dec1(d.segunda_opinion)}`}>
                      <span className="cursor-help underline decoration-dotted underline-offset-2">{fmt.dec1(d.score)}</span>
                    </Tip>
                  </TD>
                  <TD><Prioridad p={d.prioridad} /></TD>
                  <TD><Reglas ids={d.reglas_violadas} /></TD>
                  <TD className="max-w-[300px]"><Explicacion items={d.explicacion} compact /></TD>
                  <TD><Veredicto v={d.veredicto_auditor} /></TD>
                </TR>
              ))}
            </TBody>
          </Table>
        )}
        <Paginacion pagina={args.p_pagina} total={b.total} tam={TAM} />
      </Card>
    </>
  );
}
