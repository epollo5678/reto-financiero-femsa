import { CATEGORICA, fmt } from "@/lib/utils";

interface Linea { cuenta: string; cuenta_desc: string; dh: string; importe_mxn: number; comunidad: number | null }
interface AristaDoc { cuenta_a: string; cuenta_b: string; docs: number; rara: boolean }

/** Subgrafo de explicación del documento (SVG estático): documento al centro, sus cuentas, usuario y sociedad. */
export function Subgrafo({ docId, usuario, sociedad, pais, lineas, aristas }: {
  docId: string; usuario: string; sociedad: string; pais: string; lineas: Linea[]; aristas: AristaDoc[];
}) {
  const W = 560, H = 330, cx = W / 2, cy = H / 2 + 6;
  const cuentas = Array.from(new Map(lineas.map((l) => [l.cuenta, l])).values());
  const pos: Record<string, { x: number; y: number }> = {};
  cuentas.forEach((l, i) => {
    const ang = Math.PI + (Math.PI * (i + 1)) / (cuentas.length + 1); // semicírculo superior
    pos[l.cuenta] = { x: cx + 205 * Math.cos(ang), y: cy + 125 * Math.sin(ang) };
  });
  const user = { x: cx - 150, y: cy + 115 };
  const soc = { x: cx + 150, y: cy + 115 };
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label="Subgrafo del documento">
      {aristas.map((a) => pos[a.cuenta_a] && pos[a.cuenta_b] && (
        <g key={`${a.cuenta_a}-${a.cuenta_b}`}>
          <line x1={pos[a.cuenta_a].x} y1={pos[a.cuenta_a].y} x2={pos[a.cuenta_b].x} y2={pos[a.cuenta_b].y}
                stroke={a.rara ? "#d03b3b" : "#c9c8c2"} strokeWidth={a.rara ? 2.5 : 1.5} strokeDasharray={a.rara ? "5 4" : undefined} />
          <text x={(pos[a.cuenta_a].x + pos[a.cuenta_b].x) / 2} y={(pos[a.cuenta_a].y + pos[a.cuenta_b].y) / 2 - 6}
                textAnchor="middle" fontSize="10" fill={a.rara ? "#b02a2a" : "#6b6a65"}>
            juntas en {fmt.int(a.docs)} docs
          </text>
        </g>
      ))}
      {cuentas.map((l) => (
        <line key={`e-${l.cuenta}`} x1={cx} y1={cy} x2={pos[l.cuenta].x} y2={pos[l.cuenta].y} stroke="#8aa9d6" strokeWidth={1.5} />
      ))}
      <line x1={cx} y1={cy} x2={user.x} y2={user.y} stroke="#b8b7b1" strokeWidth={1.5} />
      <line x1={cx} y1={cy} x2={soc.x} y2={soc.y} stroke="#b8b7b1" strokeWidth={1.5} />
      {cuentas.map((l) => {
        const p = pos[l.cuenta];
        return (
          <g key={l.cuenta}>
            <circle cx={p.x} cy={p.y} r={13} fill={CATEGORICA[(l.comunidad ?? 7) % 8]} stroke="#fff" strokeWidth={2} />
            <text x={p.x} y={p.y + 4} textAnchor="middle" fontSize="10" fontWeight="700" fill="#fff">{l.dh === "S" ? "C" : "A"}</text>
            <text x={p.x} y={p.y - 19} textAnchor="middle" fontSize="11" fontWeight="600" fill="#1f2937">{l.cuenta_desc.slice(0, 30)}</text>
            <text x={p.x} y={p.y + 27} textAnchor="middle" fontSize="10" fill="#6b6a65">{l.dh === "S" ? "cargo" : "abono"} {fmt.mxn(Math.abs(l.importe_mxn))}</text>
          </g>
        );
      })}
      <rect x={cx - 62} y={cy - 14} width={124} height={28} rx={6} fill="#1c5cab" />
      <text x={cx} y={cy + 4} textAnchor="middle" fontSize="11" fontWeight="600" fill="#fff" fontFamily="monospace">{docId}</text>
      <circle cx={user.x} cy={user.y} r={9} fill="#d03b3b" />
      <text x={user.x} y={user.y + 24} textAnchor="middle" fontSize="11" fontWeight="600" fill="#1f2937">{usuario}</text>
      <circle cx={soc.x} cy={soc.y} r={9} fill="#1baf7a" />
      <text x={soc.x} y={soc.y + 24} textAnchor="middle" fontSize="11" fontWeight="600" fill="#1f2937">{sociedad} · {pais}</text>
    </svg>
  );
}
