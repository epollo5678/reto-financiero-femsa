/* eslint-disable @typescript-eslint/no-explicit-any */
import "server-only";
import { generateText, isStepCount, tool, type ModelMessage } from "ai";
import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { z } from "zod";
import { rpc } from "@/lib/db";
import { fmt, GRUPO_LABEL } from "@/lib/utils";

/**
 * "Pregúntale a Argus": asistente con recuperación por herramientas (no se le da la base al modelo ni escribe SQL).
 *
 * 1. Ruteo: se detectan entidades (documentos, usuarios, reglas, país, sociedad, meses) y la intención de la pregunta.
 * 2. Recuperación: según la intención se llaman herramientas de SOLO LECTURA (las mismas funciones SQL de la app) y
 *    cada resultado se recorta a los campos útiles para gastar pocos tokens.
 * 3. Generación: Gemini responde solo con ese contexto; si le falta algo puede pedir otra herramienta (máx. 3 pasos).
 * 4. Verificación: cada cifra de la respuesta se busca en el contexto. Todo queda en la traza para el usuario.
 */

const MODELOS = ["gemini-3.5-flash-lite", "gemini-flash-lite-latest", "gemini-2.5-flash"];

export type Intencion = "documento" | "usuario" | "regla" | "grafo" | "ranking_usuarios" | "ranking_documentos" | "resumen" | "metodologia";
export interface Entidades { documentos: string[]; usuarios: string[]; reglas: string[]; pais?: string; sociedad?: string; mes_desde?: number; mes_hasta?: number }
export interface PasoTraza { herramienta: string; descripcion: string; entrada: Record<string, unknown>; salida: unknown; tokens: number; ms: number; origen: "ruteo" | "modelo" }
export interface Traza {
  intencion: Intencion; intencion_texto: string; entidades: Entidades; pasos: PasoTraza[];
  tokens_contexto: number; tokens_entrada: number | null; tokens_salida: number | null; modelo: string; ms_total: number;
  verificacion: { cifras: number; encontradas: number; no_encontradas: string[] };
}
export interface Respuesta { texto: string; traza: Traza; enlaces: { usuarios: string[]; documentos: string[]; reglas: string[] } }

const INTENCION_TEXTO: Record<Intencion, string> = {
  documento: "Pregunta sobre un asiento en particular", usuario: "Pregunta sobre un usuario", regla: "Pregunta sobre una regla",
  grafo: "Pregunta sobre cuentas y sus relaciones (grafo)", ranking_usuarios: "Quiénes son los usuarios más sospechosos",
  ranking_documentos: "Cuáles son los documentos más sospechosos", resumen: "Pregunta general sobre el periodo",
  metodologia: "Pregunta sobre cómo funciona Argus",
};

const MESES: Record<string, number> = { enero: 1, febrero: 2, marzo: 3, abril: 4, mayo: 5, junio: 6, julio: 7, agosto: 8, septiembre: 9, setiembre: 9 };
const sinAcentos = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
/** Aproximación estándar: ~4 caracteres por token. */
const tokensDe = (x: unknown) => Math.ceil(JSON.stringify(x).length / 4);

