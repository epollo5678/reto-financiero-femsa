"use client";

import dynamic from "next/dynamic";

/** El grafo usa WebGL (three.js): se carga solo en el navegador. */
export const Grafo3D = dynamic(() => import("@/components/app/grafo-explorer"), {
  ssr: false,
  loading: () => (
    <div className="fixed inset-0 left-[76px] top-[61px] grid place-items-center">
      <div className="flex flex-col items-center gap-4">
        <div className="relative h-14 w-14">
          <span className="absolute inset-0 animate-pulse-ring rounded-full border border-signal/60" />
          <span className="absolute inset-[38%] rounded-full bg-signal shadow-[0_0_30px_#ff5a36]" />
        </div>
        <div className="eyebrow">Construyendo la red</div>
      </div>
    </div>
  ),
});
