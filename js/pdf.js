// Fabrique le PDF d'un événement, entièrement sur l'appareil.
import { NIVEAUX, svgMeteo } from "./meteo.js";
import { longue, moyenne, aujourdhui, maj } from "./dates.js";

const octets = async (u) => {
  const t = new Uint8Array(await (await fetch(new URL(u, import.meta.url))).arrayBuffer());
  let s = "";
  for (let i = 0; i < t.length; i += 8192) s += String.fromCharCode(...t.subarray(i, i + 8192));
  return btoa(s);
};
export async function image(svg, cote) {
  const i = new Image();
  i.src = "data:image/svg+xml," + encodeURIComponent(svg);
  await i.decode();
  const c = document.createElement("canvas");
  c.width = c.height = cote;
  c.getContext("2d").drawImage(i, 0, 0, cote, cote);
  return c.toDataURL("image/png");
}

export const nomFichier = (e, ext) => `${`${e.date} ${e.titre}`.replace(/[\\/:*?"<>|\n\r\t]+/g, " ").replace(/\s+/g, " ").slice(0, 80).replace(/[. ]+$/, "")}.${ext}`;

export async function pdfEvenement(e, etablissement) {
  const { jsPDF } = await import("../vendor/jspdf.js");
  const d = new jsPDF({ unit: "mm", format: "a4" });
  for (const [f, s] of [["Regular", "normal"], ["Bold", "bold"]]) {
    d.addFileToVFS(`${f}.ttf`, await octets(`../fonts/AtkinsonHyperlegible-${f}.ttf`));
    d.addFont(`${f}.ttf`, "AH", s);
  }
  d.setProperties({ title: e.titre, creator: "Carnet d'incident" });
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
  const intitule = (t) => {
    if (y > BAS - 22) { d.addPage(); y = 24; }
    y += 7;
    ecrire(t, 11, { style: "bold", couleur: "#2B3FA8" });
    y += 1.5;
  };

  if (etablissement) { ecrire(etablissement, 10, { couleur: "#5D6685" }); y += 3; }
  ecrire(maj(longue(e.date)), 11, { couleur: "#5D6685" });
  y += 1.5;
  const mots = e.titre.split(/\s+/).length;
  ecrire(e.titre, mots > 60 ? 12 : mots > 20 ? 15 : 20, { style: "bold", couleur: "#1B2559", inter: 1.25 });
  y += 3;
  d.addImage(await image(svgMeteo(e.gravite, 256), 256), "PNG", G - 1, y, 9, 9);
  police("bold", 11, "#1E2440");
  d.text(`${NIVEAUX[e.gravite].nom}, niveau ${e.gravite} sur 5`, G + 10, y + 4.6, { baseline: "middle" });
  y += 10;
  if (e.synthese?.trim()) { intitule("Synthèse"); ecrire(e.synthese, 11.5); }
  if (e.texte?.trim()) { intitule("Description complète"); ecrire(e.texte, 11.5); }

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