// ─────────────────────────── 1. Ruteo ───────────────────────────
export async function rutear(pregunta: string, previas?: Entidades): Promise<{ intencion: Intencion; entidades: Entidades }> {
  const cat = await rpc<any>("app_catalogos");
  const p = sinAcentos(pregunta);
  const documentos = [...new Set(pregunta.match(/\b\d{4}-\d{4}-\d{9}\b/g) ?? [])];
  const reglas = [...new Set((pregunta.match(/\b(R[1-9]|A\d{3})\b/gi) ?? []).map((r) => r.toUpperCase()))];
  const usuarios: string[] = (cat.usuarios ?? []).map((u: any) => u.usuario as string)
    .filter((u: string) => new RegExp(`\\b${u.toLowerCase().replace(/[^a-z0-9_]/g, "")}\\b`).test(p));
  const e: Entidades = { documentos, usuarios: [...new Set(usuarios)], reglas };
  for (const pais of cat.paises ?? []) if (p.includes(sinAcentos(pais))) e.pais = pais;
  for (const s of cat.sociedades ?? []) if (new RegExp(`\\b${s.sociedad}\\b`).test(pregunta)) e.sociedad = s.sociedad;
  const meses = Object.entries(MESES).filter(([m]) => p.includes(m)).map(([, n]) => n);
  if (meses.length) { e.mes_desde = Math.min(...meses); e.mes_hasta = Math.max(...meses); }

  // Seguimiento de conversación: "¿y por qué?" reutiliza las entidades de la pregunta anterior
  const vacia = !e.documentos.length && !e.usuarios.length && !e.reglas.length && !e.pais && !e.sociedad;
  if (vacia && previas && /^(y |por que|porque|cual|cuales|como|de que|que mas|explica|dime mas)/.test(p.trim())) {
    e.documentos = previas.documentos; e.usuarios = previas.usuarios; e.reglas = previas.reglas;
  }

  let intencion: Intencion = "resumen";
  if (/como funciona|que es el score|que significa|algoritmo|grafo de|leiden|bits|sorpresa|pr-auc|metodolog|como se calcula|como detecta|benchmark|13 metodos|autoencoder/.test(p)) intencion = "metodologia";
  if (e.documentos.length) intencion = "documento";
  else if (e.usuarios.length) intencion = "usuario";
  else if (e.reglas.length || /\bregla/.test(p)) intencion = "regla";
  else if (/usuario|quien|quienes|persona/.test(p) && /sospech|raro|riesgo|peor|mas|top|preocup/.test(p)) intencion = "ranking_usuarios";
  else if (/document|asiento|caso|registro/.test(p) && /sospech|raro|peor|mas alto|top|primero|grave|caro|mayor/.test(p)) intencion = "ranking_documentos";
  else if (/cuenta|relacion|junta|juntas|grafo|ciclo|combinacion/.test(p) && intencion !== "metodologia") intencion = "grafo";
  return { intencion, entidades: e };
}

// ─────────────────────────── 2. Herramientas (solo lectura, recortadas) ───────────────────────────
const filtro = (a: { pais?: string; sociedad?: string; mes_desde?: number; mes_hasta?: number }) => {
  const f: Record<string, unknown> = {};
  if (a.pais) f.pais = a.pais; if (a.sociedad) f.sociedad = a.sociedad; if (a.mes_desde) f.mes_desde = a.mes_desde; if (a.mes_hasta) f.mes_hasta = a.mes_hasta;
  return f;
};

const HISTORIA_REGLA: Record<string, string> = {
  R4: "Aplicada al pie de la letra, la R4 marcaba 17,917 documentos (21% del total) porque cada factura de venta normal junta Ingresos con IVA trasladado, que es un Pasivo. Se agregó como dato la exclusión del IVA trasladado del lado A y quedaron 58 documentos: los que juntan Ingresos con otros pasivos o provisiones, que sí vale la pena revisar.",
};

