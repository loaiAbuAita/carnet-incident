// Écran de saisie : date, titre, gravité, récit dicté, description rédigée par l'IA.
// Dans les données, « texte » est la retranscription audio et « synthese » la description.
import * as db from "./db.js";
import { NIVEAUX, svgMeteo } from "./meteo.js";
import { calendrier } from "./calendrier.js";
import { aujourdhui, longue, maj } from "./dates.js";
import { ErreurIA, MODELE_DEFAUT, serviceDe } from "./ia.js";
import * as voix from "./voix.js";
import { $, vue, ech, I, annoncer, feuille, nbMots, etat, regler, aller, enregistrer, marques } from "./commun.js";
import { remplacer, router } from "./app.js";

const MAX_MOTS_TITRE = 250;
export const grandir = (t) => {
  if (CSS.supports("field-sizing", "content")) return;
  t.style.height = "auto";
  t.style.height = `${t.scrollHeight + 3}px`;
};

export async function ecranSaisie(id) {
  const { rg } = etat;
  const existant = id && etat.evenements.find((x) => x.id === id);
  if (id && !existant) return remplacer("/");
  const cleB = `brouillon:${id ?? "nouveau"}`;
  const { _i, ...depart } = existant ?? { date: aujourdhui(), titre: "", gravite: 0, texte: "", synthese: "", original: "" };
  const brouillon = await db.reglage(cleB);
  const v = { ...(brouillon ?? depart) };
  let calOuvert = !existant && !brouillon, enCours = null, occupe = false;

  vue.className = "saisie";
  vue.innerHTML = `
    <header class="barre"><button type="button" class="rond" id="retour" aria-label="Quitter la saisie">${I.croix}</button><span>${existant ? "Modifier l'événement" : "Nouvel événement"}</span><button type="button" class="premier petit" id="ok">Enregistrer</button></header>
    <form class="formulaire" novalidate>
      <section><button type="button" class="date" id="date">${I.cal}<span></span></button><div id="cal"></div></section>
      <section><label for="titre">Titre</label>
        <div class="dictable"><textarea id="titre" rows="1" placeholder="Chute dans la cour" autocapitalize="sentences"></textarea><button type="button" class="mic" data-champ="titre" aria-label="Dicter le titre">${I.micro}</button></div>
        <p class="note" id="n-titre" hidden></p></section>
      <section><span class="etiquette" id="l-grav">Gravité</span>
        <div class="meteo" role="radiogroup" aria-labelledby="l-grav">${NIVEAUX.slice(1).map((n, i) => `<label><input type="radio" name="gravite" value="${i + 1}" aria-label="${i + 1} sur 5, ${n.nom}">${svgMeteo(i + 1, 36)}<b>${i + 1}</b></label>`).join("")}</div>
        <p class="note" id="n-grav">Du soleil (pour information) à l'orage (grave)</p></section>
      <section><label for="texte">Que s'est-il passé ?</label>
        <div class="dictable"><textarea id="texte" rows="5" placeholder="Racontez avec vos mots : qui, où, quand, ce qui a été fait."></textarea><button type="button" class="mic grand" data-champ="texte" aria-label="Dicter l'événement">${I.micro}<span>Dicter</span></button></div>
        <button type="button" class="relire" id="relire">${I.relire}<span>Rédiger la description</span></button></section>
      <section><label for="synthese">Description</label><textarea id="synthese" rows="3" placeholder="Rédigée à partir de votre récit, ou à écrire vous-même."></textarea>
        <button type="button" class="lien" id="annuler-ia" hidden>Revenir au texte précédent</button></section>
    </form>
    <div class="dictee" id="dictee" hidden><div class="onde" aria-hidden="true">${"<i></i>".repeat(18)}</div><span id="chrono" role="timer">0:00</span><button type="button" class="stop" id="stop"><i></i>Terminer</button></div>`;

  const T = $("#titre"), X = $("#texte"), S = $("#synthese"), formulaire = $("form");
  /** Chaque frappe est gardée : un appel ou une page fermée ne fait rien perdre. */
  const garder = () => { v.titre = T.value; v.texte = X.value; v.synthese = S.value; return db.regler(cleB, { ...v }); };

  // --- date
  const monterCal = () => calendrier($("#cal"), { du: v.date, marques: marques(), onChoix: (j) => { v.date = j; garder(); setTimeout(() => { calOuvert = false; dessinerDate(); }, 180); } });
  function dessinerDate() {
    if (!$("#date")) return;
    $("#date span").textContent = v.date === aujourdhui() ? `Aujourd'hui, ${longue(v.date).replace(/ \d+$/, "")}` : maj(longue(v.date));
    $("#date").setAttribute("aria-expanded", calOuvert);
    $("#cal").hidden = !calOuvert;
  }
  $("#date").onclick = () => { calOuvert = !calOuvert; if (calOuvert) monterCal(); dessinerDate(); };

  // --- champs
  function limiterTitre() {
    const n = nbMots(T.value), note = $("#n-titre");
    if (n > MAX_MOTS_TITRE) T.value = T.value.trim().split(/\s+/).slice(0, MAX_MOTS_TITRE).join(" ");
    note.hidden = n < MAX_MOTS_TITRE - 50;
    note.className = "note";
    note.textContent = n >= MAX_MOTS_TITRE ? `Le titre est limité à ${MAX_MOTS_TITRE} mots.` : `${n} mots sur ${MAX_MOTS_TITRE}`;
  }
  const direGravite = () => { $("#n-grav").className = "note"; $("#n-grav").textContent = NIVEAUX[v.gravite].nom; };
  formulaire.oninput = (e) => {
    if (e.target === T) { if (T.value.includes("\n")) T.value = T.value.replace(/\n+/g, " "); limiterTitre(); }
    if (e.target.name === "gravite") { v.gravite = +e.target.value; direGravite(); }
    if (e.target.tagName === "TEXTAREA") grandir(e.target);
    if (e.target.tagName !== "SELECT") garder();
  };
  formulaire.onsubmit = (e) => e.preventDefault();

  T.value = v.titre; X.value = v.texte; S.value = v.synthese;
  [T, X, S].forEach(grandir);
  if (v.gravite) { $(`[name=gravite][value="${v.gravite}"]`).checked = true; direGravite(); }
  $("#annuler-ia").hidden = !v.avantIA;
  monterCal();
  dessinerDate();
  if (brouillon) annoncer("Votre saisie en cours a été reprise", { nom: "Repartir de zéro", faire: async () => { etat.quitter?.(); await db.regler(cleB); router(); } });

  // --- dictée
  function ajouter(champ, t) {
    if (champ === T) t = t.replace(/[.\s]+$/, "");
    const avant = champ.value.trimEnd();
    champ.value = avant ? `${avant} ${t}` : maj(t);
    if (champ === T) limiterTitre();
    grandir(champ);
    champ.scrollTop = champ.scrollHeight;
    garder();
  }
  async function dicterDans(bouton) {
    if (enCours) return arreterDictee();
    if ((!rg[`voix:${rg.moteur ?? "precis"}`] || localStorage.voixEssai) && !(await preparerVoix())) return;
    const champ = bouton.dataset.champ === "titre" ? T : X;
    const barres = [...$("#dictee").querySelectorAll(".onde i")], niveaux = barres.map(() => 0);
    let ratés = 0;
    try {
      temoin();
      const session = await voix.dicter({
        moteur: rg.moteur ?? "precis",
        onTexte: (t) => { localStorage.removeItem("voixEssai"); ajouter(champ, t); },
        onNiveau: (n) => { niveaux.shift(); niveaux.push(n); barres.forEach((b, i) => (b.style.transform = `scaleY(${0.08 + niveaux[i] * 0.92})`)); },
        onErreur: (e) => { console.error(e); if (!ratés++) annoncer("Un passage n'a pas pu être transcrit. Redites-le, ou utilisez le micro du clavier."); },
        onCoupure: () => { annoncer("Le micro a été coupé par l'appareil."); arreterDictee(); },
      });
      const debut = Date.now();
      const tic = setInterval(() => { const s = Math.floor((Date.now() - debut) / 1000); $("#chrono").textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; }, 250);
      enCours = { session, tic, bouton };
      $("#chrono").textContent = "0:00";
      $("#dictee").hidden = false;
      bouton.classList.add("ecoute");
      if (bouton.lastElementChild.tagName === "SPAN") bouton.lastElementChild.textContent = "En écoute";
      document.activeElement?.blur();
    } catch (e) {
      console.error(e);
      annoncer(e.name === "NotAllowedError" ? "Le micro est bloqué. Autorisez-le pour ce site dans les réglages du navigateur." : "Le micro n'a pas pu démarrer.");
    }
  }
  /** Coupe le micro et attend que tout soit transcrit. */
  function arreterDictee() {
    if (!enCours) return Promise.resolve();
    if (enCours.fin) return enCours.fin;
    const { session, tic, bouton } = enCours;
    clearInterval(tic);
    session.arreter();
    $("#dictee").hidden = true;
    bouton.classList.replace("ecoute", "transcrit");
    if (bouton.lastElementChild.tagName === "SPAN") bouton.lastElementChild.textContent = "Dicter";
    return (enCours.fin = session.fini().then(() => { localStorage.removeItem("voixEssai"); bouton.classList.remove("transcrit"); enCours = null; }));
  }
  vue.querySelectorAll(".mic").forEach((b) => (b.onclick = () => dicterDans(b)));
  $("#stop").onclick = arreterDictee;
  etat.quitter = () => { if (enCours && !enCours.fin) { clearInterval(enCours.tic); enCours.session.arreter(); } };

  // --- description rédigée par l'IA (le récit dicté n'est jamais modifié)
  $("#relire").onclick = async () => {
    if (occupe) return;
    occupe = true;
    const b = $("#relire"), dire = (t) => { b.lastElementChild.textContent = t; };
    b.classList.add("travaille");
    try {
      if (enCours) { dire("Fin de la transcription…"); await arreterDictee(); }
      if (!X.value.trim()) { annoncer("Dictez ou écrivez d'abord ce qui s'est passé."); X.focus(); return; }
      const modele = rg.modele ?? MODELE_DEFAUT, cle = rg[`cle:${serviceDe(modele)}`];
      if (!cle) return expliquerIA();
      dire("Recherche des noms…");
      const envoi = await preparerEnvoi(X.value);
      if (!envoi) return;
      dire("Rédaction en cours…");
      const [{ mettreAuPropre }, { demasquer, nomsPerdus }] = await Promise.all([import("./ia.js"), import("./noms.js")]);
      X.readOnly = S.readOnly = true;
      const r = await mettreAuPropre(envoi.texte, { cle, modele, dire });
      if (!X.isConnected) return;
      const perdus = nomsPerdus(r.description, envoi.table);
      v.avantIA = { synthese: S.value };
      S.value = demasquer(r.description, envoi.table);
      if (!T.value.trim()) { T.value = demasquer(r.titre, envoi.table); limiterTitre(); }
      [T, X, S].forEach(grandir);
      $("#annuler-ia").hidden = false;
      S.scrollIntoView({ block: "center", behavior: "smooth" });
      await garder();
      annoncer(perdus.length ? `À vérifier, absent de la description : ${perdus.join(", ")}.` : "Description rédigée. Relisez avant d'enregistrer.");
    } catch (e) {
      console.error(e);
      if (b.isConnected) echec(e, "La description n'a pas été rédigée", () => $("#relire")?.click());
    } finally {
      occupe = false;
      X.readOnly = S.readOnly = false;
      b.classList.remove("travaille");
      dire("Rédiger la description");
    }
  };
  $("#annuler-ia").onclick = () => {
    X.value = v.avantIA.texte ?? X.value; S.value = v.avantIA.synthese;
    delete v.avantIA;
    [X, S].forEach(grandir);
    $("#annuler-ia").hidden = true;
    garder();
  };

  // --- quitter, enregistrer
  $("#retour").onclick = async () => {
    const change = T.value !== depart.titre || X.value !== depart.texte || S.value !== depart.synthese || v.gravite !== depart.gravite || v.date !== depart.date;
    if (change || enCours) {
      const { d, fermer, ferme } = feuille("Quitter la saisie ?", `<p>Votre texte peut rester en attente : vous le retrouverez en revenant ici.</p><div class="actions"><button type="button" class="danger" id="jeter">Tout effacer</button><button type="button" class="premier" id="attente">Garder en attente</button></div>`);
      $("#jeter", d).onclick = () => fermer("jeter");
      $("#attente", d).onclick = () => fermer("garder");
      const c = await ferme;
      if (!c) return;
      if (c === "garder") { await arreterDictee(); await garder(); }
      else { etat.quitter(); enCours = null; X.remove(); await db.regler(cleB); }
    } else await db.regler(cleB);
    aller(id ? `/e/${id}` : "/");
  };
  $("#ok").onclick = async () => {
    const b = $("#ok");
    if (occupe) return annoncer("Attendez la fin de la rédaction.");
    if (enCours) { b.disabled = true; b.textContent = "Transcription…"; await arreterDictee(); b.disabled = false; b.textContent = "Enregistrer"; }
    if (!T.value.trim()) {
      const n = $("#n-titre");
      n.hidden = false; n.className = "note erreur"; n.textContent = "Donnez un titre : c'est lui qui permettra de retrouver l'événement.";
      return T.focus();
    }
    if (!v.gravite) {
      const n = $("#n-grav");
      n.className = "note erreur"; n.textContent = "Choisissez la gravité de l'événement.";
      return n.scrollIntoView({ block: "center", behavior: "smooth" });
    }
    const { avantIA, ...reste } = v;
    const e = { ...reste, id: id ?? crypto.randomUUID(), titre: T.value.trim(), texte: X.value.trim(), synthese: S.value.trim(), creeLe: existant?.creeLe ?? Date.now(), modifieLe: Date.now() };
    b.disabled = true;
    try { await enregistrer(e); }
    catch (x) { console.error(x); b.disabled = false; return annoncer("L'enregistrement a échoué. Vérifiez l'espace libre de l'appareil."); }
    await db.regler(cleB);
    navigator.storage?.persist?.();
    await remplacer(`/e/${e.id}`);
    annoncer("Événement enregistré");
  };
}

