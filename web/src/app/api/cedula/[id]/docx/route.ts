import { Document, HeadingLevel, Packer, Paragraph, TextRun } from "docx";
import { rpc } from "@/lib/db";

export const dynamic = "force-dynamic";

/** Convierte una línea con **negritas** y _itálicas_ en TextRuns de Word. */
function runs(t: string): TextRun[] {
  return t.split(/(\*\*[^*]+\*\*|_[^_]+_)/g).filter(Boolean).map((p) =>
    p.startsWith("**") ? new TextRun({ text: p.slice(2, -2), bold: true })
      : p.startsWith("_") && p.endsWith("_") ? new TextRun({ text: p.slice(1, -1), italics: true })
        : new TextRun(p),
  );
}

export async function GET(_req: Request, { params }: { params: { id: string } }) {
  const c = await rpc<{ id: number; doc_id: string | null; markdown: string } | null>("app_cedula", { p_id: Number(params.id) });
  if (!c) return new Response("No existe la cédula", { status: 404 });
  const parrafos: Paragraph[] = [];
  for (const raw of c.markdown.split("\n")) {
    const l = raw.trimEnd();
    if (!l.trim() || l === "---") continue;
    if (l.startsWith("# ")) parrafos.push(new Paragraph({ heading: HeadingLevel.HEADING_1, children: runs(l.slice(2)) }));
    else if (l.startsWith("## ")) parrafos.push(new Paragraph({ heading: HeadingLevel.HEADING_2, spacing: { before: 240 }, children: runs(l.slice(3)) }));
    else if (l.startsWith("- ")) parrafos.push(new Paragraph({ bullet: { level: 0 }, children: runs(l.slice(2)) }));
    else if (l.startsWith("> ")) parrafos.push(new Paragraph({ spacing: { before: 200 }, children: runs(l.slice(2)).map((r) => r) }));
    else parrafos.push(new Paragraph({ spacing: { after: 80 }, children: runs(l) }));
  }
  const doc = new Document({
    creator: "Argus Audit",
    title: `Cédula ${c.doc_id ?? "resumen"}`,
    styles: { default: { document: { run: { font: "Calibri", size: 22 } } } },
    sections: [{ children: parrafos }],
  });
  const buf = await Packer.toBuffer(doc);
  return new Response(new Uint8Array(buf), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      "Content-Disposition": `attachment; filename="cedula_${c.doc_id ?? "resumen"}_${c.id}.docx"`,
    },
  });
}
