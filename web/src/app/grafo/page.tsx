import { rpc } from "@/lib/db";
import { filtroDe, qsDe, type SP } from "@/lib/filtros";
import { Grafo3D } from "@/components/app/grafo-client";
import type { Arista, Comunidad, Nodo } from "@/components/app/grafo-explorer";

export default async function GrafoPage({ searchParams }: { searchParams: SP }) {
  const filtro = filtroDe(searchParams);
  const g = await rpc<{ total_docs: number; nodos: Nodo[]; aristas: Arista[]; comunidades: Comunidad[] }>("app_grafo", { f: filtro });
  return <Grafo3D nodos={g.nodos} aristas={g.aristas} comunidades={g.comunidades} totalDocs={g.total_docs} filtro={filtro} qs={qsDe(searchParams)} />;
}
