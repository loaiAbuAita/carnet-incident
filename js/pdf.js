// Fabrique le PDF d'un document (un événement ou un bilan), entièrement sur l'appareil.
import { moyenne, aujourdhui } from "./dates.js";

const octets = async (u) => {
  const t = new Uint8Array(await (await fetch(new URL(u, import.meta.url))).arrayBuffer());
  let s = "";
  for (let i = 0; i < t.length; i += 8192) s += String.fromCharCode(...t.subarray(i, i + 8192));
  return btoa(s);
};
export const nomFichier = (e, ext) => `${`${e.jour} ${e.titre}`.replace(/[\\/:*?"<>|\n\r\t]+/g, " ").replace(/\s+/g, " ").slice(0, 80).replace(/[. ]+$/, "")}.${ext}`;

export async function pdfDocument(e, etablissement) {
  const { jsPDF } = await import("../vendor/jspdf.js");
  const d = new jsPDF({ unit: "mm", format: "a4" });
  for (const [f, s] of [["Regular", "normal"], ["Bold", "bold"]]) {
    d.addFileToVFS(`${f}.ttf`, await octets(`../fonts/AtkinsonHyperlegible-${f}.ttf`));
    d.addFont(`${f}.ttf`, "AH", s);
  }
  d.setProperties({ title: e.titre, creator: "Carnet d'incidents" });
  const G = 34, L = 156, BAS = 272, MARGE = 26;
  let y = 24;
  const police = (style, taille, couleur) => { d.setFont("AH", style); d.setFontSize(taille); d.setTextColor(couleur); };
  const ecrire = (texte, taille, { style = "normal", couleur = "#1E2440", inter = 1.5 } = {}) => {
    police(style, taille, couleur);
    const h = taille * 0.3528 * inter;
    for (const par of texte.split("\n")) {
      if (!par.trim()) { y += h * 0.6; continue; }
      for (const l of d.splitTextToSize(par.trim(), L)) {
        if (y + h > BAS) { d.addPage(); y = 24; police(style, taille, couleur); }
        d.text(l, G, y, { baseline: "top" });
        y += h;
      }
    }
  };
  const intitule = ({ titre, quand }) => {
    if (y > BAS - (quand ? 32 : 40)) { d.addPage(); y = 17; }
    y += 7;
    if (quand) ecrire(quand, 10, { couleur: "#5D6685", inter: 1.4 });
    ecrire(titre, quand ? 12 : 11, { style: "bold", couleur: quand ? "#1B2559" : "#2B3FA8", inter: 1.35 });
    y += 1.5;
  };

  if (etablissement) { ecrire(etablissement, 10, { couleur: "#5D6685" }); y += 3; }
  ecrire(e.quand, 11, { couleur: "#5D6685" });
  y += 1.5;
  const mots = e.titre.split(/\s+/).length;
  ecrire(e.titre, mots > 60 ? 12 : mots > 20 ? 15 : 20, { style: "bold", couleur: "#1B2559", inter: 1.25 });
  for (const s of e.sections) { intitule(s); if (s.texte.trim()) ecrire(s.texte.trim(), 11.5); }

  const n = d.getNumberOfPages();
  for (let p = 1; p <= n; p++) {
    d.setPage(p);
    d.setDrawColor("#E8697F"); d.setLineWidth(0.35); d.line(MARGE, 0, MARGE, 297);
    police("normal", 9, "#5D6685");
    d.text(`Document édité le ${moyenne(aujourdhui())}`, G, 285);
    if (n > 1) d.text(`${p} / ${n}`, G + L, 285, { align: "right" });
  }
  return new File([d.output("blob")], nomFichier(e, "pdf"), { type: "application/pdf" });
}
