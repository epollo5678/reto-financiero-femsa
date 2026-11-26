import "server-only";
import { cookies } from "next/headers";

/** Auditor activo (identidad mínima para registrar quién decide). Se guarda en una cookie. */
export function auditorActual(): string {
  return cookies().get("auditor")?.value || "auditor_demo";
}
