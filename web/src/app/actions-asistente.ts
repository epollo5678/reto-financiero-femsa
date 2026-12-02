"use server";

import { unstable_cache } from "next/cache";
import { preguntar, type Entidades, type Respuesta } from "@/lib/asistente";
import { ETIQUETA_DATOS } from "@/lib/db";

type Res = { ok: true; data: Respuesta } | { ok: false; error: string };

/**
 * Pregunta al asistente. La misma pregunta (con el mismo historial) se reutiliza mientras los datos no cambien:
 * ahorra cuota del nivel gratuito de Gemini. La caché se invalida con cualquier escritura (etiqueta "datos").
 */
export async function preguntarArgus(pregunta: string, historial: { rol: "usuario" | "argus"; texto: string }[], previas?: Entidades): Promise<Res> {
  const q = pregunta.trim().slice(0, 600);
  if (!q) return { ok: false, error: "Escribe una pregunta." };
  const hist = historial.slice(-4).map((m) => ({ rol: m.rol, texto: m.texto.slice(0, 1200) }));
  const clave = JSON.stringify([q.toLowerCase().replace(/\s+/g, " "), hist, previas ?? null]);
  try {
    const data = await unstable_cache(() => preguntar(q, hist, previas), ["asistente", clave], { revalidate: 3600, tags: [ETIQUETA_DATOS] })();
    return { ok: true, data };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "No se pudo responder." };
  }
}
