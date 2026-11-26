import { filtroDe, str, type SP } from "@/lib/filtros";

export interface FilaBandeja {
  doc_id: string; fecha_contable: string; fecha_creacion: string; pais: string; sociedad: string; usuario: string; area: string;
  tipo_doc: string; transaccion: string; monto_mxn: number; moneda: string; captura_manual: boolean; score: number;
  percentil: number; prioridad: string; reglas_violadas: string[]; n_reglas: number;
  explicacion: { componente: string; evidencia: string; puntos: number }[]; segunda_opinion: number | null;
  veredicto_auditor: string | null; comentario_auditor: string | null; auditor: string | null; revisado_en: string | null;
}
export interface Bandeja { total: number; monto: number; filas: FilaBandeja[] }

/** Argumentos de public.app_bandeja a partir de la URL. */
export function argsBandeja(sp: SP, tam = 50) {
  const f = {
    ...filtroDe(sp),
    regla: str(sp.regla), prioridad: str(sp.prioridad), estado: str(sp.estado) ?? "pendiente", texto: str(sp.texto),
  };
  return {
    f,
    p_orden: str(sp.orden) ?? "score",
    p_desc: (str(sp.dir) ?? "desc") === "desc",
    p_pagina: Number(str(sp.pagina) ?? 1),
    p_tam: tam,
  };
}
