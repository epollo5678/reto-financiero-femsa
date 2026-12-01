import "server-only";
import { createHash } from "crypto";
import { z } from "zod";
import { generateText, Output } from "ai";
import { createGoogleGenerativeAI } from "@ai-sdk/google";

/**
 * Copiloto de auditoría (Fase 7).
 * Reglas duras:
 *  1. El LLM SOLO recibe un JSON con hechos del documento (o del periodo). No tiene acceso a la base.
 *  2. El prompt le prohíbe inventar cifras, nombres o normas; si un dato no está, debe decir "no disponible".
 *  3. Después de generar, cada cifra del texto se verifica contra las cifras del contexto. Las que no aparecen se
 *     listan en la cédula como "cifras no verificadas" para que el auditor las revise.
 *  4. Cada cédula se guarda con el hash del contexto: si los datos no cambian, se reutiliza (caché en Supabase).
 */

export const VERSION_PROMPT = "cedula-v1";

export function modeloConfigurado(): { ok: true; modelo: string; apiKey: string } | { ok: false; motivo: string } {
  const apiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_GENERATIVE_AI_API_KEY;
  if (!apiKey) return { ok: false, motivo: "Falta GEMINI_API_KEY en web/.env.local (o GOOGLE_GENERATIVE_AI_API_KEY)." };
  return { ok: true, modelo: process.env.GEMINI_MODEL || "gemini-2.5-flash", apiKey };
}

export const CedulaSchema = z.object({
  que_paso: z.string().describe("Descripción objetiva del asiento: quién, cuándo, qué cuentas, cuánto. 2–4 oraciones."),
  por_que_es_atipico: z.array(z.string()).min(1).max(6).describe("Cada viñeta cita una cifra del contexto (frecuencias del grafo, reglas violadas, señales)."),
  riesgo_contable: z.string().describe("Riesgo asociado según las reglas violadas y su campo 'riesgo'; si no viola reglas, el riesgo que sugieren las evidencias."),
  evidencia_sugerida: z.array(z.string()).min(2).max(6).describe("Documentos o soportes concretos que el auditor debe solicitar."),
  escalar_a: z.object({
    sociedad: z.string(), pais: z.string(),
    area_responsable: z.string().describe("Área del usuario que registró el asiento, según el contexto"),
    motivo: z.string(),
  }),
  prioridad: z.enum(["alta", "media", "baja"]),
  justificacion_prioridad: z.string(),
  limitaciones: z.string().describe("Qué datos faltan para concluir (p. ej. soporte documental, balanzas). Nunca concluyas que hubo fraude."),
});
export type Cedula = z.infer<typeof CedulaSchema>;

export const ResumenSchema = z.object({
  titulo: z.string(),
  mensaje_principal: z.string().describe("Una o dos oraciones para el comité, con las cifras principales."),
  hallazgos_clave: z.array(z.string()).min(3).max(6),
  riesgos: z.array(z.string()).min(2).max(5),
  escalamiento: z.array(z.object({ pais: z.string(), sociedad: z.string(), motivo: z.string() })).min(1).max(6),
  recomendaciones: z.array(z.string()).min(2).max(5),
  limitaciones: z.string(),
});
export type ResumenPeriodo = z.infer<typeof ResumenSchema>;

const SISTEMA = `Eres el copiloto de Auditoría Interna Financiera de FEMSA (entidad auditada: Coca-Cola FEMSA, SAP S/4HANA).
Redactas en español profesional, claro y breve, como un auditor senior de una firma Big Four.
REGLAS ESTRICTAS:
- Usa EXCLUSIVAMENTE los datos del JSON de contexto. No inventes cifras, fechas, nombres, cuentas, normas ni hechos.
- Cada cifra que escribas debe aparecer tal cual en el contexto (puedes darle formato con separadores de miles).
  No calcules porcentajes ni promedios nuevos: si el contexto trae un porcentaje, úsalo.
- Si un dato no está en el contexto, escribe "no disponible".
- Una excepción NO es un error ni prueba de fraude: es un caso que debe indagarse. Nunca acuses a una persona.
- Cita las reglas por su id (R1, R2…) y su nombre tal como vienen.
- El destinatario del escalamiento es la sociedad y el país del documento.`;

/** Todas las cifras (como números) que aparecen en un texto. */
function cifras(texto: string): number[] {
  const out: number[] = [];
  const re = /-?\d{1,3}(?:,\d{3})+(?:\.\d+)?|-?\d+(?:\.\d+)?/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(texto)) !== null) {
    const n = Number(m[0].replace(/,/g, ""));
    if (Number.isFinite(n)) out.push(n);
  }
  return out;
}

