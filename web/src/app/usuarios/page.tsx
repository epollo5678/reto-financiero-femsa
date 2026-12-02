import { redirect } from "next/navigation";
import { qsDe, type SP } from "@/lib/filtros";

/** La vista de usuarios vive ahora dentro de la Bandeja ("Por usuario"). */
export default function UsuariosPage({ searchParams }: { searchParams: SP }) {
  redirect(`/excepciones${qsDe(searchParams, { vista: "usuarios" })}`);
}
