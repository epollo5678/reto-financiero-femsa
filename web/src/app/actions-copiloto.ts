"use server";
/* eslint-disable @typescript-eslint/no-explicit-any */

import { revalidatePath } from "next/cache";
import { rpc } from "@/lib/db";
import { auditorActual } from "@/lib/auditor";
import {
  cedulaMarkdown, cifrasNoVerificadas, hashContexto, modeloConfigurado, redactarCedula, redactarResumen, resumenMarkdown,
} from "@/lib/copiloto";

type Res<T = unknown> = { ok: true; data: T } | { ok: false; error: string };
type CedulaRow = { id: number; markdown: string; modelo: string; creado_en: string; contenido: Record<string, unknown>; cache?: boolean };

async function seguro<T>(f: () => Promise<T>): Promise<Res<T>> {
  try {
    return { ok: true, data: await f() };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) };
  }
}

/** Contexto que recibe el LLM: SOLO hechos del documento (nada más sale de la base). */
function contextoDocumento(d: any) {
  const doc = d.documento;
  const e = d.estadisticas;
  return {
    documento: {
      id: doc.doc_id, sociedad: doc.sociedad, sociedad_nombre: doc.sociedad_nombre, pais: doc.pais,
      tipo_documento: `${doc.tipo_doc} ${doc.tipo_doc_desc}`, transaccion_sap: doc.transaccion,
      usuario: doc.usuario, area_usuario: doc.area, tipo_usuario: doc.tipo_usuario,
      fecha_contable: doc.fecha_contable, fecha_creacion: doc.fecha_creacion, rezago_dias: doc.rezago_dias,
      captura: doc.captura_manual ? "manual" : "automática", moneda: doc.moneda, monto_mxn: doc.monto_mxn,
    },
    partidas: d.lineas.map((l: any) => ({
      cuenta: l.cuenta, descripcion: l.cuenta_desc, grupo: l.grupo_analisis,
      movimiento: l.dh === "S" ? "cargo" : "abono", importe_mxn: Math.abs(l.importe_mxn),
    })),
    reglas_violadas: d.reglas.filter((r: any) => r.estado === "excepcion" && r.activa)
      .map((r: any) => ({ id: r.regla_id, nombre: r.nombre, riesgo: r.riesgo, severidad: r.severidad })),
    reglas_explicadas_por_excepcion: d.reglas.filter((r: any) => r.estado === "explicado").map((r: any) => ({ id: r.regla_id, motivo: r.motivo })),
    grafo: {
      universo_documentos: e.universo,
      documentos_con_esta_combinacion: e.docs_misma_combinacion,
      porcentaje_universo_con_esta_combinacion: Number(((100 * e.docs_misma_combinacion) / e.universo).toFixed(3)),
      usuarios_que_usan_esta_combinacion: e.usuarios_con_esta_combinacion,
      documentos_del_usuario: e.docs_usuario,
      veces_que_el_usuario_uso_esta_combinacion: e.docs_usuario_misma_combinacion,
      monto_mediano_de_la_combinacion: e.monto_mediano_combinacion,
      uso_de_cada_cuenta_por_el_usuario: d.cuentas_usuario.map((c: any) => ({ cuenta: c.cuenta_desc, documentos_del_usuario: c.docs_usuario, documentos_universo: c.docs_universo })),
      relaciones_entre_cuentas: d.aristas.map((a: any) => ({ cuenta_a: a.cuenta_a, cuenta_b: a.cuenta_b, documentos_juntas: a.docs, rara: a.rara })),
    },
    senales_de_control: {
      usuario_dado_de_baja: doc.usuario_baja_a_fecha, fecha_baja_usuario: d.atributos?.fecha_baja_usuario ?? null,
      usuario_generico: doc.usuario_generico, fin_de_semana: doc.fin_semana, creado_despues_del_corte: doc.creado_post_corte,
      importe_redondo: doc.importe_redondo, monto_justo_debajo_de_umbral: d.atributos?.justo_bajo_umbral ?? false,
    },
    score_ledgergraph: {
      score: doc.score, percentil: doc.percentil, prioridad_sugerida: doc.prioridad,
      evidencias_principales: (doc.explicacion ?? []).map((x: any) => ({ evidencia: x.evidencia, puntos: x.puntos })),
    },
    veredictos_previos_del_auditor: (d.feedback ?? []).map((f: any) => ({ veredicto: f.veredicto, comentario: f.comentario })),
  };
}

