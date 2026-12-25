// Répertoire des personnes citées dans les événements. Tout est calculé sur l'appareil, sans IA.
import { personnes } from "./noms.js";
import { reperer, carnet } from "./apercu.js";
import { etat } from "./commun.js";

let cache, noms, jamais;
function citees(e) {
  if (!cache || noms !== etat.rg.noms || jamais !== etat.rg.jamais) { cache = new WeakMap(); ({ noms, jamais } = etat.rg); }
  // La description suffit : la retranscription peut contenir des prénoms mal entendus.
  // Les anciens événements (avec « original ») n'avaient qu'un résumé : on lit aussi leur texte.
  if (!cache.has(e)) cache.set(e, personnes(reperer([e.titre, e.synthese || e.texte, e.original && e.texte].filter(Boolean).join("\n")), carnet()));
  return cache.get(e);
}
export const cite = (e, cle) => citees(e).has(cle);

/** Toutes les personnes, par ordre alphabétique, avec leur nombre d'événements. */
export function repertoire(evenements) {
  const tous = new Map();
  for (const e of evenements) for (const [cle, p] of citees(e)) {
    const x = tous.get(cle);
    if (x) { x.n++; x.autre &&= p.autre; } else tous.set(cle, { cle, n: 1, ...p });
  }
  // « Lucas Martin » n'est utile à côté de « Lucas » que s'il y a plusieurs Lucas.
  return [...tous.values()].filter((p) => !p.prenom || p.n < tous.get(p.prenom).n).sort((a, b) => a.nom.localeCompare(b.nom, "fr"));
}
