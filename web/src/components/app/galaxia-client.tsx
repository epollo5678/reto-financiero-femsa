"use client";

import dynamic from "next/dynamic";

/** three.js solo en el navegador y después del primer pintado: el texto del héroe aparece sin esperar a WebGL. */
export const GalaxiaDiferida = dynamic(() => import("@/components/app/galaxia").then((m) => m.Galaxia), { ssr: false });