const H = {
  async resumen(a: { pais?: string; sociedad?: string; mes_desde?: number; mes_hasta?: number }) {
    const r = await rpc<any>("app_resumen", { f: filtro(a) });
    const k = r.kpis;
    return {
      alcance: { pais: a.pais ?? "todos", sociedad: a.sociedad ?? "todas", meses: `${a.mes_desde ?? 1} a ${a.mes_hasta ?? 9} de 2026` },
      documentos: k.documentos, monto_total: fmt.mxn(k.monto_total), documentos_que_piden_atencion: k.docs_excepcion,
      monto_en_riesgo: fmt.mxn(k.monto_riesgo), prioridad_alta: k.docs_alta, violan_reglas: k.docs_reglas, reglas_activas: k.reglas_activas,
      revisados_por_auditoria: k.revisados,
      por_sociedad: r.por_sociedad.map((s: any) => ({ sociedad: s.sociedad, pais: s.pais, documentos: s.docs, en_excepcion: s.docs_excepcion, prioridad_alta: s.docs_alta, monto_en_excepcion: fmt.mxn(s.monto_excepcion) })),
      por_regla: r.por_regla.map((x: any) => ({ regla: x.id, nombre: x.nombre, origen: x.origen, documentos: x.docs, monto: fmt.mxn(x.monto) })),
      por_mes: r.mensual.map((m: any) => ({ mes: m.mes, documentos: m.docs, en_excepcion: m.docs_excepcion, prioridad_alta: m.docs_alta })),
    };
  },
  async buscar_documentos(a: { usuario?: string; regla?: string; prioridad?: "alta" | "media"; texto?: string; pais?: string; sociedad?: string; mes_desde?: number; mes_hasta?: number }) {
    const b = await rpc<any>("app_bandeja", {
      f: { ...filtro(a), usuario: a.usuario, regla: a.regla, prioridad: a.prioridad, estado: "todos", texto: a.texto },
      p_orden: "score", p_desc: true, p_pagina: 1, p_tam: 8,
    });
    return {
      total: b.total, monto_total: fmt.mxn(b.monto),
      mas_sospechosos: b.filas.map((d: any) => ({
        documento: d.doc_id, fecha: d.fecha_contable, usuario: d.usuario, sociedad: d.sociedad, pais: d.pais, monto: fmt.mxnFull(d.monto_mxn),
        score: Number(d.score?.toFixed(1)), prioridad: d.prioridad, reglas: d.reglas_violadas, motivo_principal: d.explicacion?.[0]?.evidencia,
      })),
    };
  },
  async ver_documento(a: { documento: string }) {
    const d = await rpc<any>("app_documento", { p_doc: a.documento });
    if (!d.documento) return { error: `No existe el documento ${a.documento}` };
    const doc = d.documento, e = d.estadisticas;
    return {
      documento: doc.doc_id, sociedad: `${doc.sociedad} ${doc.sociedad_nombre}`, pais: doc.pais, tipo: `${doc.tipo_doc} ${doc.tipo_doc_desc}`,
      usuario: doc.usuario, area: doc.area, tipo_usuario: doc.tipo_usuario, fecha_contable: doc.fecha_contable, fecha_creacion: doc.fecha_creacion,
      monto: fmt.mxnFull(doc.monto_mxn), captura_manual: doc.captura_manual, rezago_dias: doc.rezago_dias, fin_de_semana: doc.fin_semana,
      usuario_dado_de_baja: doc.usuario_baja_a_fecha, fecha_baja_usuario: d.atributos?.fecha_baja_usuario ?? null, usuario_generico: doc.usuario_generico,
      creado_despues_del_corte: doc.creado_post_corte, importe_redondo: doc.importe_redondo,
      score: Number(doc.score?.toFixed(1)), percentil: Number(doc.percentil?.toFixed(2)), prioridad: doc.prioridad,
      evidencias_del_score: (doc.explicacion ?? []).map((x: any) => ({ evidencia: x.evidencia, puntos: Number(x.puntos.toFixed(1)) })),
      reglas_que_viola: d.reglas.filter((r: any) => r.estado === "excepcion" && r.activa).map((r: any) => ({ regla: r.regla_id, nombre: r.nombre, riesgo: r.riesgo })),
      reglas_explicadas_por_excepcion: d.reglas.filter((r: any) => r.estado === "explicado").map((r: any) => ({ regla: r.regla_id, motivo: r.motivo })),
      partidas: d.lineas.map((l: any) => ({ cuenta: `${l.cuenta} ${l.cuenta_desc}`, grupo: GRUPO_LABEL[l.grupo_analisis] ?? l.grupo_analisis, tipo: l.dh === "S" ? "cargo" : "abono", importe: fmt.mxnFull(Math.abs(l.importe_mxn)) })),
      contexto: {
        documentos_en_el_universo: e.universo, documentos_con_la_misma_combinacion_de_cuentas: e.docs_misma_combinacion,
        veces_que_este_usuario_uso_esta_combinacion: e.docs_usuario_misma_combinacion, documentos_del_usuario: e.docs_usuario,
        usuarios_que_usan_esta_combinacion: e.usuarios_con_esta_combinacion,
      },
      veredictos_de_auditoria: d.feedback.length,
    };
  },
  async ver_usuario(a: { usuario: string }) {
    const [d, todos] = await Promise.all([rpc<any>("app_usuario", { p_usuario: a.usuario }), rpc<any[]>("app_usuarios", { f: {} })]);
    if (!d.usuario) return { error: `No existe el usuario ${a.usuario}` };
    const r = todos.find((u) => u.usuario === a.usuario) ?? {};
    return {
      usuario: d.usuario.usuario, nombre: d.usuario.usuario_nombre, area: d.usuario.area, tipo: d.usuario.tipo_usuario,
      estatus: d.usuario.estatus, fecha_baja: d.usuario.fecha_baja, sociedad: d.usuario.usuario_sociedad,
      documentos: r.docs, prioridad_alta: r.docs_alta, porcentaje_prioridad_alta: r.pct_alta != null ? `${Math.round(r.pct_alta)}%` : null,
      violan_reglas: r.docs_reglas, porcentaje_captura_manual: r.pct_manual != null ? `${Math.round(r.pct_manual)}%` : null,
      capturas_manuales_en_fin_de_semana: r.fin_semana_manual, documentos_despues_de_su_baja: r.despues_de_baja,
      distancia_a_sus_pares: d.perfil?.distancia_pares != null ? `${Math.round(100 * d.perfil.distancia_pares)}% distinto a su área` : "sin pares comparables",
      combinaciones_que_solo_usa_el: d.perfil?.combinaciones_exclusivas ?? 0, pares: d.pares,
      cuentas_vs_pares: d.cuentas.slice(0, 5).map((c: any) => ({ cuenta: c.cuenta_desc, sus_documentos: `${Math.round(c.pct_usuario ?? 0)}%`, sus_pares: `${Math.round(c.pct_pares ?? 0)}%` })),
      sus_documentos_mas_sospechosos: d.top.slice(0, 5).map((t: any) => ({ documento: t.doc_id, fecha: t.fecha_contable, monto: fmt.mxnFull(t.monto_mxn), score: Number(t.score?.toFixed(1)), reglas: t.reglas_violadas, motivo: t.explicacion?.[0]?.evidencia })),
    };
  },
  async usuarios_mas_sospechosos(a: { pais?: string; sociedad?: string }) {
    const us = await rpc<any[]>("app_usuarios", { f: filtro(a) });
    return us.filter((u) => u.docs_alta > 0).sort((x, y) => y.pct_alta - x.pct_alta || y.docs_alta - x.docs_alta).slice(0, 8).map((u) => ({
      usuario: u.usuario, area: u.area, documentos: u.docs, prioridad_alta: u.docs_alta, porcentaje_prioridad_alta: `${Math.round(u.pct_alta)}%`,
      dado_de_baja: u.estatus === "Baja" ? `sí, desde ${u.fecha_baja}; ${u.despues_de_baja} documentos después` : "no",
      generico: u.tipo_usuario === "Genérico", distancia_a_pares: u.distancia_pares != null ? `${Math.round(100 * u.distancia_pares)}%` : null,
      manuales_fin_de_semana: u.fin_semana_manual,
    }));
  },
  async ver_regla(a: { regla: string }) {
    const [d, todas] = await Promise.all([rpc<any>("app_regla", { p_id: a.regla }), rpc<any[]>("app_reglas")]);
    if (!d.regla) return { error: `No existe la regla ${a.regla}` };
    const r = todas.find((x) => x.id === a.regla) ?? {};
    const lado = (l: any) => ({ grupos: (l?.grupo ?? []).map((g: string) => GRUPO_LABEL[g] ?? g), cuentas: l?.cuenta ?? [], exclusiones: l?.excluir_si ?? [] });
    return {
      regla: d.regla.id, nombre: d.regla.nombre, riesgo: d.regla.riesgo, tipo: d.regla.tipo === "no_deben_coexistir" ? "A y B no deben aparecer juntos" : "si aparece A, debe aparecer B",
      origen: r.origen === "socio" ? "regla del socio" : r.origen === "equipo" ? "propuesta del equipo" : "agregada en la app",
      activa: d.regla.activa, severidad: d.regla.severidad, lado_a: lado(d.regla.definicion?.lado_a), lado_b: lado(d.regla.definicion?.lado_b),
      excepciones: (d.regla.definicion?.excepciones ?? []).map((x: any) => x.motivo), nota: r.nota,
      documentos_en_excepcion: r.docs_excepcion, documentos_explicados_por_excepciones: r.docs_explicados, monto_en_excepcion: fmt.mxn(r.monto_excepcion),
      version: d.regla.version ?? r.version,
      ...(HISTORIA_REGLA[d.regla.id] ? { por_que_marca_lo_que_marca: HISTORIA_REGLA[d.regla.id] } : {}),
    };
  },
  async listar_reglas() {
    const rs = await rpc<any[]>("app_reglas");
    return rs.map((r) => ({ regla: r.id, nombre: r.nombre, origen: r.origen, activa: r.activa, documentos_en_excepcion: r.docs_excepcion, explicados: r.docs_explicados }));
  },
  async relaciones_raras(a: { cuenta?: string }) {
    const g = await rpc<any>("app_grafo", { f: {} });
    const nombre = Object.fromEntries(g.nodos.map((n: any) => [n.id, n.label]));
    const q = a.cuenta ? sinAcentos(a.cuenta) : null;
    const raras = g.aristas.filter((x: any) => x.rara)
      .filter((x: any) => !q || sinAcentos(`${nombre[x.source]} ${nombre[x.target]} ${x.source} ${x.target}`).includes(q))
      .sort((x: any, y: any) => x.docs_global - y.docs_global).slice(0, 12)
      .map((x: any) => ({ cuenta_a: nombre[x.source], cuenta_b: nombre[x.target], documentos_juntas: x.docs_global }));
    return {
      cuentas: g.nodos.length, relaciones: g.aristas.length, relaciones_raras: g.aristas.filter((x: any) => x.rara).length,
      ciclos_contables: g.comunidades.map((c: any) => ({ ciclo: c.nombre, cuentas: c.n_cuentas, documentos: c.documentos })),
      relaciones_raras_ejemplos: raras,
    };
  },
  async metodologia() {
    return {
      que_es: "Argus Audit revisa el 100% de los registros de diario (84,893 documentos, 200,000 partidas, 4 sociedades en México, Colombia y Guatemala, enero a septiembre de 2026) y ordena los documentos del más al menos sospechoso, explicando por qué.",
      datos: "Se documentaron 13 inconsistencias con su regla de tratamiento y se corrieron 36 pruebas de calidad; todas pasan. No se borra ningún registro: lo raro se marca.",
      reglas: "Las 5 reglas del socio (R1 a R5) y 4 propuestas del equipo (R6 a R9) se guardan como datos con lado A, lado B, filtros y excepciones. La R4 al pie de la letra marcaba 17,917 documentos (21%); con la excepción del IVA quedan 58.",
      grafo: "Cada cuenta es un nodo y dos cuentas se conectan si aparecen en el mismo asiento. El algoritmo Leiden encontró 7 ciclos contables sin saber contabilidad (modularidad 0.55). Hay 55 relaciones raras (10 documentos o menos). El 9% de los asientos normales cruza ciclos; entre los sospechosos, el 52%.",
      score: "Cada una de 15 señales se convierte en sorpresa con −log2 P(X ≥ x): lo común vale casi 0 y lo único hasta unos 16 bits. El score es la suma ponderada (pesos 0.5 a 3). Pesan 3: combinación de cuentas rara, usuario dado de baja e importe redondo. Prioridad alta es el 1% de arriba.",
      experimento: "Se escondieron 7 tipos de anomalía en 15 copias de los datos (5 para ajustar, 10 para medir) y se compararon 13 métodos. Argus: PR-AUC 0.36 contra 0.05 de las reglas (7 veces mejor); encuentra el 90% revisando 3,394 documentos (4%). El autoencoder (PR-AUC 0.32) se usa como segunda opinión porque no explica sus resultados.",
      escalabilidad: "Todos los pasos son lineales o casi lineales (O(L) para limpieza, grafo y reglas; O(N log N) para el score) y el grafo depende del número de cuentas, no de asientos.",
    };
  },
};

