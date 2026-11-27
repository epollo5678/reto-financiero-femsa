"use client";

import dynamic from "next/dynamic";

/** El grafo usa WebGL (three.js): se carga solo en el navegador. */
export const Grafo3D = dynamic(() => import("@/components/app/grafo-explorer"), {
  ssr: false,
  loading: () => (
    <div className="fixed inset-x-0 bottom-0 top-[102px] grid place-items-center bg-[radial-gradient(ellipse_at_50%_40%,#ffffff_0%,#f5f5f7_75%)]">
      <div className="flex flex-col items-center gap-5">
        <div className="relative h-12 w-12">
          <span className="absolute inset-0 animate-pulse-ring rounded-full bg-azul/30" />
          <span className="absolute inset-[30%] rounded-full bg-azul" />
        </div>
        <div className="text-[15px] font-medium text-gris">Construyendo la red</div>
      </div>
    </div>
  ),
});
