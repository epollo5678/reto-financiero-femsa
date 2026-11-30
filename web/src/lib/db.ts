import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import postgres from "postgres";

/**
 * Capa de datos del servidor. La app SOLO llama funciones SQL de la API (sql/08_api_app.sql y 09_api_acciones.sql):
 * toda la lógica de negocio vive en Postgres.
 *
 * - Producción / Vercel: supabase-js con la service role key (SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY).
 * - Desarrollo local sin la llave: conexión directa a Postgres (SUPABASE_DB_URL), también solo en el servidor.
 * Nunca se expone ninguna llave al navegador.
 */

const FUNCIONES = new Set([
  "app_resumen", "app_grafo", "app_docs_grafo", "app_documento", "app_catalogos", "app_usuarios", "app_usuario",
  "app_bandeja", "app_reglas", "app_regla", "app_guardar_regla", "app_activar_regla", "app_sugerencias",
  "app_decidir_sugerencia", "app_deshacer_sugerencia", "app_feedback", "app_laboratorio", "vista_previa_regla",
  "app_cedula_buscar", "app_guardar_cedula", "app_cedula", "app_cedulas",
]);

type Args = Record<string, unknown>;

let supa: SupabaseClient | null = null;
let pg: ReturnType<typeof postgres> | null = null;
let serializar = false;

/**
 * Fila de consultas: en el modo "transaction" del pooler, postgres.js encima varias consultas en la misma conexión
 * y una se queda esperando para siempre (timeout). Mandándolas de una en una no pasa.
 */
let cola: Promise<unknown> = Promise.resolve();
function enFila<T>(f: () => Promise<T>): Promise<T> {
  const p = cola.then(f, f);
  cola = p.catch(() => undefined);
  return p;
}

function cliente(): { tipo: "supabase"; c: SupabaseClient } | { tipo: "pg"; c: ReturnType<typeof postgres> } {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (url && key) {
    supa ??= createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
    return { tipo: "supabase", c: supa };
  }
  const dbUrl = process.env.SUPABASE_DB_URL;
  if (dbUrl) {
    if (process.env.VERCEL) {
      // En Vercel cada función serverless abre su propio pool. En modo "session" (puerto 5432) cada conexión ocupa
      // un lugar fijo del pooler (límite 15) y se agota → EMAXCONNSESSION. Se usa el modo "transaction" (6543),
      // que comparte conexiones, con una sola conexión por instancia y las consultas en fila (ver enFila).
      pg ??= postgres(urlTransaccional(dbUrl), { max: 1, idle_timeout: 10, max_lifetime: 60 * 5, connect_timeout: 15, prepare: false, fetch_types: false });
      serializar = true;
    } else {
      pg ??= postgres(dbUrl, { max: 4, idle_timeout: 20, prepare: false });
    }
    return { tipo: "pg", c: pg };
  }
  throw new Error("Configura SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY (o SUPABASE_DB_URL) en web/.env.local");
}

/** Cambia el pooler de Supabase de modo session (5432) a modo transaction (6543); otras URLs no se tocan. */
function urlTransaccional(u: string): string {
  return u.replace(/(@[^/]*pooler\.supabase\.com):5432(\/|$)/, "$1:6543$2");
}

function castDe(v: unknown): string {
  if (v === null || v === undefined) return "text";
  if (typeof v === "object") return "jsonb";
  if (typeof v === "boolean") return "boolean";
  if (typeof v === "number") return Number.isInteger(v) ? "int" : "numeric"; // int → bigint es implícito; bigint → int no
  return "text";
}

export async function rpc<T = unknown>(fn: string, args: Args = {}): Promise<T> {
  if (!FUNCIONES.has(fn)) throw new Error(`Función no permitida: ${fn}`);
  const db = cliente();
  if (db.tipo === "supabase") {
    const { data, error } = await db.c.rpc(fn, args);
    if (error) throw new Error(error.message);
    return data as T;
  }
  const keys = Object.keys(args);
  // Los objetos van con db.c.json(): el driver los serializa una sola vez (si se pasa un string ya serializado,
  // postgres.js lo vuelve a codificar y la función recibe un escalar JSON en lugar de un objeto).
  const params = keys.map((k) => {
    const v = args[k];
    return v !== null && typeof v === "object" ? db.c.json(v as never) : (v as string | number | boolean | null);
  });
  const named = keys.map((k, i) => `${k} => $${i + 1}::${castDe(args[k])}`).join(", ");
  const consulta = () => db.c.unsafe(`select public.${fn}(${named}) as r`, params as never[]);
  const rows = serializar ? await enFila(consulta) : await consulta();
  return rows[0].r as T;
}