type NombreH = keyof typeof H;
const DESCRIPCION: Record<NombreH, string> = {
  resumen: "Cifras generales del periodo: documentos, excepciones, monto en riesgo, por sociedad, por regla y por mes.",
  buscar_documentos: "Busca los documentos más sospechosos con filtros (usuario, regla, prioridad, país, sociedad, meses).",
  ver_documento: "Detalle de un asiento: explicación del score, reglas que viola, partidas y estadísticas.",
  ver_usuario: "Perfil de un usuario: señales, comparación con sus pares y sus documentos más sospechosos.",
  usuarios_mas_sospechosos: "Usuarios con mayor proporción de documentos en prioridad alta.",
  ver_regla: "Definición de una regla, sus excepciones y cuántos documentos marca.",
  listar_reglas: "Todas las reglas con su origen, estado y conteo.",
  relaciones_raras: "Grafo de cuentas: ciclos contables y relaciones raras (opcionalmente de una cuenta).",
  metodologia: "Cómo funciona Argus: datos, reglas, grafo, score, experimento y escalabilidad.",
};

async function ejecutar(nombre: NombreH, entrada: any, origen: PasoTraza["origen"], traza: PasoTraza[]) {
  const t0 = Date.now();
  let salida: unknown;
  try { salida = await (H[nombre] as (a: any) => Promise<unknown>)(entrada ?? {}); }
  catch (e) { salida = { error: e instanceof Error ? e.message : String(e) }; }
  traza.push({ herramienta: nombre, descripcion: DESCRIPCION[nombre], entrada: entrada ?? {}, salida, tokens: tokensDe(salida), ms: Date.now() - t0, origen });
  return salida;
}

