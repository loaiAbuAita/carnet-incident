// Bilan de plusieurs événements : synthèse globale et détail légèrement raccourci, rédigés par l'IA puis exportés.
import * as db from "./db.js";
import { $, vue, ech, I, annoncer, etat, aller } from "./commun.js";
import { aujourdhui, longue, moyenne, maj } from "./dates.js";
import { MODELE_DEFAUT, serviceDe } from "./ia.js";
import { remplacer } from "./app.js";
import { expliquerIA, echec, grandir } from "./saisie.js";

export const BROUILLON = "brouillon:bilan";
const source = (e) => (e.synthese || e.texte || "").trim();

export async function ecranBilan() {
  const { rg } = etat, ancien = await db.reglage(BROUILLON);
  const choisis = etat.evenements.filter((e) => etat.choix?.has(e.id)).reverse(); // du plus ancien au plus récent
  if (!choisis.length && !ancien) return remplacer("/");
  const signature = choisis.map((e) => `${e.id}:${e.modifieLe}`).join("|");
  // Le même choix retrouve le bilan déjà rédigé : rien n'est redemandé à l'IA.
  const v = ancien && (!choisis.length || ancien.signature === signature) ? ancien
    : { signature, titre: etat.titreBilan || "Bilan des événements", synthese: "", ia: false, parties: choisis.map((e) => ({ id: e.id, date: e.date, titre: e.titre, texte: source(e) })) };
  const n = v.parties.length;
  let occupe = false;

  vue.className = "bilan";
  vue.innerHTML = `
    <header class="barre"><button type="button" class="rond" id="retour" aria-label="Retour au choix des événements">${I.retour}</button><span>${n} événement${n > 1 ? "s" : ""} à exporter</span></header>
    <form class="formulaire" novalidate>
      <section><label for="b-titre">Titre du document</label><textarea id="b-titre" rows="1">${ech(v.titre)}</textarea></section>
      <section><button type="button" class="relire" id="rediger">${I.relire}<span>Rédiger le bilan</span></button>
        <p class="note">L'IA écrit une synthèse globale et raccourcit un peu chaque description. Les noms sont cachés avant l'envoi.</p>
        <button type="button" class="lien" id="origine" hidden>Remettre les descriptions d'origine</button></section>
      <section><label for="b-synthese">Synthèse globale</label><textarea id="b-synthese" rows="4" placeholder="Rédigée par l'IA, ou à écrire vous-même.">${ech(v.synthese)}</textarea></section>
      <h2>Détail des événements</h2>
      ${v.parties.map((p, i) => `<section><label for="p${i}"><small>${maj(longue(p.date))}</small>${ech(p.titre)}</label><textarea id="p${i}" data-i="${i}" rows="2">${ech(p.texte)}</textarea></section>`).join("")}
    </form>
    <div class="pied"><button type="button" class="premier" id="exporter">${I.export}Exporter</button></div>`;

  const T = $("#b-titre"), S = $("#b-synthese"), formulaire = $("form"), champs = [...vue.querySelectorAll("[data-i]")];
  const garder = () => { v.titre = T.value; v.synthese = S.value; champs.forEach((c, i) => (v.parties[i].texte = c.value)); return db.regler(BROUILLON, { ...v }); };
  const afficher = () => { S.value = v.synthese; champs.forEach((c, i) => (c.value = v.parties[i].texte)); [T, S, ...champs].forEach(grandir); $("#origine").hidden = !v.ia; };
  afficher();
  formulaire.onsubmit = (e) => e.preventDefault();
  formulaire.oninput = (e) => { grandir(e.target); garder(); };
  $("#retour").onclick = () => aller("/");

  const originaux = () => v.parties.map((p) => { const e = etat.evenements.find((x) => x.id === p.id); return e ? source(e) : p.texte; });
  $("#origine").onclick = () => { originaux().forEach((t, i) => (v.parties[i].texte = t)); v.synthese = ""; v.ia = false; afficher(); garder(); };

  $("#rediger").onclick = async () => {
    if (occupe) return;
    const modele = rg.modele ?? MODELE_DEFAUT, cle = rg[`cle:${serviceDe(modele)}`];
    if (!cle) return expliquerIA();
    const b = $("#rediger"), dire = (t) => { b.lastElementChild.textContent = t; };
    const pleins = originaux().map((texte, i) => ({ i, texte })).filter((x) => x.texte);
    if (!pleins.length) return annoncer("Ces événements n'ont pas de description.");
    occupe = true;
    b.classList.add("travaille");
    let veille;
    try {
      dire("Recherche des noms…");
      const [{ choisirNoms, reperer }, { masquerTous, demasquer, nomsPerdus }, { faireBilan }] = await Promise.all([import("./apercu.js"), import("./noms.js"), import("./ia.js")]);
      const textes = pleins.flatMap((x) => [v.parties[x.i].titre, x.texte]);
      const blocs = rg.apercu === false ? textes.map(reperer) : await choisirNoms(textes, { titre: "Avant l'envoi à l'IA", aide: "Les mots surlignés seront remplacés par des codes. Touchez un mot pour le cacher ou le montrer.", bouton: (x) => (x ? "Cacher et envoyer" : "Envoyer"), retenir: true });
      if (!blocs) return;
      const { textes: m, table } = masquerTous(blocs);
      dire("Rédaction en cours…");
      veille = await navigator.wakeLock?.request("screen").catch(() => null); // l'écran reste allumé pendant l'attente
      const r = await faireBilan(pleins.map((x, k) => ({ date: longue(v.parties[x.i].date), titre: m[2 * k], texte: m[2 * k + 1] })), { cle, modele, dire });
      if (!S.isConnected) return;
      const cites = m.filter((_, k) => k % 2).join(" ");
      const perdus = nomsPerdus(r.textes.join(" "), Object.fromEntries(Object.entries(table).filter(([c]) => cites.includes(`[${c}]`))));
      v.synthese = demasquer(r.synthese, table);
      pleins.forEach((x, k) => (v.parties[x.i].texte = demasquer(r.textes[k], table)));
      v.ia = true;
      afficher();
      await garder();
      S.scrollIntoView({ block: "center", behavior: "smooth" });
      annoncer(perdus.length ? `À vérifier, absent du bilan : ${perdus.join(", ")}.` : "Bilan rédigé. Relisez avant d'exporter.");
    } catch (e) {
      console.error(e);
      if (b.isConnected) echec(e, "Le bilan n'a pas été rédigé", () => $("#rediger")?.click());
    } finally {
      veille?.release();
      occupe = false;
      b.classList.remove("travaille");
      dire("Rédiger le bilan");
    }
  };

  $("#exporter").onclick = async () => {
    if (occupe) return annoncer("Attendez la fin de la rédaction.");
    await garder();
    const du = v.parties[0].date, au = v.parties.at(-1).date;
    (await import("./export.js")).ecranExport({
      jour: aujourdhui(),
      quand: `${du === au ? maj(longue(du)) : `Du ${moyenne(du)} au ${moyenne(au)}`}, ${n} événement${n > 1 ? "s" : ""}`,
      titre: v.titre.trim() || "Bilan des événements",
      sections: [
        ...(v.synthese.trim() ? [{ titre: "Synthèse globale", texte: v.synthese, fixe: true }] : []),
        { titre: "Détail des événements", texte: "", fixe: true },
        ...v.parties.map((p) => ({ quand: maj(longue(p.date)), titre: p.titre, texte: p.texte })),
      ],
    }, () => { etat.choix = null; });
  };
}
