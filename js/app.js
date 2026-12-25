// Démarrage, navigation et écrans de consultation.
import * as db from "./db.js";
import { NIVEAUX, svgMeteo } from "./meteo.js";
import { calendrier } from "./calendrier.js";
import { longue, moyenne, moisAnnee, jourCourt, maj, enDate, periode } from "./dates.js";
import { $, vue, ech, I, iphone, installee, annoncer, feuille, nbMots, sansAccent, etat, regler, aller, enregistrer, charger, marques } from "./commun.js";
import { ecranSaisie } from "./saisie.js";
import { ecranReglages, sauvegarder } from "./reglages.js";

const filtre = { q: "", du: null, au: null, niveaux: new Set() };

// ---------- Accueil ----------
function trouver() {
  const m = sansAccent(filtre.q).split(/\s+/).filter(Boolean);
  return etat.evenements.filter((e) =>
    m.every((x) => e._i.includes(x)) &&
    (!filtre.du || (e.date >= filtre.du && e.date <= filtre.au)) &&
    (!filtre.niveaux.size || filtre.niveaux.has(e.gravite)));
}

function surligner(texte) {
  const m = sansAccent(filtre.q).split(/\s+/).filter((x) => x.length > 1);
  const plat = sansAccent(texte);
  if (!m.length || plat.length !== texte.length) return ech(texte);
  const vu = new Array(texte.length).fill(false);
  for (const x of m) for (let i = plat.indexOf(x); i >= 0; i = plat.indexOf(x, i + 1)) vu.fill(true, i, i + x.length);
  let r = "", i = 0;
  while (i < texte.length) {
    let j = i;
    while (j < texte.length && vu[j] === vu[i]) j++;
    const t = ech(texte.slice(i, j));
    r += vu[i] ? `<mark>${t}</mark>` : t;
    i = j;
  }
  return r;
}

/** Sous le titre : le passage qui contient le mot cherché, sinon la synthèse. */
function extrait(e) {
  const base = (e.synthese || e.texte || "").replace(/\s+/g, " ").trim();
  const m = sansAccent(filtre.q).split(/\s+/).find((x) => x.length > 1);
  if (!m || sansAccent(e.titre).includes(m) || sansAccent(base.slice(0, 90)).includes(m)) return base.slice(0, 220);
  for (const s of [e.synthese, e.texte]) {
    const t = (s ?? "").replace(/\s+/g, " "), i = sansAccent(t).indexOf(m);
    if (i >= 0) {
      const debut = i > 30 ? t.lastIndexOf(" ", i - 30) + 1 : 0;
      return (debut ? "…" : "") + t.slice(debut, i + 160);
    }
  }
  return base.slice(0, 220);
}

const textePeriode = () => (filtre.du === filtre.au ? `le ${moyenne(filtre.du)}` : periode(filtre.du, filtre.au));