/** Dit pourquoi l'IA n'a pas répondu. Le détail sert à demander de l'aide. */
export function echec(e, titre, reessayer) {
  const connu = e instanceof ErreurIA, detail = connu ? e.detail : `${e.name} : ${e.message}`;
  const { d, fermer } = feuille(titre, `<p>${ech(connu ? e.message : "Un problème est survenu dans l'application.")} Votre texte est gardé.</p>${detail ? `<p class="note">Détail technique : ${ech(detail)}</p>` : ""}<div class="actions"><button type="button" class="second" data-ferme>Fermer</button><button type="button" class="premier" id="encore">${e.definitif ? "Ouvrir les réglages" : "Réessayer"}</button></div>`);
  $("#encore", d).onclick = () => { fermer(); if (e.definitif) aller("/reglages"); else reessayer(); };
}

export function expliquerIA() {
  const { d, fermer } = feuille("Activer la rédaction", `<p>Pour reformuler clairement votre récit, l'application interroge une IA en ligne. C'est gratuit avec Groq : il faut créer une clé personnelle, une seule fois.</p><p>Avant l'envoi, chaque nom est remplacé par un code. La correspondance reste sur cet appareil.</p><div class="actions"><button type="button" class="second" data-ferme>Plus tard</button><button type="button" class="premier" id="r">Ouvrir les réglages</button></div>`);
  $("#r", d).onclick = () => { fermer(); aller("/reglages"); };
}

