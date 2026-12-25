// Fabrique le document Word d'un document (un événement ou un bilan), entièrement sur l'appareil.
import { moyenne, aujourdhui } from "./dates.js";
import { nomFichier } from "./pdf.js";

export async function wordDocument(e, etablissement) {
  const { Document, Packer, Paragraph, TextRun, Footer, PageNumber, HeadingLevel, TabStopType } = await import("../vendor/docx.js");
  const gris = (text) => new TextRun({ text, color: "5A6382" });
  const recit = (t) => t.split(/\n+/).filter((p) => p.trim()).map((p) => new Paragraph({ text: p.trim() }));
  const mots = e.titre.split(/\s+/).length;
  const police = "Calibri";
  const doc = new Document({
    title: e.titre,
    creator: etablissement || "Carnet d'incidents",
    styles: {
      default: {
        document: { run: { font: police, size: 23, color: "1E2440", language: { value: "fr-FR" } }, paragraph: { spacing: { after: 120, line: 300 } } },
        heading1: { run: { font: police, size: mots > 60 ? 24 : mots > 20 ? 30 : 40, bold: true, color: "1B2559" }, paragraph: { spacing: { before: 40, after: 140, line: 260 } } },
        heading2: { run: { font: police, size: 24, bold: true, color: "2B3FA8" }, paragraph: { spacing: { before: 320, after: 80 }, keepNext: true } },
        heading3: { run: { font: police, size: 25, bold: true, color: "1B2559" }, paragraph: { spacing: { before: 0, after: 80 }, keepNext: true } },
      },
    },
    sections: [{
      properties: { page: { size: { width: 11906, height: 16838 }, margin: { top: 1300, bottom: 1200, left: 1300, right: 1300 } } },
      footers: {
        default: new Footer({ children: [new Paragraph({ tabStops: [{ type: TabStopType.RIGHT, position: 9306 }], children: [
          new TextRun({ text: `Document édité le ${moyenne(aujourdhui())}`, size: 18, color: "5A6382" }),
          new TextRun({ children: ["\t", PageNumber.CURRENT, " / ", PageNumber.TOTAL_PAGES], size: 18, color: "5A6382" }),
        ] })] }),
      },
      children: [
        ...(etablissement ? [new Paragraph({ children: [gris(etablissement)] })] : []),
        new Paragraph({ children: [gris(e.quand)], spacing: { after: 0 } }),
        new Paragraph({ text: e.titre, heading: HeadingLevel.HEADING_1 }),
        ...e.sections.flatMap((s) => [
          ...(s.quand ? [new Paragraph({ children: [gris(s.quand)], keepNext: true, spacing: { before: 280, after: 0 } })] : []),
          new Paragraph({ text: s.titre, heading: s.quand ? HeadingLevel.HEADING_3 : HeadingLevel.HEADING_2 }),
          ...recit(s.texte),
        ]),
      ],
    }],
  });
  const type = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
  return new File([await Packer.toBlob(doc)], nomFichier(e, "docx"), { type });
}
