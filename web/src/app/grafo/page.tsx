import { rpc } from "@/lib/db";
import { filtroDe, qsDe, type SP } from "@/lib/filtros";
import { PageHeader } from "@/components/app/shell";
import { GrafoExplorer, type Arista, type Comunidad, type Nodo } from "@/components/app/grafo-explorer";

export default async function GrafoPage({ searchParams }: { searchParams: SP }) {
  const filtro = filtroDe(searchParams);
  const g = await rpc<{ total_docs: number; nodos: Nodo[]; aristas: Arista[]; comunidades: Comunidad[] }>("app_grafo", { f: filtro });
  return (
    <>
      <PageHeader
        title="Explorador del grafo contable"
        subtitle="El libro mayor como una red de cuentas. Los filtros de arriba (país, sociedad, periodo y usuario) recalculan el grafo en la base de datos."
      />
      <GrafoExplorer nodos={g.nodos} aristas={g.aristas} comunidades={g.comunidades} totalDocs={g.total_docs} filtro={filtro} qs={qsDe(searchParams)} />
    </>
  );
}