/** Plan de recuperación según la intención (lo que se trae ANTES de hablar con el modelo). */
async function recuperar(intencion: Intencion, e: Entidades, traza: PasoTraza[]) {
  const alcance = { pais: e.pais, sociedad: e.sociedad, mes_desde: e.mes_desde, mes_hasta: e.mes_hasta };
  const tareas: Promise<unknown>[] = [];
  if (intencion === "documento") e.documentos.slice(0, 2).forEach((d) => tareas.push(ejecutar("ver_documento", { documento: d }, "ruteo", traza)));
  if (intencion === "usuario") e.usuarios.slice(0, 2).forEach((u) => tareas.push(ejecutar("ver_usuario", { usuario: u }, "ruteo", traza)));
  if (intencion === "regla") {
    if (e.reglas.length) e.reglas.slice(0, 2).forEach((r) => tareas.push(ejecutar("ver_regla", { regla: r }, "ruteo", traza)));
    else tareas.push(ejecutar("listar_reglas", {}, "ruteo", traza));
  }
  if (intencion === "ranking_usuarios") tareas.push(ejecutar("usuarios_mas_sospechosos", alcance, "ruteo", traza));
  if (intencion === "ranking_documentos") tareas.push(ejecutar("buscar_documentos", { ...alcance, prioridad: "alta" }, "ruteo", traza));
  if (intencion === "grafo") tareas.push(ejecutar("relaciones_raras", {}, "ruteo", traza));
  if (intencion === "resumen") tareas.push(ejecutar("resumen", alcance, "ruteo", traza));
  if (intencion === "metodologia") tareas.push(ejecutar("metodologia", {}, "ruteo", traza));
  await Promise.all(tareas);
}

