"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { rpc } from "@/lib/db";
import { auditorActual } from "@/lib/auditor";

type Res<T = unknown> = { ok: true; data: T } | { ok: false; error: string };

async function seguro<T>(f: () => Promise<T>): Promise<Res<T>> {
  try {
    return { ok: true, data: await f() };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) };
  }
}

export async function cambiarAuditor(id: string) {
  cookies().set("auditor", id, { path: "/", httpOnly: true, sameSite: "lax", maxAge: 60 * 60 * 24 * 30 });
  revalidatePath("/", "layout");
}

export async function registrarFeedback(docId: string, veredicto: "esperada" | "a_investigar", comentario: string, regla?: string) {
  const r = await seguro(() =>
    rpc("app_feedback", { p_doc: docId, p_veredicto: veredicto, p_comentario: comentario, p_auditor: auditorActual(), p_regla: regla ?? null }),
  );
  revalidatePath(`/documento/${docId}`);
  revalidatePath("/excepciones");
  return r;
}

export async function documentosDeGrafo(filtro: object, a: string, b: string | null) {
  return seguro(() => rpc("app_docs_grafo", { f: filtro, p_cuenta_a: a, p_cuenta_b: b }));
}

export async function vistaPrevia(def: object) {
  return seguro(() => rpc<Record<string, unknown>>("vista_previa_regla", { def }));
}

export async function guardarRegla(regla: object) {
  const r = await seguro(() => rpc<{ regla: { id: string } }>("app_guardar_regla", { p_regla: regla, p_auditor: auditorActual() }));
  revalidatePath("/reglas");
  revalidatePath("/");
  return r;
}

export async function activarRegla(id: string, activa: boolean) {
  const r = await seguro(() => rpc("app_activar_regla", { p_id: id, p_activa: activa, p_auditor: auditorActual() }));
  revalidatePath("/reglas");
  return r;
}

/** Deshace una decisión (aceptada o rechazada): la sugerencia vuelve a pendiente y, si había creado una regla, se da de baja. */
export async function deshacerSugerencia(id: number) {
  const r = await seguro(() => rpc("app_deshacer_sugerencia", { p_id: id, p_auditor: auditorActual() }));
  revalidatePath("/", "layout");
  return r;
}

export async function decidirSugerencia(id: number, decision: "aceptada" | "rechazada", motivo: string) {
  const r = await seguro(() => rpc("app_decidir_sugerencia", { p_id: id, p_decision: decision, p_auditor: auditorActual(), p_motivo: motivo }));
  revalidatePath("/sugerencias");
  revalidatePath("/reglas");
  return r;
}
