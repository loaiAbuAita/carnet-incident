// Ce que tous les écrans partagent : données en mémoire, icônes, messages, feuilles.
import * as db from "./db.js";
import { NIVEAUX } from "./meteo.js";
import { longue, chiffres } from "./dates.js";

export const vue = document.getElementById("vue");
export const $ = (s, r = vue) => r.querySelector(s);
export const ech = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
export const sansAccent = (s) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
export const nbMots = (s) => (s.trim() ? s.trim().split(/\s+/).length : 0);
export const iphone = /iPhone|iPad/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
export const installee = () => matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
export const aller = (h) => { location.hash = h; };

const ic = (d, t = 24) => `<svg viewBox="0 0 24 24" width="${t}" height="${t}" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
export const I = {
  plus: ic('<path d="M12 5v14M5 12h14"/>'),
  micro: ic('<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3"/>'),
  loupe: ic('<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/>', 20),
  cal: ic('<rect x="4" y="5.5" width="16" height="15" rx="2.5"/><path d="M4 10.5h16M8.5 3v4M15.5 3v4"/>', 22),
  gens: ic('<circle cx="12" cy="8.2" r="3.7"/><path d="M4.8 20a7.2 7.2 0 0 1 14.4 0"/>', 22),
  reglages: ic('<path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="2.6"/><circle cx="8" cy="17" r="2.6"/>'),
  retour: ic('<path d="M15 5l-7 7 7 7"/>'),
  croix: ic('<path d="M6 6l12 12M18 6L6 18"/>', 20),
  export: ic('<path d="M12 4v11M7.5 10.5L12 15l4.5-4.5M5 19.5h14"/>', 22),
  crayon: ic('<path d="M4 20l1-4.2L16.2 4.6a1.6 1.6 0 0 1 2.3 0l.9.9a1.6 1.6 0 0 1 0 2.3L8.2 19z"/>', 22),
  corbeille: ic('<path d="M5 7h14M10 7V4.5h4V7M7 7l.8 12.5h8.4L17 7"/>', 22),
  relire: ic('<path d="M4 6h12M4 11h8M4 16h5M12.5 17l2.8 2.8L21 14"/>', 22),
};

let minuterie;
export function annoncer(texte, action) {
  const a = document.getElementById("annonce");
  a.innerHTML = `<span>${ech(texte)}</span>${action ? `<button type="button">${ech(action.nom)}</button>` : ""}`;
  a.className = "la";
  if (action) a.querySelector("button").onclick = () => { a.className = ""; action.faire(); };
  clearTimeout(minuterie);
  minuterie = setTimeout(() => (a.className = ""), action ? 9000 : 4500);
}

/** Feuille qui monte du bas. « ferme » se résout avec la valeur donnée à fermer(). */
export function feuille(titre, corps) {
  const d = document.createElement("dialog");
  d.className = "feuille";
  d.setAttribute("aria-label", titre);
  d.innerHTML = `<div class="f-tete"><h2>${ech(titre)}</h2><button type="button" class="rond" data-ferme aria-label="Fermer">${I.croix}</button></div><div class="f-corps">${corps}</div>`;
  document.body.append(d);
  let rendre, valeur;
  const ferme = new Promise((ok) => (rendre = ok));
  const fermer = (v) => { valeur = v; d.close(); };
  d.addEventListener("close", () => { rendre(valeur); setTimeout(() => d.remove(), 250); });
  d.addEventListener("click", (e) => { if (e.target === d || e.target.closest("[data-ferme]")) fermer(); });
  d.showModal();
  return { d, fermer, ferme };
}

// ---------- Données ----------
export const etat = { evenements: [], rg: {}, quitter: null, choix: null, titreBilan: "" }; // choix : événements cochés pour un export groupé
const REGLAGES = ["etablissement", "noms", "jamais", "cle:groq", "cle:claude", "modele", "moteur", "format", "nomsExport", "apercu", "sauvegarde", "voix:precis", "voix:leger"];
const parDate = (a, b) => b.date.localeCompare(a.date) || b.creeLe - a.creeLe;
const indexer = (e) => ({ ...e, _i: sansAccent([e.titre, e.synthese, e.texte, longue(e.date), chiffres(e.date), NIVEAUX[e.gravite].nom].join(" ")) });

export async function charger() {
  for (const k of REGLAGES) etat.rg[k] = await db.reglage(k);
  etat.evenements = (await db.tous()).map(indexer).sort(parDate);
}
export async function regler(k, v) { etat.rg[k] = v; await db.regler(k, v); }
export async function enregistrer({ _i, ...e }) {
  await db.ecrire(e);
  etat.evenements = etat.evenements.filter((x) => x.id !== e.id).concat(indexer(e)).sort(parDate);
}
/** Jour -> gravité la plus forte, pour les points du calendrier. */
export const marques = () => etat.evenements.reduce((m, e) => m.set(e.date, Math.max(m.get(e.date) ?? 0, e.gravite)), new Map());