// ─────────────────────────── 3. Generación ───────────────────────────
const SISTEMA = `Eres Argus, el asistente de Argus Audit, una herramienta de Auditoría Interna de FEMSA (Coca-Cola FEMSA) que revisa el 100% de los registros de diario de SAP.
Reglas estrictas:
- Responde SOLO con la información del CONTEXTO y de las herramientas. Si algo no está, dilo ("no tengo ese dato") y sugiere qué preguntar.
- No inventes cifras, fechas, usuarios ni documentos. Copia los números tal como aparecen en el contexto.
- No supongas causas ni conclusiones que el contexto no diga (por ejemplo, que algo "ya está validado" o "justificado").
- Cita documentos con su ID exacto (ej. 1505-2026-110005068), usuarios con su clave (ej. FTREJO) y reglas con su ID (ej. R4).
- Español de México, claro y directo, como un auditor senior explicándole a un colega. Usa viñetas cortas cuando ayuden. Máximo ~180 palabras.
- Si falta información para responder, puedes llamar UNA herramienta adicional.
- Describe hechos, no acuses a personas (una excepción es un caso a revisar, no un error probado). No agregues notas ni descargos al final.
- Formato: texto plano con **negritas** y viñetas "- ". No uses comillas invertidas ni encabezados. Fechas como "15 de mayo de 2026".`;

