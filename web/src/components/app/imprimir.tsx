"use client";

import { Printer } from "lucide-react";
import { Button } from "@/components/ui";

/** Exportar a PDF con el diálogo de impresión del navegador (la página tiene estilos de impresión). */
export function BotonImprimir() {
  return (
    <Button onClick={() => window.print()}>
      <Printer />PDF / imprimir
    </Button>
  );
}
