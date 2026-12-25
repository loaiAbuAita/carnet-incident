// Aperçu des noms repérés : on touche un mot pour le cacher ou le montrer. Sert avant l'IA et avant un export.
import * as N from "./noms.js";
import { $, ech, feuille, etat, regler } from "./commun.js";
import { maj } from "./dates.js";

export const carnet = () => new Set((etat.rg.noms ?? []).flatMap((x) => [N.norme(x), ...N.norme(x).split(/\s+/)]).filter((x) => x.length > 1));
export const reperer = (texte) => N.analyser(texte, { carnet: carnet(), jamais: new Set(etat.rg.jamais ?? []) });

/** textes : une ou plusieurs chaînes. Renvoie leurs morceaux après les choix, ou null si on renonce. */
export async function choisirNoms(textes, { titre, aide, bouton, retenir = false }) {
  let blocs = textes.map(reperer);
  const { d, fermer, ferme } = feuille(titre, `<p class="aide">${aide}</p><div id="sugg"></div><div class="apercu" id="ap"></div><div class="actions"><button type="button" class="second" data-ferme>Annuler</button><button type="button" class="premier" id="go"></button></div>`);
  let proches = [];
  function dessiner() {
    $("#ap", d).innerHTML = blocs.map((m, b) => m.map((x, i) => (x.mot ? `<button type="button" data-b="${b}" data-i="${i}" class="${x.masque ? "cache" : ""}" aria-pressed="${!!x.masque}">${ech(x.t)}</button>` : ech(x.t))).join("")).filter(Boolean).join("\n\n");
    $("#go", d).textContent = bouton(blocs.flat().some((x) => x.masque));
    proches = N.suggestions(blocs.flat(), (etat.rg.noms ?? []).flatMap((x) => x.split(/\s+/)));
    $("#sugg", d).innerHTML = proches.map((x, i) => `<div class="sugg"><span>« ${ech(x.dit)} », ou plutôt <b>${ech(x.connu)}</b> ?</span><button type="button" class="lien" data-s="${i}">Corriger</button></div>`).join("");
  }
  const changer = (f) => { blocs = blocs.map((m) => m.map(f)); };
  $("#sugg", d).onclick = (e) => {
    const x = proches[e.target.dataset.s];
    if (!x) return;
    changer((y) => (y.t === x.dit ? { ...y, t: x.connu } : y));
    dessiner();
  };
  $("#ap", d).onclick = (e) => {
    const x = blocs[e.target.dataset.b]?.[e.target.dataset.i];
    if (!x) return;
    const n = N.norme(x.t), cache = !x.masque;
    changer((y) => (y.mot && N.norme(y.t) === n ? { ...y, masque: cache } : y));
    // Avant l'IA, le choix est retenu pour les prochaines fois. Pas à l'export : laisser un nom en entier
    // dans un document ne doit jamais l'enlever de la protection.
    if (retenir && x.sorte === "NOM") {
      const jamais = new Set(etat.rg.jamais ?? []);
      if (cache) { jamais.delete(n); if (!carnet().has(n)) regler("noms", [...(etat.rg.noms ?? []), maj(x.t)]); }
      else { jamais.add(n); regler("noms", (etat.rg.noms ?? []).filter((y) => N.norme(y) !== n)); }
      regler("jamais", [...jamais]);
    }
    dessiner();
  };
  $("#go", d).onclick = () => fermer(true);
  dessiner();
  return (await ferme) ? blocs : null;
}