/** Masque les noms et montre le résultat. Renvoie { texte, table }, ou null si on renonce. */
async function preparerEnvoi(source) {
  const [{ choisirNoms, reperer }, { masquer }] = await Promise.all([import("./apercu.js"), import("./noms.js")]);
  if (etat.rg.apercu === false) return masquer(reperer(source));
  const blocs = await choisirNoms([source], { titre: "Avant l'envoi à l'IA", aide: "Les mots surlignés seront remplacés par des codes. Touchez un mot pour le cacher ou le montrer.", retenir: true, bouton: (n) => (n ? "Cacher et envoyer" : "Envoyer") });
  return blocs && masquer(blocs[0]);
}

/** Témoin d'une fermeture brutale (mémoire pleine sur iPhone) : il n'est effacé que si tout se passe bien. */
const temoin = () => { localStorage.voixEssai = "1"; };
addEventListener("pagehide", () => localStorage.removeItem("voixEssai"));

/** Premier usage du micro : télécharge la reconnaissance vocale. */
async function preparerVoix() {
  const plante = localStorage.voixEssai, actuel = plante ? "leger" : etat.rg.moteur ?? "precis";
  localStorage.removeItem("voixEssai");
  const { d, fermer, ferme } = feuille("Préparer la dictée", `<p>La reconnaissance vocale fonctionne dans l'appareil : votre voix n'est envoyée nulle part. Il faut la télécharger une fois, de préférence en Wi-Fi.</p>
    <div class="choix">${Object.entries(voix.MOTEURS).map(([k, x]) => `<label><input type="radio" name="moteur" value="${k}"${k === actuel ? " checked" : ""}><span><b>${x.nom}</b>${k === "precis" ? "Comprend mieux" : "Plus rapide, plus d'erreurs"}, ${x.taille}</span></label>`).join("")}</div>
    <div class="jauge" hidden><i></i></div><p class="note" id="etat" role="status">${plante ? "La dernière fois, l'application s'est fermée pendant la dictée. La version légère demande moins de mémoire." : ""}</p>
    <p class="note">Sans téléchargement, vous pouvez aussi utiliser le micro du clavier. La voix est alors traitée par le système du téléphone.</p>
    <div class="actions"><button type="button" class="second" data-ferme>Plus tard</button><button type="button" class="premier" id="go">Télécharger</button></div>`);
  const go = $("#go", d), note = $("#etat", d), choix = [...d.querySelectorAll("input")];
  let pret = false;
  go.onclick = async () => {
    if (pret) return fermer(true);
    const m = choix.find((c) => c.checked).value;
    go.disabled = true;
    choix.forEach((c) => (c.disabled = true));
    $(".jauge", d).hidden = false;
    note.className = "note"; note.textContent = "Téléchargement…";
    try {
      temoin();
      await voix.preparer(m, (p) => { $(".jauge i", d).style.width = `${p * 100}%`; note.textContent = p < 1 ? `Téléchargement, ${Math.floor(p * 100)} %` : "Mise en route…"; });
      await regler("moteur", m);
      await regler(`voix:${m}`, true);
      pret = true;
      note.textContent = "C'est prêt."; go.textContent = "Commencer à dicter";
    } catch (e) {
      console.error(e);
      note.className = "note erreur"; note.textContent = "La préparation a échoué. Vérifiez la connexion, ou essayez la version légère.";
      choix.forEach((c) => (c.disabled = false));
    }
    localStorage.removeItem("voixEssai");
    go.disabled = false;
  };
  return ferme;
}
