// Réglages, sauvegarde et restauration.
import * as db from "./db.js";
import { NIVEAUX } from "./meteo.js";
import { aujourdhui, moyenne, iso } from "./dates.js";
import { MODELES, MODELE_DEFAUT, SERVICES, serviceDe } from "./ia.js";
import { MOTEURS } from "./voix.js";
import { $, vue, ech, I, annoncer, feuille, etat, regler, aller, charger, installee } from "./commun.js";

export function ecranReglages() {
  const { rg } = etat;
  const modele = rg.modele ?? MODELE_DEFAUT, service = serviceDe(modele), S = SERVICES[service];
  const options = (liste, choisi, dire) => Object.entries(liste).map(([k, x]) => `<option value="${k}"${k === choisi ? " selected" : ""}>${dire(x)}</option>`).join("");
  vue.className = "reglages";
  vue.innerHTML = `
    <header class="barre"><button type="button" class="rond" id="retour" aria-label="Retour au carnet">${I.retour}</button><span>Réglages</span></header>
    <div class="formulaire">
      ${installee() ? "" : `<section class="encart"><b>Installer sur l'écran d'accueil</b><p>Ouvrez le menu de partage (iPhone) ou le menu ⋮ (Android), puis « Sur l'écran d'accueil ». Faites-le avant de commencer : sur iPhone, ce qui est saisi dans Safari ne suit pas dans l'application.</p></section>`}
      <section><label for="etab">Nom de l'école</label><input id="etab" type="text" value="${ech(rg.etablissement)}" autocomplete="off"><p class="note">Affiché en haut des exports.</p></section>
      <section><h2>Noms à protéger</h2>
        <label for="noms">Élèves, parents, équipe</label><textarea id="noms" placeholder="Un nom par ligne" autocapitalize="words" spellcheck="false">${ech((rg.noms ?? []).join("\n"))}</textarea>
        <p class="note">Les prénoms courants sont déjà reconnus. Cette liste ajoute les prénoms rares et les noms de famille, et aide à corriger ceux que la dictée écorche. Elle reste sur cet appareil.</p>
        ${rg.jamais?.length ? `<p class="note">Mots jamais cachés : ${ech(rg.jamais.join(", "))}. <button type="button" class="lien" id="oublier">Oublier</button></p>` : ""}</section>
      <section><h2>Mise au propre par l'IA</h2>
        <label for="modele">Service</label><select id="modele">${options(MODELES, modele, (m) => `${m.nom}, ${m.note}`)}</select>
        <label for="cle" class="suite">Clé ${S.nom}</label><input id="cle" type="password" value="${ech(rg[`cle:${service}`])}" placeholder="${S.debut}…" autocomplete="off" spellcheck="false">
        <p class="note" id="n-cle">${S.aide} La clé reste sur cet appareil.</p>
        <label class="bascule"><input type="checkbox" id="apercu"${rg.apercu === false ? "" : " checked"}><span>Me montrer les noms cachés avant chaque envoi</span></label></section>
      <section><h2>Dictée</h2><label for="moteur">Reconnaissance vocale</label><select id="moteur">${options(MOTEURS, rg.moteur ?? "precis", (x) => `${x.nom}, ${x.taille}`)}</select></section>
      <section><h2>Sauvegarde</h2><p class="note haut">${rg.sauvegarde ? `Dernière sauvegarde le ${moyenne(iso(new Date(rg.sauvegarde)))}.` : "Aucune sauvegarde pour l'instant."} Le fichier est protégé par un mot de passe et sert aussi à changer de téléphone.</p>
        <div class="actions gauche"><button type="button" class="second" id="sauver">Sauvegarder</button><button type="button" class="second" id="restaurer">Restaurer</button><input type="file" id="fichier" hidden></div></section>
    </div>`;
  $("#retour").onclick = () => aller("/");
  $("#etab").onchange = (e) => regler("etablissement", e.target.value.trim());
  $("#noms").onchange = (e) => regler("noms", [...new Set(e.target.value.split(/[\n,;]+/).map((x) => x.trim()).filter(Boolean))]);
  $("#modele").onchange = async (e) => { const y = scrollY; await regler("modele", e.target.value); ecranReglages(); scrollTo(0, y); $("#modele").focus({ preventScroll: true }); };
  $("#moteur").onchange = (e) => regler("moteur", e.target.value);
  $("#apercu").onchange = (e) => regler("apercu", e.target.checked);
  if ($("#oublier")) $("#oublier").onclick = async () => { await regler("jamais", []); ecranReglages(); };
  $("#cle").onchange = async (e) => {
    const cle = e.target.value.trim(), n = $("#n-cle");
    await regler(`cle:${service}`, cle || undefined);
    if (!cle) return;
    n.className = "note"; n.textContent = "Vérification…";
    try {
      await (await import("./ia.js")).verifierCle(cle, modele);
      n.textContent = "La clé fonctionne."; n.className = "note bien";
    } catch (x) { n.textContent = x.message; n.className = "note erreur"; }
  };
  $("#sauver").onclick = async () => { if ((await sauvegarder()) && $("#sauver")) ecranReglages(); };
  $("#restaurer").onclick = () => $("#fichier").click();
  $("#fichier").onchange = (e) => { if (e.target.files[0]) restaurer(e.target.files[0]); e.target.value = ""; };
}

export function sauvegarder() {
  const { rg } = etat;
  const { d, fermer, ferme } = feuille("Sauvegarder le carnet", `<p>Choisissez un mot de passe. Sans lui, le fichier est illisible, même pour vous : notez-le en lieu sûr.</p><label for="m1">Mot de passe</label><input id="m1" type="password" autocomplete="new-password"><label for="m2">Encore une fois</label><input id="m2" type="password" autocomplete="new-password"><p class="note erreur" id="n" role="status"></p><div class="actions"><button type="button" class="second" data-ferme>Annuler</button><button type="button" class="premier" id="go">Créer le fichier</button></div>`);
  const n = $("#n", d), go = $("#go", d);
  let fichier = null;
  d.addEventListener("input", () => { fichier = null; go.textContent = "Créer le fichier"; });
  go.onclick = async () => {
    const mdp = $("#m1", d).value;
    n.textContent = mdp.length < 8 ? "Il faut au moins 8 caractères." : mdp !== $("#m2", d).value ? "Les deux mots de passe sont différents." : "";
    if (n.textContent) return;
    go.disabled = true;
    try {
      const [{ chiffrer }, { remettre }] = await Promise.all([import("./sauvegarde.js"), import("./export.js")]);
      if (!fichier) {
        const contenu = { evenements: await db.tous(), noms: rg.noms ?? [], jamais: rg.jamais ?? [], etablissement: rg.etablissement ?? "" };
        fichier = new File([await chiffrer(contenu, mdp)], `carnet-incident ${aujourdhui()}.json`, { type: "application/json" });
      }
      const r = await remettre(fichier);
      if (r === "retoucher") go.textContent = "Partager le fichier";
      else if (r !== "annule") {
        await regler("sauvegarde", Date.now());
        fermer(true);
        annoncer("Sauvegarde créée");
      }
    } catch (x) { console.error(x); n.textContent = "La sauvegarde a échoué. Réessayez."; }
    go.disabled = false;
  };
  return ferme;
}

function restaurer(fichier) {
  const { rg } = etat;
  const { d, fermer } = feuille("Restaurer une sauvegarde", `<p>Les événements du fichier s'ajoutent à ceux de l'appareil. Si un événement existe des deux côtés, la version la plus récente est gardée.</p><label for="m">Mot de passe</label><input id="m" type="password" autocomplete="off"><p class="note erreur" id="n" role="status"></p><div class="actions"><button type="button" class="second" data-ferme>Annuler</button><button type="button" class="premier" id="go">Restaurer</button></div>`);
  $("#go", d).onclick = async () => {
    try {
      const c = await (await import("./sauvegarde.js")).dechiffrer(await fichier.text(), $("#m", d).value);
      const ici = new Map(etat.evenements.map((e) => [e.id, e]));
      const neufs = c.evenements.filter((e) => /^\d{4}-\d\d-\d\d$/.test(e.date) && NIVEAUX[e.gravite] && /^[\w-]+$/.test(e.id) && !(ici.get(e.id)?.modifieLe >= e.modifieLe));
      await db.ecrireTous(neufs);
      await regler("noms", [...new Set([...(rg.noms ?? []), ...c.noms])]);
      await regler("jamais", [...new Set([...(rg.jamais ?? []), ...c.jamais])]);
      if (!rg.etablissement) await regler("etablissement", c.etablissement);
      await charger();
      fermer();
      ecranReglages();
      annoncer(neufs.length ? `${neufs.length} événement${neufs.length > 1 ? "s restaurés" : " restauré"}` : "Tout était déjà à jour");
    } catch (x) { $("#n", d).textContent = x.message; }
  };
}