export async function copilotoDisponible() {
  const c = modeloConfigurado();
  return c.ok ? { ok: true as const, modelo: c.modelo } : { ok: false as const, motivo: c.motivo };
}

export async function generarCedula(docId: string, forzar = false) {
  return seguro(async () => {
    const d: any = await rpc("app_documento", { p_doc: docId });
    if (!d.documento) throw new Error("Documento inexistente");
    const ctx = contextoDocumento(d);
    const cfg = modeloConfigurado();
    if (!cfg.ok) throw new Error(cfg.motivo);
    const hash = hashContexto(ctx, cfg.modelo);
    if (!forzar) {
      const previa = await rpc<CedulaRow | null>("app_cedula_buscar", { p_doc: docId, p_hash: hash });
      if (previa) return { ...previa, cache: true };
    }
    const c = await redactarCedula(ctx, cfg.modelo, cfg.apiKey);
    const noVer = cifrasNoVerificadas(JSON.stringify(c), ctx);
    const md = cedulaMarkdown(c, {
      doc_id: docId, sociedad: `${d.documento.sociedad} ${d.documento.sociedad_nombre}`, pais: d.documento.pais,
      usuario: d.documento.usuario, monto: `$${Number(d.documento.monto_mxn).toLocaleString("es-MX", { minimumFractionDigits: 2 })} MXN`,
      fecha: d.documento.fecha_contable,
    }, { modelo: cfg.modelo, hash, noVerificadas: noVer });
    const g = await rpc<CedulaRow>("app_guardar_cedula", {
      p_doc: docId, p_tipo: "documento", p_contenido: { ...c, cifras_no_verificadas: noVer, contexto: ctx },
      p_markdown: md, p_modelo: cfg.modelo, p_hash: hash, p_auditor: auditorActual(),
    });
    revalidatePath(`/documento/${docId}`);
    return { ...g, cache: false };
  });
}

export async function generarResumenPeriodo(filtro: Record<string, unknown>, alcance: string) {
  return seguro(async () => {
    const r: any = await rpc("app_resumen", { f: filtro });
    const k = r.kpis;
    const ctx = {
      alcance, documentos: k.documentos, monto_total_mxn: k.monto_total, documentos_en_excepcion: k.docs_excepcion,
      porcentaje_documentos_en_excepcion: Number(((100 * k.docs_excepcion) / k.documentos).toFixed(2)),
      monto_en_riesgo_mxn: k.monto_riesgo, porcentaje_monto_en_riesgo: Number(((100 * k.monto_riesgo) / k.monto_total).toFixed(2)),
      documentos_prioridad_alta: k.docs_alta, documentos_que_violan_reglas: k.docs_reglas, reglas_activas: k.reglas_activas,
      documentos_revisados_por_auditoria: k.revisados, marcados_a_investigar: k.a_investigar,
      por_sociedad: r.por_sociedad, por_regla: r.por_regla, mensual: r.mensual,
      documentos_mas_sospechosos: r.top.map((t: any) => ({
        id: t.doc_id, usuario: t.usuario, pais: t.pais, sociedad: t.sociedad, monto_mxn: t.monto_mxn,
        reglas: t.reglas_violadas, evidencias: (t.explicacion ?? []).map((x: any) => x.evidencia),
      })),
      nota_metodologica: "Revisión del 100% del universo con reglas del socio y score LedgerGraph (grafo de cuentas). Datos sintéticos con formato SAP.",
    };
    const cfg = modeloConfigurado();
    if (!cfg.ok) throw new Error(cfg.motivo);
    const hash = hashContexto(ctx, cfg.modelo);
    const previa = await rpc<CedulaRow | null>("app_cedula_buscar", { p_doc: null, p_hash: hash });
    if (previa) return { ...previa, cache: true };
    const res = await redactarResumen(ctx, cfg.modelo, cfg.apiKey);
    const noVer = cifrasNoVerificadas(JSON.stringify(res), ctx);
    const md = resumenMarkdown(res, alcance, { modelo: cfg.modelo, hash, noVerificadas: noVer });
    const g = await rpc<CedulaRow>("app_guardar_cedula", {
      p_doc: null, p_tipo: "resumen_periodo", p_contenido: { ...res, cifras_no_verificadas: noVer, contexto: ctx },
      p_markdown: md, p_modelo: cfg.modelo, p_hash: hash, p_auditor: auditorActual(),
    });
    return { ...g, cache: false };
  });
}
