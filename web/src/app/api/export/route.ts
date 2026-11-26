import ExcelJS from "exceljs";
import { rpc } from "@/lib/db";
import { argsBandeja, type Bandeja } from "@/lib/bandeja";

export const dynamic = "force-dynamic";

const COLS: { header: string; key: string; width: number; fmt?: string }[] = [
  { header: "Documento", key: "doc_id", width: 22 },
  { header: "Fecha contable", key: "fecha_contable", width: 14 },
  { header: "Fecha creación", key: "fecha_creacion", width: 14 },
  { header: "País", key: "pais", width: 12 },
  { header: "Sociedad", key: "sociedad", width: 10 },
  { header: "Usuario", key: "usuario", width: 14 },
  { header: "Área", key: "area", width: 22 },
  { header: "Tipo doc.", key: "tipo_doc", width: 9 },
  { header: "Transacción", key: "transaccion", width: 11 },
  { header: "Captura manual", key: "captura_manual", width: 9 },
  { header: "Monto MXN", key: "monto_mxn", width: 16, fmt: "#,##0.00" },
  { header: "Score", key: "score", width: 9, fmt: "0.0" },
  { header: "Percentil", key: "percentil", width: 9, fmt: "0.00" },
  { header: "Prioridad", key: "prioridad", width: 9 },
  { header: "Reglas violadas", key: "reglas", width: 16 },
  { header: "Explicación", key: "explicacion", width: 70 },
  { header: "Segunda opinión (percentil autoencoder)", key: "segunda_opinion", width: 14, fmt: "0.0" },
  { header: "Veredicto auditor", key: "veredicto_auditor", width: 14 },
  { header: "Comentario", key: "comentario_auditor", width: 40 },
];

export async function GET(req: Request) {
  const url = new URL(req.url);
  const sp = Object.fromEntries(url.searchParams.entries());
  const formato = sp.formato === "csv" ? "csv" : "xlsx";
  const args = { ...argsBandeja(sp, 5000), p_pagina: 1 };
  const b = await rpc<Bandeja>("app_bandeja", args);
  const filas = b.filas.map((d) => ({
    ...d,
    captura_manual: d.captura_manual ? "Sí" : "No",
    reglas: (d.reglas_violadas ?? []).join(", "),
    explicacion: (d.explicacion ?? []).map((e) => `${e.evidencia} (${e.puntos} pts)`).join(" · "),
  })) as unknown as Record<string, unknown>[];
  const fecha = new Date().toISOString().slice(0, 10);

  if (formato === "csv") {
    const esc = (v: unknown) => {
      const s = v == null ? "" : String(v);
      return /[",\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const csv = [COLS.map((c) => c.header).join(","), ...filas.map((f) => COLS.map((c) => esc(f[c.key])).join(","))].join("\r\n");
    return new Response("﻿" + csv, {
      headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="excepciones_${fecha}.csv"` },
    });
  }

  const wb = new ExcelJS.Workbook();
  wb.creator = "LedgerGraph";
  const ws = wb.addWorksheet("Excepciones", { views: [{ state: "frozen", ySplit: 1 }] });
  ws.columns = COLS.map((c) => ({ header: c.header, key: c.key, width: c.width, style: c.fmt ? { numFmt: c.fmt } : {} }));
  filas.forEach((f) => ws.addRow(f));
  const h = ws.getRow(1);
  h.font = { bold: true, color: { argb: "FFFFFFFF" } };
  h.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF1C5CAB" } };
  h.alignment = { vertical: "middle", wrapText: true };
  h.height = 30;
  ws.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: COLS.length } };
  const info = wb.addWorksheet("Filtros");
  info.addRows([
    ["Generado", new Date().toLocaleString("es-MX")],
    ["Documentos", b.total],
    ["Monto MXN", b.monto],
    ["Filtros", JSON.stringify(args.f)],
    ["Nota", "Una excepción no es un error: es un documento que Auditoría debe indagar."],
  ]);
  info.getColumn(1).width = 14;
  info.getColumn(2).width = 80;
  const buf = await wb.xlsx.writeBuffer();
  return new Response(buf as ArrayBuffer, {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="excepciones_${fecha}.xlsx"`,
    },
  });
}