function herramientasModelo(traza: PasoTraza[]) {
  const alc = { pais: z.string().optional(), sociedad: z.string().optional(), mes_desde: z.number().int().optional(), mes_hasta: z.number().int().optional() };
  return {
    resumen: tool({ description: DESCRIPCION.resumen, inputSchema: z.object(alc), execute: (a) => ejecutar("resumen", a, "modelo", traza) }),
    buscar_documentos: tool({
      description: DESCRIPCION.buscar_documentos,
      inputSchema: z.object({ ...alc, usuario: z.string().optional(), regla: z.string().optional(), prioridad: z.enum(["alta", "media"]).optional(), texto: z.string().optional() }),
      execute: (a) => ejecutar("buscar_documentos", a, "modelo", traza),
    }),
    ver_documento: tool({ description: DESCRIPCION.ver_documento, inputSchema: z.object({ documento: z.string() }), execute: (a) => ejecutar("ver_documento", a, "modelo", traza) }),
    ver_usuario: tool({ description: DESCRIPCION.ver_usuario, inputSchema: z.object({ usuario: z.string() }), execute: (a) => ejecutar("ver_usuario", a, "modelo", traza) }),
    usuarios_mas_sospechosos: tool({ description: DESCRIPCION.usuarios_mas_sospechosos, inputSchema: z.object({ pais: z.string().optional(), sociedad: z.string().optional() }), execute: (a) => ejecutar("usuarios_mas_sospechosos", a, "modelo", traza) }),
    ver_regla: tool({ description: DESCRIPCION.ver_regla, inputSchema: z.object({ regla: z.string() }), execute: (a) => ejecutar("ver_regla", a, "modelo", traza) }),
    relaciones_raras: tool({ description: DESCRIPCION.relaciones_raras, inputSchema: z.object({ cuenta: z.string().optional() }), execute: (a) => ejecutar("relaciones_raras", a, "modelo", traza) }),
    metodologia: tool({ description: DESCRIPCION.metodologia, inputSchema: z.object({}), execute: () => ejecutar("metodologia", {}, "modelo", traza) }),
  };
}

