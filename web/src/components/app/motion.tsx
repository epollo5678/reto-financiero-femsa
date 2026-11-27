"use client";

import { animate, motion, useInView, useMotionValue, useTransform } from "framer-motion";
import { useEffect, useRef, useState } from "react";
import { fmt } from "@/lib/utils";

const EASE = [0.22, 1, 0.36, 1] as const;

/** Entrada suave (sube y aparece). Se usa desde componentes de servidor. */
export function Reveal({ children, delay = 0, y = 14, className }: { children: React.ReactNode; delay?: number; y?: number; className?: string }) {
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y, filter: "blur(6px)" }}
      animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
      transition={{ duration: 0.9, delay, ease: EASE }}
    >
      {children}
    </motion.div>
  );
}

/** Igual que Reveal pero espera a que el bloque entre en pantalla. */
export function InView({ children, delay = 0, className }: { children: React.ReactNode; delay?: number; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const seen = useInView(ref, { once: true, margin: "-60px" });
  return (
    <motion.div
      ref={ref}
      className={className}
      initial={{ opacity: 0, y: 18 }}
      animate={seen ? { opacity: 1, y: 0 } : {}}
      transition={{ duration: 0.9, delay, ease: EASE }}
    >
      {children}
    </motion.div>
  );
}

export type Formato = "int" | "mxn" | "mxnFull" | "pct" | "pct2" | "dec1" | "dec2";
const FORMAT: Record<Formato, (v: number) => string> = {
  int: (v) => fmt.int(Math.round(v)),
  mxn: (v) => fmt.mxn(v),
  mxnFull: (v) => fmt.mxnFull(v),
  pct: (v) => fmt.pct(v, 0),
  pct2: (v) => fmt.pct(v, 2),
  dec1: (v) => fmt.dec1(v),
  dec2: (v) => fmt.dec2(v),
};

/** Número que cuenta hasta su valor (y re-anima cuando cambia, p. ej. en la vista previa de reglas). */
export function Num({ value, format = "int", duration = 1.4, className }: { value: number; format?: Formato; duration?: number; className?: string }) {
  const mv = useMotionValue(0);
  const text = useTransform(mv, (v) => FORMAT[format](v));
  const ref = useRef<HTMLSpanElement>(null);
  const seen = useInView(ref, { once: true });
  const [primero, setPrimero] = useState(true);
  useEffect(() => {
    if (!seen) return;
    const c = animate(mv, value, { duration: primero ? duration : 0.7, ease: EASE });
    setPrimero(false);
    return () => c.stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, seen]);
  return <motion.span ref={ref} className={className}>{text}</motion.span>;
}

/** Barra que crece al aparecer. */
export function Bar({ pct, color, className, delay = 0 }: { pct: number; color: string; className?: string; delay?: number }) {
  return (
    <div className={className ?? "h-[3px] w-full overflow-hidden rounded-full bg-white/[0.05]"}>
      <motion.div
        className="h-full rounded-full"
        style={{ background: color, boxShadow: `0 0 12px ${color}55` }}
        initial={{ width: 0 }}
        animate={{ width: `${Math.max(0, Math.min(100, pct))}%` }}
        transition={{ duration: 1.1, delay, ease: EASE }}
      />
    </div>
  );
}

/** Anillo de percentil (qué tan arriba está el documento en el universo). */
export function Anillo({ pct, size = 132, color = "#ff5a36", children }: { pct: number; size?: number; color?: string; children?: React.ReactNode }) {
  const r = size / 2 - 6;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth={2} />
        <motion.circle
          cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth={2.5} strokeLinecap="round"
          strokeDasharray={c}
          initial={{ strokeDashoffset: c }}
          animate={{ strokeDashoffset: c * (1 - Math.max(0, Math.min(100, pct)) / 100) }}
          transition={{ duration: 1.8, ease: EASE, delay: 0.3 }}
          style={{ filter: `drop-shadow(0 0 6px ${color})` }}
        />
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center">{children}</div>
    </div>
  );
}
