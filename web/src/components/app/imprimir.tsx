"use client";

import { Printer } from "lucide-react";
import { Button } from "@/components/ui";

/** Exportar a PDF con el diálogo de impresión del navegador (la página tiene estilos de impresión). */
export function BotonImprimir() {
  return (
    <Button variant="outline" onClick={() => window.print()}>
      <Printer />PDF / imprimir
    </Button>
  );
}