// ─────────────────────────── 4. Verificación ───────────────────────────
function numeros(texto: string): string[] {
  return (texto.match(/\d[\d,]*(?:\.\d+)?/g) ?? []).map((x) => x.replace(/,/g, ""));
}
function verificar(respuesta: string, contexto: unknown) {
  const base = new Set<string>();
  const ctx = JSON.stringify(contexto);
  for (const n of numeros(ctx)) {
    const v = Number(n); if (!Number.isFinite(v)) continue;
    base.add(n); base.add(String(Math.round(v))); base.add(v.toFixed(1)); base.add(v.toFixed(2));
  }
  // Fechas ISO del contexto también valen como "15 de mayo", "2026", etc.
  const cifras = numeros(respuesta.replace(/\b\d{4}-\d{4}-\d{9}\b/g, " ")).filter((n) => n.length > 0);
  const no = cifras.filter((n) => !base.has(n) && !base.has(String(Number(n))) && !base.has(Number(n).toFixed(1)));
  return { cifras: cifras.length, encontradas: cifras.length - no.length, no_encontradas: [...new Set(no)] };
}

// ─────────────────────────── Orquestación ───────────────────────────
export async function preguntar(pregunta: string, historial: { rol: "usuario" | "argus"; texto: string }[], previas?: Entidades): Promise<Respuesta> {
  const t0 = Date.now();
  const apiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_GENERATIVE_AI_API_KEY;
  if (!apiKey) throw new Error("Falta GEMINI_API_KEY en el servidor.");
  const { intencion, entidades } = await rutear(pregunta, previas);
  const pasos: PasoTraza[] = [];
  await recuperar(intencion, entidades, pasos);
  const contexto = Object.fromEntries(pasos.map((p, i) => [`${i + 1}_${p.herramienta}`, p.salida]));

  const mensajes: ModelMessage[] = [
    ...historial.slice(-4).map((m) => ({ role: m.rol === "usuario" ? "user" as const : "assistant" as const, content: m.texto })),
    { role: "user", content: `CONTEXTO (recuperado por el sistema para esta pregunta):\n${JSON.stringify(contexto)}\n\nPREGUNTA: ${pregunta}` },
  ];
  const google = createGoogleGenerativeAI({ apiKey });
  let ultimoError: unknown = null;
  for (const modelo of process.env.GEMINI_MODEL ? [process.env.GEMINI_MODEL, ...MODELOS] : MODELOS) {
    try {
      const r = await generateText({
        model: google(modelo), system: SISTEMA, messages: mensajes, tools: herramientasModelo(pasos), stopWhen: isStepCount(3),
        temperature: 0.2, maxRetries: 1,
      });
      const texto = r.text.trim() || "No pude redactar una respuesta con los datos recuperados. Intenta con otra pregunta.";
      const ctxFinal = Object.fromEntries(pasos.map((p, i) => [`${i + 1}_${p.herramienta}`, p.salida]));
      const todo = JSON.stringify(ctxFinal);
      const enlaces = {
        documentos: [...new Set(texto.match(/\b\d{4}-\d{4}-\d{9}\b/g) ?? [])].filter((d) => todo.includes(d)),
        usuarios: [...new Set(texto.match(/\b[A-Z][A-Z0-9_]{3,}\b/g) ?? [])].filter((u) => todo.includes(`"${u}"`) && !/^R\d$/.test(u)),
        reglas: [...new Set(texto.match(/\b(R[1-9]|A\d{3})\b/g) ?? [])],
      };
      return {
        texto, enlaces,
        traza: {
          intencion, intencion_texto: INTENCION_TEXTO[intencion], entidades, pasos,
          tokens_contexto: tokensDe(ctxFinal), tokens_entrada: r.totalUsage?.inputTokens ?? null, tokens_salida: r.totalUsage?.outputTokens ?? null,
          modelo, ms_total: Date.now() - t0, verificacion: verificar(texto, ctxFinal),
        },
      };
    } catch (e) {
      ultimoError = e;
      const msg = e instanceof Error ? e.message : String(e);
      if (/quota|rate|429|RESOURCE_EXHAUSTED/i.test(msg)) throw new Error("El modelo gratuito llegó a su límite por minuto. Espera unos segundos e intenta de nuevo.");
    }
  }
  throw new Error(`El modelo no respondió (${ultimoError instanceof Error ? ultimoError.message.slice(0, 120) : "sin detalle"}).`);
}
