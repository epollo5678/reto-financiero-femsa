import { CATEGORICA, fmt } from "@/lib/utils";

interface Linea { cuenta: string; cuenta_desc: string; dh: string; importe_mxn: number; comunidad: number | null }
interface AristaDoc { cuenta_a: string; cuenta_b: string; docs: number; rara: boolean }

const TINTA = "#1d1d1f";
const GRIS = "#6e6e73";
const LINEA = "#d2d2d7";
const ROJO = "#ff3b30";
const ROJO_TEXTO = "#d70015";

/**
 * Subgrafo de explicación del documento (SVG claro): el documento al centro, cargos a la izquierda, abonos a la derecha,
 * usuario y sociedad abajo. Las relaciones raras entre cuentas se dibujan en rojo punteado con su conteo en el universo.
 */
export function Subgrafo({ docId, usuario, sociedad, pais, lineas, aristas }: {
  docId: string; usuario: string; sociedad: string; pais: string; lineas: Linea[]; aristas: AristaDoc[];
}) {
  const W = 860, H = 440, cx = W / 2, cy = 196;
  const cuentas = Array.from(new Map(lineas.map((l) => [l.cuenta, l])).values());
  const cargos = cuentas.filter((l) => l.dh === "S");
  const abonos = cuentas.filter((l) => l.dh !== "S");
  const pos: Record<string, { x: number; y: number; lado: "S" | "H" }> = {};
  const col = (ls: Linea[], x: number, lado: "S" | "H") => ls.forEach((l, i) => {
    const n = ls.length;
    pos[l.cuenta] = { x, y: cy + (i - (n - 1) / 2) * Math.min(86, 300 / Math.max(n, 1)), lado };
  });
  col(cargos, 250, "S");
  col(abonos, W - 250, "H");
  const user = { x: cx - 120, y: H - 48 };
  const soc = { x: cx + 120, y: H - 48 };
  const maxImp = Math.max(...cuentas.map((l) => Math.abs(l.importe_mxn)), 1);
  const pillW = Math.max(150, docId.length * 8.2 + 36);
  const etiqueta = { paintOrder: "stroke" as const, stroke: "#ffffff", strokeWidth: 5, strokeLinejoin: "round" as const };
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label="Subgrafo del documento" style={{ fontFamily: "inherit" }}>
      {/* usuario y sociedad */}
      <path d={`M ${cx} ${cy} C ${cx} ${cy + 90}, ${user.x} ${user.y - 90}, ${user.x} ${user.y}`} fill="none" stroke={LINEA} strokeWidth={1.2} />
      <path d={`M ${cx} ${cy} C ${cx} ${cy + 90}, ${soc.x} ${soc.y - 90}, ${soc.x} ${soc.y}`} fill="none" stroke={LINEA} strokeWidth={1.2} />

      {/* flujo documento → cuentas (grosor = importe) */}
      {cuentas.map((l) => {
        const p = pos[l.cuenta];
        const mx = (p.x + cx) / 2;
        return (
          <path key={`f-${l.cuenta}`} d={`M ${cx} ${cy} C ${mx} ${cy}, ${mx} ${p.y}, ${p.x} ${p.y}`} fill="none"
                stroke={LINEA} strokeWidth={1.2 + 6 * (Math.abs(l.importe_mxn) / maxImp)} strokeLinecap="round" />
        );
      })}

      {/* relaciones entre cuentas */}
      {aristas.filter((a) => pos[a.cuenta_a] && pos[a.cuenta_b]).map((a, i) => {
        const p = pos[a.cuenta_a], q = pos[a.cuenta_b];
        const midy = Math.min(p.y, q.y) - 70 - i * 16;
        const d = `M ${p.x} ${p.y} Q ${(p.x + q.x) / 2} ${midy - 40} ${q.x} ${q.y}`;
        if (!a.rara) return (
          <g key={`n-${a.cuenta_a}-${a.cuenta_b}`}>
            <path d={d} fill="none" stroke="#c7c7cc" strokeWidth={1} />
            <text x={(p.x + q.x) / 2} y={midy + 4} textAnchor="middle" fontSize="12" fill={GRIS} style={etiqueta}>juntas en {fmt.int(a.docs)} docs</text>
          </g>
        );
        return (
          <g key={`r-${a.cuenta_a}-${a.cuenta_b}`}>
            <path d={d} fill="none" stroke={ROJO} strokeWidth={1.8} strokeDasharray="5 5" strokeLinecap="round">
              <animate attributeName="stroke-dashoffset" from="0" to="-40" dur="1.6s" repeatCount="indefinite" />
            </path>
            <text x={(p.x + q.x) / 2} y={midy + 4} textAnchor="middle" fontSize="13" fontWeight={600} fill={ROJO_TEXTO} style={etiqueta}>
              juntas en {fmt.int(a.docs)} docs
            </text>
          </g>
        );
      })}

      {/* cuentas */}
      {cuentas.map((l) => {
        const p = pos[l.cuenta];
        const c = CATEGORICA[(l.comunidad ?? 7) % 8];
        const izq = p.lado === "S";
        return (
          <g key={l.cuenta}>
            <circle cx={p.x} cy={p.y} r={13} fill={c} fillOpacity={0.14} />
            <circle cx={p.x} cy={p.y} r={6.5} fill={c} stroke="#ffffff" strokeWidth={2} />
            <text x={p.x + (izq ? -22 : 22)} y={p.y - 3} textAnchor={izq ? "end" : "start"} fontSize="13" fontWeight={500} fill={TINTA} style={etiqueta}>
              {l.cuenta_desc.slice(0, 28)}
            </text>
            <text x={p.x + (izq ? -22 : 22)} y={p.y + 14} textAnchor={izq ? "end" : "start"} fontSize="12" fill={GRIS} style={etiqueta}>
              {izq ? "Cargo" : "Abono"} · {fmt.mxn(Math.abs(l.importe_mxn))}
            </text>
          </g>
        );
      })}

      {/* documento */}
      <rect x={cx - pillW / 2} y={cy - 19} width={pillW} height={38} rx={19} fill={TINTA} />
      <text x={cx} y={cy + 4.5} textAnchor="middle" fontSize="13" fontWeight={500} fill="#ffffff" fontFamily="var(--font-geist-mono), ui-monospace, monospace">{docId}</text>

      {/* usuario y sociedad */}
      <circle cx={user.x} cy={user.y} r={6} fill={TINTA} stroke="#ffffff" strokeWidth={2} />
      <text x={user.x} y={user.y + 24} textAnchor="middle" fontSize="13" fontWeight={500} fill={TINTA}>{usuario}</text>
      <circle cx={soc.x} cy={soc.y} r={6} fill="#86868b" stroke="#ffffff" strokeWidth={2} />
      <text x={soc.x} y={soc.y + 24} textAnchor="middle" fontSize="13" fill={GRIS}>{sociedad} · {pais}</text>
    </svg>
  );
}