function ecranAccueil() {
  vue.className = "accueil";
  vue.innerHTML = `
    <header class="tete"><h1>Carnet d'incident</h1><button type="button" class="rond" id="reglages" aria-label="Réglages">${I.reglages}</button></header>
    <div class="outils">
      <div class="ligne-recherche">
        <label class="champ-recherche">${I.loupe}<input id="q" type="search" placeholder="Mot, nom, mois ou année" aria-label="Chercher dans tous les événements" autocomplete="off" enterkeyhint="search" value="${ech(filtre.q)}"></label>
        <button type="button" class="carre" id="dates" aria-label="Chercher par date">${I.cal}</button>
      </div>
      <div class="niveaux-filtre" role="group" aria-label="Filtrer par gravité">${NIVEAUX.slice(1).map((n, i) => `<button type="button" data-n="${i + 1}" aria-pressed="${filtre.niveaux.has(i + 1)}" aria-label="${n.nom}" title="${n.nom}">${svgMeteo(i + 1, 26)}</button>`).join("")}</div>
      <div id="periode"></div>
    </div>
    ${iphone && !installee() ? `<div class="encart"><b>À installer avant de commencer</b><p>Touchez Partager, puis « Sur l'écran d'accueil », et ouvrez le carnet depuis son icône. Ce qui est saisi ici, dans Safari, ne suivra pas dans l'application.</p></div>` : ""}
    <div id="rappel"></div>
    <div id="liste"></div>
    <button type="button" class="nouveau" id="nouveau">${I.plus}Nouvel événement</button>`;
  $("#reglages").onclick = () => aller("/reglages");
  $("#nouveau").onclick = () => aller("/nouveau");
  $("#q").oninput = (e) => { filtre.q = e.target.value; lister(); };
  $("#q").onkeydown = (e) => { if (e.key === "Enter") e.target.blur(); };
  $("#dates").onclick = choisirPeriode;
  $(".niveaux-filtre").onclick = (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    const n = +b.dataset.n;
    if (!filtre.niveaux.delete(n)) filtre.niveaux.add(n);
    b.setAttribute("aria-pressed", filtre.niveaux.has(n));
    lister();
  };
  lister();
  rappelSauvegarde();
}

function lister() {
  const l = trouver(), actif = filtre.q.trim() || filtre.du || filtre.niveaux.size, s = l.length > 1 ? "s" : "";
  $("#dates").classList.toggle("actif", !!filtre.du);
  $("#periode").innerHTML = filtre.du ? `<button type="button" class="pastille" aria-label="${ech(maj(textePeriode()))}, retirer ce filtre">${ech(maj(textePeriode()))}${I.croix}</button>` : "";
  if (filtre.du) $("#periode button").onclick = () => { filtre.du = filtre.au = null; lister(); };
  if (!etat.evenements.length) {
    $("#liste").innerHTML = `<div class="vide">${svgMeteo(1, 56)}<p><strong>Le carnet est vide.</strong></p><p>Touchez « Nouvel événement », choisissez la date et racontez ce qui s'est passé.</p></div>`;
    return;
  }
  if (!l.length) {
    $("#liste").innerHTML = `<div class="vide"><p><strong>Aucun événement ne correspond.</strong></p><p>Essayez un autre mot ou élargissez la période.</p><button type="button" class="second" id="tout">Tout afficher</button></div>`;
    $("#tout").onclick = () => { filtre.q = ""; filtre.du = filtre.au = null; filtre.niveaux.clear(); ecranAccueil(); };
    return;
  }
  let mois = "", r = actif ? `<p class="compte">${l.length} événement${s} trouvé${s}</p>` : "";
  for (const e of l) {
    const m = e.date.slice(0, 7);
    if (m !== mois) { r += `${mois ? "</ol>" : ""}<h2 class="mois">${maj(moisAnnee(e.date))}</h2><ol class="page">`; mois = m; }
    r += `<li><a href="#/e/${e.id}"><time datetime="${e.date}"><b>${enDate(e.date).getDate()}</b>${jourCourt(e.date)}</time><div class="corps"><h3>${surligner(e.titre)}</h3><p>${surligner(extrait(e))}</p></div><span class="ciel" role="img" aria-label="${NIVEAUX[e.gravite].nom}">${svgMeteo(e.gravite, 30)}</span></a></li>`;
  }
  $("#liste").innerHTML = `${r}</ol>`;
}

function choisirPeriode() {
  const { d, fermer } = feuille("Chercher par date", `<p class="aide">Touchez un jour, puis un second pour une période.</p><div id="c"></div><div class="actions"><button type="button" class="second" id="eff">Effacer</button><button type="button" class="premier" id="voir"></button></div>`);
  const compter = () => { const n = trouver().length; $("#voir", d).textContent = n ? `Voir ${n} événement${n > 1 ? "s" : ""}` : "Aucun événement"; };
  calendrier($("#c", d), { du: filtre.du, au: filtre.au, periode: true, marques: marques(), onChoix: (a, b) => { filtre.du = a; filtre.au = b; compter(); lister(); } });
  $("#eff", d).onclick = () => { filtre.du = filtre.au = null; lister(); fermer(); };
  $("#voir", d).onclick = () => fermer();
  compter();
}

function rappelSauvegarde() {
  const { sauvegarde } = etat.rg;
  if (etat.evenements.length < 5 || Date.now() - (sauvegarde ?? 0) < 30 * 864e5) return;
  $("#rappel").innerHTML = `<div class="rappel"><span>${sauvegarde ? "La dernière sauvegarde a plus d'un mois." : "Le carnet n'a jamais été sauvegardé."} Tout est sur cet appareil.</span><button type="button" class="lien">Sauvegarder</button></div>`;
  $("#rappel button").onclick = () => sauvegarder().then((fait) => { if (fait && $("#rappel")) $("#rappel").innerHTML = ""; });
}

