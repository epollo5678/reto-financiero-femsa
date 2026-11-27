import { CATEGORICA, fmt } from "@/lib/utils";

interface Linea { cuenta: string; cuenta_desc: string; dh: string; importe_mxn: number; comunidad: number | null }
interface AristaDoc { cuenta_a: string; cuenta_b: string; docs: number; rara: boolean }

/**
 * Subgrafo de explicación del documento (SVG): el documento al centro, cargos a la izquierda, abonos a la derecha,
 * usuario y sociedad abajo. Las relaciones raras entre cuentas se dibujan en rojo con su conteo en el universo.
 */
export function Subgrafo({ docId, usuario, sociedad, pais, lineas, aristas }: {
  docId: string; usuario: string; sociedad: string; pais: string; lineas: Linea[]; aristas: AristaDoc[];
}) {
  const W = 860, H = 430, cx = W / 2, cy = 190;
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
  const user = { x: cx - 120, y: H - 44 };
  const soc = { x: cx + 120, y: H - 44 };
  const maxImp = Math.max(...cuentas.map((l) => Math.abs(l.importe_mxn)), 1);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label="Subgrafo del documento">
      <defs>
        <radialGradient id="sgGlow"><stop offset="0%" stopColor="#ff5a36" stopOpacity="0.35" /><stop offset="100%" stopColor="#ff5a36" stopOpacity="0" /></radialGradient>
        <filter id="sgBlur"><feGaussianBlur stdDeviation="3" /></filter>
      </defs>
      <circle cx={cx} cy={cy} r={110} fill="url(#sgGlow)" />

      {/* flujo documento → cuentas */}
      {cuentas.map((l) => {
        const p = pos[l.cuenta];
        const c = CATEGORICA[(l.comunidad ?? 7) % 8];
        const mx = (p.x + cx) / 2;
        return (
          <path key={`f-${l.cuenta}`} d={`M ${cx} ${cy} C ${mx} ${cy}, ${mx} ${p.y}, ${p.x} ${p.y}`} fill="none"
                stroke={c} strokeOpacity={0.45} strokeWidth={1 + 5 * (Math.abs(l.importe_mxn) / maxImp)} />
        );
      })}

      {/* relaciones raras entre cuentas */}
      {aristas.filter((a) => pos[a.cuenta_a] && pos[a.cuenta_b]).map((a, i) => {
        const p = pos[a.cuenta_a], q = pos[a.cuenta_b];
        const midy = Math.min(p.y, q.y) - 70 - i * 14;
        if (!a.rara) return (
          <g key={`n-${a.cuenta_a}-${a.cuenta_b}`}>
            <path d={`M ${p.x} ${p.y} Q ${(p.x + q.x) / 2} ${midy - 40} ${q.x} ${q.y}`} fill="none" stroke="#ece9e2" strokeOpacity={0.22} strokeWidth={1} />
            <text x={(p.x + q.x) / 2} y={midy + 4} textAnchor="middle" fontSize="10.5" fill="#8b8a85" fontFamily="var(--font-geist-mono)">juntas en {fmt.int(a.docs)} docs</text>
          </g>
        );
        return (
          <g key={`r-${a.cuenta_a}-${a.cuenta_b}`}>
            <path d={`M ${p.x} ${p.y} Q ${(p.x + q.x) / 2} ${midy - 40} ${q.x} ${q.y}`} fill="none" stroke="#ff5a36" strokeWidth={4} opacity={0.35} filter="url(#sgBlur)" />
            <path d={`M ${p.x} ${p.y} Q ${(p.x + q.x) / 2} ${midy - 40} ${q.x} ${q.y}`} fill="none" stroke="#ff5a36" strokeWidth={1.4} strokeDasharray="4 5">
              <animate attributeName="stroke-dashoffset" from="0" to="-36" dur="1.6s" repeatCount="indefinite" />
            </path>
            <text x={(p.x + q.x) / 2} y={midy + 4} textAnchor="middle" fontSize="11" fill="#ff8a6b" fontFamily="var(--font-geist-mono)">
              juntas en {fmt.int(a.docs)} docs
            </text>
          </g>
        );
      })}

      <line x1={cx} y1={cy} x2={user.x} y2={user.y} stroke="#ece9e2" strokeOpacity={0.18} />
      <line x1={cx} y1={cy} x2={soc.x} y2={soc.y} stroke="#ece9e2" strokeOpacity={0.18} />

      {cuentas.map((l) => {
        const p = pos[l.cuenta];
        const c = CATEGORICA[(l.comunidad ?? 7) % 8];
        const izq = p.lado === "S";
        return (
          <g key={l.cuenta}>
            <circle cx={p.x} cy={p.y} r={14} fill={c} opacity={0.18} />
            <circle cx={p.x} cy={p.y} r={6} fill={c} />
            <text x={p.x + (izq ? -22 : 22)} y={p.y - 3} textAnchor={izq ? "end" : "start"} fontSize="13" fill="#ece9e2">{l.cuenta_desc.slice(0, 26)}</text>
            <text x={p.x + (izq ? -22 : 22)} y={p.y + 14} textAnchor={izq ? "end" : "start"} fontSize="10.5" fill="#8b8a85" fontFamily="var(--font-geist-mono)">
              {izq ? "CARGO" : "ABONO"} · {fmt.mxn(Math.abs(l.importe_mxn))}
            </text>
          </g>
        );
      })}

      <rect x={cx - 92} y={cy - 17} width={184} height={34} rx={17} fill="#08090b" stroke="#ff5a36" strokeOpacity={0.6} />
      <text x={cx} y={cy + 4} textAnchor="middle" fontSize="11.5" fill="#ece9e2" fontFamily="var(--font-geist-mono)">{docId}</text>

      <circle cx={user.x} cy={user.y} r={5} fill="#ece9e2" />
      <text x={user.x} y={user.y + 22} textAnchor="middle" fontSize="12" fill="#ece9e2">{usuario}</text>
      <circle cx={soc.x} cy={soc.y} r={5} fill="#ece9e2" fillOpacity={0.5} />
      <text x={soc.x} y={soc.y + 22} textAnchor="middle" fontSize="12" fill="#8b8a85">{sociedad} · {pais}</text>
    </svg>
  );
}