/** Cifras del texto que no se pueden rastrear al contexto (tolerancia: redondeo a 0–2 decimales o 0.5% relativo). */
export function cifrasNoVerificadas(texto: string, contexto: unknown): string[] {
  const ctx = cifras(JSON.stringify(contexto));
  const ok = (n: number) => {
    if (Math.abs(n) <= 12) return true; // conteos pequeños, meses, numerales de lista
    return ctx.some((c) => {
      if (c === n) return true;
      for (const d of [0, 1, 2]) if (Number(c.toFixed(d)) === n) return true;
      const a = Math.abs(c);
      if (a > 0 && Math.abs(c - n) / a <= 0.005) return true;
      // montos expresados en miles o millones ("$1.2 M")
      if (a >= 1e5 && (Math.abs(c / 1e6 - n) / Math.abs(c / 1e6) <= 0.06 || Math.abs(c / 1e3 - n) / Math.abs(c / 1e3) <= 0.01)) return true;
      return false;
    });
  };
  return Array.from(new Set(cifras(texto).filter((n) => !ok(n)).map(String)));
}

export function hashContexto(contexto: unknown, modelo: string): string {
  return createHash("sha256").update(JSON.stringify(contexto) + modelo + VERSION_PROMPT).digest("hex").slice(0, 32);
}

export async function redactarCedula(contexto: unknown, modelo: string, apiKey: string): Promise<Cedula> {
  const google = createGoogleGenerativeAI({ apiKey });
  const r = await generateText({
    model: google(modelo),
    system: SISTEMA,
    prompt: `Redacta la cédula de auditoría del siguiente documento contable. Contexto (JSON):\n${JSON.stringify(contexto, null, 1)}`,
    output: Output.object({ schema: CedulaSchema }),
    temperature: 0.2,
  });
  return r.output as Cedula;
}

export async function redactarResumen(contexto: unknown, modelo: string, apiKey: string): Promise<ResumenPeriodo> {
  const google = createGoogleGenerativeAI({ apiKey });
  const r = await generateText({
    model: google(modelo),
    system: SISTEMA,
    prompt: `Redacta el resumen ejecutivo del periodo para el comité de auditoría con estos datos agregados (JSON):\n${JSON.stringify(contexto, null, 1)}`,
    output: Output.object({ schema: ResumenSchema }),
    temperature: 0.2,
  });
  return r.output as ResumenPeriodo;
}

const L = (xs: string[]) => xs.map((x) => `- ${x}`).join("\n");

export function cedulaMarkdown(c: Cedula, cab: { doc_id: string; sociedad: string; pais: string; usuario: string; monto: string; fecha: string },
                               meta: { modelo: string; hash: string; noVerificadas: string[] }): string {
  return `# Cédula de auditoría — ${cab.doc_id}

**Sociedad:** ${cab.sociedad} · **País:** ${cab.pais} · **Usuario:** ${cab.usuario} · **Monto:** ${cab.monto} · **Fecha contable:** ${cab.fecha}

## 1. Qué pasó
${c.que_paso}

## 2. Por qué es atípico
${L(c.por_que_es_atipico)}

## 3. Riesgo contable asociado
${c.riesgo_contable}

## 4. Evidencia sugerida a solicitar
${L(c.evidencia_sugerida)}

## 5. A quién escalar
**${c.escalar_a.sociedad} · ${c.escalar_a.pais}** — ${c.escalar_a.area_responsable}. ${c.escalar_a.motivo}

## 6. Prioridad: ${c.prioridad.toUpperCase()}
${c.justificacion_prioridad}

## Limitaciones
${c.limitaciones}

---
_Generada por el copiloto de Argus Audit (${meta.modelo}, ${VERSION_PROMPT}) solo con los datos del documento. Hash de contexto ${meta.hash}._
${meta.noVerificadas.length ? `\n> ⚠️ Cifras no verificadas contra los datos: ${meta.noVerificadas.join(", ")}. Revísalas antes de usar la cédula.` : "\n> ✅ Todas las cifras de la cédula se verificaron contra los datos del documento."}
`;
}

export function resumenMarkdown(r: ResumenPeriodo, filtro: string, meta: { modelo: string; hash: string; noVerificadas: string[] }): string {
  return `# ${r.titulo}

_Alcance: ${filtro}_

**${r.mensaje_principal}**

## Hallazgos clave
${L(r.hallazgos_clave)}

## Riesgos
${L(r.riesgos)}

## Escalamiento por sociedad y país
${r.escalamiento.map((e) => `- **${e.sociedad} · ${e.pais}:** ${e.motivo}`).join("\n")}

## Recomendaciones
${L(r.recomendaciones)}

## Limitaciones
${r.limitaciones}

---
_Generado por el copiloto de Argus Audit (${meta.modelo}, ${VERSION_PROMPT}). Hash de contexto ${meta.hash}._
${meta.noVerificadas.length ? `\n> ⚠️ Cifras no verificadas: ${meta.noVerificadas.join(", ")}.` : "\n> ✅ Todas las cifras se verificaron contra los datos agregados."}
`;
}