// ---------- Un événement ----------
function ecranEvenement(id) {
  const e = etat.evenements.find((x) => x.id === id);
  if (!e) return remplacer("/");
  const differe = e.original && e.original.trim() !== e.texte.trim();
  vue.className = "lecture";
  vue.innerHTML = `
    <header class="barre"><button type="button" class="rond" id="retour" aria-label="Retour au carnet">${I.retour}</button><span></span>
      <button type="button" class="rond" id="suppr" aria-label="Supprimer">${I.corbeille}</button><button type="button" class="rond" id="modif" aria-label="Modifier">${I.crayon}</button></header>
    <article class="feuillet">
      <p class="quand">${maj(longue(e.date))}</p>
      <h1 class="${nbMots(e.titre) > 20 ? "long" : ""}">${ech(e.titre)}</h1>
      <p class="niveau">${svgMeteo(e.gravite, 32)}<span>${NIVEAUX[e.gravite].nom}</span><small>${e.gravite} sur 5</small></p>
      ${e.synthese ? `<h2>Synthèse</h2><div class="texte">${ech(e.synthese)}</div>` : ""}
      ${e.texte ? `<h2>Description complète</h2><div class="texte">${ech(e.texte)}</div>` : ""}
      ${differe ? `<details><summary>Voir la version dictée d'origine</summary><div class="texte">${ech(e.original)}</div></details>` : ""}
    </article>
    <div class="pied"><button type="button" class="premier" id="exporter">${I.export}Exporter</button></div>`;
  $("#retour").onclick = () => aller("/");
  $("#modif").onclick = () => aller(`/e/${id}/modifier`);
  $("#suppr").onclick = async () => {
    const { d, fermer, ferme } = feuille("Supprimer cet événement ?", `<p>« ${ech(e.titre.slice(0, 120))} » sera effacé de cet appareil.</p><div class="actions"><button type="button" class="second" data-ferme>Garder</button><button type="button" class="danger" id="oui">Supprimer</button></div>`);
    $("#oui", d).onclick = () => fermer(true);
    if (!(await ferme)) return;
    await db.effacer(id);
    etat.evenements = etat.evenements.filter((x) => x.id !== id);
    remplacer("/");
    annoncer("Événement supprimé", { nom: "Annuler", faire: async () => { await enregistrer(e); router(); } });
  };
  $("#exporter").onclick = async () => (await import("./export.js")).ecranExport(e);
}

// ---------- Navigation ----------
let defilement = 0, precedent = null;
/** Change d'écran sans empiler l'historique. */
export function remplacer(h) { history.replaceState(null, "", `#${h}`); return router(); }
export function router() {
  etat.quitter?.(); etat.quitter = null;
  document.querySelectorAll("dialog[open]").forEach((d) => d.close());
  const h = location.hash.slice(1) || "/";
  if (precedent === "/") defilement = scrollY;
  precedent = h;
  const dessiner = async () => {
    const m = h.match(/^\/e\/([\w-]+)(\/modifier)?$/);
    if (h === "/nouveau") await ecranSaisie();
    else if (m) await (m[2] ? ecranSaisie(m[1]) : ecranEvenement(m[1]));
    else if (h === "/reglages") ecranReglages();
    else ecranAccueil();
    scrollTo(0, h === "/" ? defilement : 0);
  };
  if (document.startViewTransition && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
    const t = document.startViewTransition(dessiner);
    t.ready.catch(() => {}); t.finished.catch(() => {});
    return t.updateCallbackDone;
  }
  return dessiner();
}

async function serviceHorsLigne() {
  if (!("serviceWorker" in navigator)) return;
  const deja = navigator.serviceWorker.controller;
  const auChangement = (f) => navigator.serviceWorker.addEventListener("controllerchange", f, { once: true });
  // Premier lancement : on recharge une fois pour passer en mode isolé (dictée plus rapide).
  if (!deja) auChangement(() => { if (["", "#/"].includes(location.hash) && !document.querySelector("dialog[open]")) location.reload(); });
  const r = await navigator.serviceWorker.register("sw.js");
  if (!deja) return;
  const proposer = (sw) => annoncer("Une nouvelle version est prête", { nom: "Mettre à jour", faire: () => { auChangement(() => location.reload()); sw.postMessage("activer"); } });
  if (r.waiting) proposer(r.waiting);
  r.addEventListener("updatefound", () => { const n = r.installing; n.addEventListener("statechange", () => n.state === "installed" && proposer(n)); });
}

try {
  await charger();
  addEventListener("hashchange", router);
  router();
  serviceHorsLigne().catch(console.error);
} catch (e) {
  console.error(e);
  vue.innerHTML = `<div class="vide"><p><strong>Le carnet ne peut pas s'ouvrir.</strong></p><p>Le navigateur bloque l'enregistrement local, souvent à cause de la navigation privée. Ouvrez la page dans une fenêtre normale.</p></div>`;
}
