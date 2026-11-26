export type SP = Record<string, string | string[] | undefined>;

export interface Filtro {
  pais?: string;
  sociedad?: string;
  mes_desde?: number;
  mes_hasta?: number;
  usuario?: string;
}

const s = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) || undefined;

/** Filtros globales que viajan en la URL: ?pais=&sociedad=&desde=&hasta=&usuario= */
export function filtroDe(sp: SP): Filtro {
  const f: Filtro = {};
  if (s(sp.pais)) f.pais = s(sp.pais);
  if (s(sp.sociedad)) f.sociedad = s(sp.sociedad);
  if (s(sp.desde)) f.mes_desde = Number(s(sp.desde));
  if (s(sp.hasta)) f.mes_hasta = Number(s(sp.hasta));
  if (s(sp.usuario)) f.usuario = s(sp.usuario);
  return f;
}

export function qsDe(sp: SP, extra: Record<string, string | number | undefined | null> = {}): string {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(sp)) {
    const val = s(v);
    if (val) p.set(k, val);
  }
  for (const [k, v] of Object.entries(extra)) {
    if (v === undefined || v === null || v === "") p.delete(k);
    else p.set(k, String(v));
  }
  const q = p.toString();
  return q ? `?${q}` : "";
}

export const str = s;
