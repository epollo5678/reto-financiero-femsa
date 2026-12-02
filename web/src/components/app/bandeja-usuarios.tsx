import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { fmt } from "@/lib/utils";
import { Empty } from "@/components/app/common";
import { Num, Reveal } from "@/components/app/motion";

export interface UsuarioRiesgo {
  usuario: string; usuario_nombre: string; area: string; tipo_usuario: string; estatus: string; fecha_baja: string | null;
  docs: number; pct_manual: number; docs_reglas: number; docs_alta: number; pct_alta: number; score_promedio: number; monto: number;
  fin_semana_manual: number; despues_de_baja: number; distancia_pares: number | null; combinaciones_exclusivas: number;
}

/** Motivos en palabras: lo que hizo raro cada usuario (sin jerga). */
function motivos(u: UsuarioRiesgo): { t: string; fuerte: boolean }[] {
  const m: { t: string; fuerte: boolean }[] = [];
  if (u.estatus === "Baja") m.push({ t: `Dado de baja el ${fmt.fecha(u.fecha_baja)} y siguió capturando ${fmt.int(u.despues_de_baja)} documentos`, fuerte: true });
  if (u.tipo_usuario === "Genérico") m.push({ t: "Usuario genérico: no identifica a una persona", fuerte: true });
  if ((u.distancia_pares ?? 0) > 0.3) m.push({ t: `Usa cuentas muy distintas a las de su área (${fmt.pct(100 * (u.distancia_pares ?? 0), 0)} distinto)`, fuerte: true });
  if (u.docs_reglas > 0) m.push({ t: `${fmt.int(u.docs_reglas)} ${u.docs_reglas === 1 ? "documento rompe" : "documentos rompen"} reglas`, fuerte: false });
  if (u.fin_semana_manual > 0) m.push({ t: `${fmt.int(u.fin_semana_manual)} ${u.fin_semana_manual === 1 ? "captura manual" : "capturas manuales"} en fin de semana`, fuerte: false });
  if (u.combinaciones_exclusivas > 0) m.push({ t: `${fmt.int(u.combinaciones_exclusivas)} ${u.combinaciones_exclusivas === 1 ? "combinación de cuentas que" : "combinaciones de cuentas que"} nadie más usa`, fuerte: false });
  return m;
}

/** Bandeja vista por usuario: quién concentra lo raro, ordenado y explicado. */
export function BandejaUsuarios({ usuarios, qs }: { usuarios: UsuarioRiesgo[]; qs: string }) {
  const conSenales = usuarios
    .map((u) => ({ u, m: motivos(u) }))
    .filter(({ u, m }) => u.docs_alta > 0 || m.some((x) => x.fuerte) || u.docs_reglas > 0)
    // Primero quien tiene más proporción de documentos raros (no quien captura más), luego las señales fuertes y el volumen
    .sort((a, b) => b.u.pct_alta - a.u.pct_alta || b.m.filter((x) => x.fuerte).length - a.m.filter((x) => x.fuerte).length
      || b.u.docs_alta - a.u.docs_alta || b.u.score_promedio - a.u.score_promedio);
  const sinSenales = usuarios.length - conSenales.length;
  if (conSenales.length === 0) return <Empty>Ningún usuario con señales en este alcance.</Empty>;
  return (
    <Reveal delay={0.1}>
      <ul className="overflow-hidden rounded-4xl bg-white shadow-tile ring-1 ring-black/[0.04]">
        {conSenales.map(({ u, m }, i) => (
          <li key={u.usuario} className="border-b border-black/[0.06] last:border-0">
            <Link href={`/usuarios/${encodeURIComponent(u.usuario)}${qs}`}
                  className="group grid grid-cols-[40px_minmax(200px,1fr)_150px_minmax(280px,2fr)_16px] items-center gap-5 px-7 py-5 transition-colors hover:bg-gris-suave">
              <span className="num text-[15px] font-semibold text-gris-claro">{i + 1}</span>
              <div>
                <div className="text-[17px] font-semibold tracking-[-0.01em] text-tinta transition-colors group-hover:text-azul-texto">{u.usuario}</div>
                <div className="mt-0.5 text-[13px] text-gris">{u.area} · {fmt.pct(u.pct_manual, 0)} de captura manual</div>
              </div>
              <div>
                <div className={`num text-[30px] font-semibold leading-none tracking-[-0.03em] ${u.docs_alta > 0 ? "text-alerta" : "text-tinta"}`}>{fmt.pct(u.pct_alta, 0)}</div>
                <div className="mt-1 text-[12px] leading-snug text-gris">{fmt.int(u.docs_alta)} de {fmt.int(u.docs)} en prioridad alta</div>
              </div>
              <ul className="space-y-1">
                {m.slice(0, 3).map((x) => (
                  <li key={x.t} className="flex items-start gap-2 text-[14px] leading-snug">
                    <span className={`mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full ${x.fuerte ? "bg-alerta" : "bg-ambar"}`} />
                    <span className={x.fuerte ? "text-tinta" : "text-gris"}>{x.t}</span>
                  </li>
                ))}
              </ul>
              <ChevronRight className="h-4 w-4 text-gris-linea transition group-hover:translate-x-0.5 group-hover:text-gris" />
            </Link>
          </li>
        ))}
      </ul>
      <p className="mt-5 text-center text-[14px] text-gris">
        <Num value={sinSenales} /> usuarios más no tienen señales en este alcance.
      </p>
    </Reveal>
  );
}
