// Masquage des noms avant tout envoi à l'IA, puis remise en place au retour.
// La table de correspondance reste en mémoire sur l'appareil : elle n'est jamais envoyée.
import PRENOMS from "./prenoms.js";
import DICTIONNAIRE from "./dictionnaire.js";

export const norme = (s) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replaceAll("œ", "oe").replaceAll("’", "'");
const mots = (s) => new Set(s.trim().split(/\s+/));

// Prénoms qui sont aussi des mots courants : en minuscules, on les laisse.
const VOCABULAIRE = mots(`si aime aimee papa mama ami amie amour mari aura parfait parfaite grace clair claire noel lune reine rose pierre prince
ange france victoire neige miracle fortune promesse jean marine gloire ocean roman nana fleur fleurs princesse loup miles robin mark mai moche junior
barbe mason jules desire desiree marin franc santa divine automne lies merveille avril cristal jazz hope engin joy violette olive conception harmonie
cerise perle prudence merlin celeste venise brune felicite melodie ascension romance vanille vital vitale constance clemence colombe sultan islam
cannelle honore honoree modeste gala plume iris juste line constant constante lazare auguste aurore salem servais incarnation trinite germain germaine
urbain dune saphir emeraude azur lilas tuba capucine jasmin narcisse olympe martial ambre gracieuse alia nada prune louve fauve toussaint pepin toscane
flora nova rubis orion esperance seven even any many channel paloma chance soleil juillet aout melissa hortense garance marguerite anemone pervenche dahlia
bonte loyal loyale sage vaillant don van will al as an la le les un une des ma sa ta mes ses de du en et ou il elle ils elles on je tu me te se ne pas
par sur dan lui leur eux ici oui non bon bonne petit petite grand grande gris noir blanc bleu vert brun roux doux cher chere tout toute dit dis fin fil
blanche laissa saint sainte donna can may lois lourdes colline duc pape candide lin paris venus come lys angelique anonyme laid prunelle beni
main mains sol sel air mer eau feu ciel terre pain vie vent jour nuit an ans car ni or donc mais nil sans sous son ton mon bien`);

// Mots qu'on ne masque jamais d'office, même avec une majuscule.
const NEUTRES = mots(`si aime papa maman mama ami amie amour mari aura parfait parfaite don will lune van al as nana neige mai avril automne lies noel
paques toussaint janvier fevrier mars juin juillet aout septembre octobre novembre decembre lundi mardi mercredi jeudi vendredi samedi dimanche gras
monsieur madame mademoiselle mme mlle mr docteur dr ecole ecoles mairie etat france francais francaise maire directeur directrice internet
maitre maitresse maternelle elementaire college carnaval ascension pentecote epiphanie chandeleur la le les un une des du de en et ou il elle ils elles
on je tu ma sa ta mon ton son mes tes ses ce cet cette ces au aux dan lui leur ici oui non bon tout toute sans sous par pour car mais donc or ni juste
an ans line fin main bien moche barbe roman loup tuba even any many me te se ne pas sur eux dit dis petit petite grand grande`);

const MOTIF = /([\w.+-]+@[\w-]+(?:\.[\w-]+)+)|((?:\+33\s?|0)[1-9](?:[\s.-]?\d{2}){4})|(\p{L}+(?:-\p{L}+)*)/gu;

function estNom(mot, avant, apres, carnet) {
  const n = norme(mot);
  if (n.length < 2) return false;
  const parties = n.split("-");
  const maj = /^\p{Lu}/u.test(mot);
  const connu = carnet.has(n) || parties.every((p) => carnet.has(p));
  if (connu) return maj || !VOCABULAIRE.has(n);
  const inconnu = parties.every((p) => !DICTIONNAIRE.has(p));
  if (!maj && inconnu && /(^|[^\p{L}])(madame|monsieur|mademoiselle|mme|mlle|docteur|dr|ma[iî]tresse)\.?\s+$/iu.test(avant)) return true;
  if (!maj) return parties.every((p) => p.length > 2 && PRENOMS.has(p) && !VOCABULAIRE.has(p) && !NEUTRES.has(p));
  if (parties.every((p) => NEUTRES.has(p))) return false;
  if (parties.some((p) => p.length > 2 && PRENOMS.has(p) && !NEUTRES.has(p))) return true;
  if (mot.length <= 5 && mot === mot.toUpperCase()) return false;      // sigles : ATSEM, RASED, PAI
  if (/^\d/.test(apres)) return false;                                  // CE1, CM2
  const debutPhrase = /(^|[.!?…:;\n«"“•(—–]|(^|\n)\s*-)\s*$/u.test(avant) && !/(^|[^\p{L}])(M|Mme|Mlle|Mr|Dr)\.\s*$/u.test(avant);
  return !debutPhrase || inconnu;                                       // nom de famille, lieu, ou mot absent du dictionnaire
}

/** Découpe le texte en morceaux et indique ceux à masquer. */
export function analyser(texte, { carnet = new Set(), jamais = new Set() } = {}) {
  const morceaux = [];
  let fin = 0;
  for (const m of texte.matchAll(MOTIF)) {
    if (m.index > fin) morceaux.push({ t: texte.slice(fin, m.index) });
    fin = m.index + m[0].length;
    if (m[1] || m[2]) morceaux.push({ t: m[0], mot: true, masque: true, sorte: "NUM" });
    else {
      const masque = !jamais.has(norme(m[0])) && estNom(m[0], texte.slice(Math.max(0, m.index - 16), m.index), texte.slice(fin, fin + 1), carnet);
      morceaux.push({ t: m[0], mot: true, masque, sorte: "NOM" });
    }
  }
  if (fin < texte.length) morceaux.push({ t: texte.slice(fin) });
  return morceaux;
}

/** Remplace les morceaux masqués par des codes. Un même nom garde toujours le même code. */
export function masquer(morceaux) {
  const codes = new Map(), table = {};
  const n = { NOM: 0, NUM: 0 };
  const texte = morceaux.map((m) => {
    if (!m.masque) return m.t;
    const cle = m.sorte + norme(m.t);
    if (!codes.has(cle)) {
      const code = m.sorte + ++n[m.sorte];
      codes.set(cle, code);
      table[code] = m.t;
    }
    return `[${codes.get(cle)}]`;
  }).join("");
  return { texte, table };
}

/** Masque plusieurs textes avec une seule table : un nom garde le même code partout. */
export function masquerTous(blocs) {
  const { texte, table } = masquer(blocs.flatMap((b, i) => (i ? [{ t: "\u0000" }, ...b] : b)));
  return { textes: texte.split("\u0000"), table };
}

/** Remet les vrais noms à la place des codes. */
export function demasquer(texte, table) {
  return texte
    .replace(/\[?\b(NOM|NUM)_?(\d+)\b\]?/g, (tout, s, i) => table[s + i] ?? tout)
    .replace(/(^|[^\p{L}])([Dd]|[Qq]u)e (?=[AEIOUÉÈÊÀÂÎÔaeiouéèêàâîô])/gu, (tout, a, d, i, src) => {
      // « de Emma » -> « d'Emma », seulement devant un nom que nous venons de remettre
      const suite = src.slice(i + tout.length);
      return Object.values(table).some((v) => suite.startsWith(v)) ? `${a}${d}'` : tout;
    });
}

const court = (n) => n.split("-").map((p) => p.slice(0, p.length > 4 ? 3 : p.length > 2 ? 2 : 1)).join("-");
/** Réduit les noms masqués à leurs premières lettres : Lucas -> Luc., Emma -> Em. Deux noms différents restent distincts : Luc.1, Luc.2. */
export function abreger(blocs) {
  const parCourt = new Map();
  for (const m of blocs.flat()) if (m.masque && m.sorte === "NOM") {
    const n = norme(m.t), c = court(n);
    if (!parCourt.has(c)) parCourt.set(c, []);
    if (!parCourt.get(c).includes(n)) parCourt.get(c).push(n);
  }
  return blocs.map((b) => b.map((m, i) => {
    if (!m.masque) return m.t;
    if (m.sorte !== "NOM") return "[masqué]";
    const n = norme(m.t), freres = parCourt.get(court(n));
    if (freres.length > 1) return `${court(m.t)}.${freres.indexOf(n) + 1}`;
    return court(m.t) + (b[i + 1]?.t.startsWith(".") ? "" : ".");
  }).join(""));
}

const CIVILITES = { madame: "Mme", mme: "Mme", mademoiselle: "Mlle", mlle: "Mlle", monsieur: "M.", m: "M.", mr: "M.", docteur: "Dr", dr: "Dr" };
const enNom = (t) => (t.length > 1 && t === t.toUpperCase() ? t.toLowerCase() : t).replace(/(^|-)\p{L}/gu, (x) => x.toUpperCase());
/** Personnes citées : clé -> { nom, prenom (clé du prénom, pour un nom complet), autre (lieu ou nom incertain) }. */
export function personnes(morceaux, carnet = new Set()) {
  const res = new Map(), estNomme = (m) => m?.masque && m.sorte === "NOM";
  const ajouter = (nom, plus = {}) => { const cle = norme(nom); if (!res.has(cle)) res.set(cle, { nom, ...plus }); return cle; };
  for (let i = 0; i < morceaux.length; i++) {
    if (!estNomme(morceaux[i])) continue;
    const avant = (morceaux[i - 2]?.t ?? "") + (morceaux[i - 1]?.t ?? ""), suite = [enNom(morceaux[i].t)];
    while (morceaux[i + 1]?.t === " " && estNomme(morceaux[i + 2])) suite.push(enNom(morceaux[i += 2].t));
    const civilite = avant.match(/(?:^|[^\p{L}])([Mm]adame|[Mm]me|[Mm]ademoiselle|[Mm]lle|[Mm]onsieur|M|Mr|[Dd]octeur|[Dd]r)\.?\s+$/u);
    const prenom = suite.find((x) => norme(x).split("-").every((p) => PRENOMS.has(p))) ?? suite.find((x) => carnet.has(norme(x)));
    if (civilite && suite.length === 1) ajouter(`${CIVILITES[civilite[1].toLowerCase()]} ${suite[0]}`);
    else if (prenom) { const cle = ajouter(prenom); if (suite.length > 1) ajouter(suite.join(" "), { prenom: cle }); }
    else ajouter(suite.join(" "), { autre: true });
  }
  return res;
}

/** Codes présents dans l'envoi mais absents du retour : noms perdus par l'IA. */
export function nomsPerdus(retour, table) {
  const vus = new Set([...retour.matchAll(/\b(NOM|NUM)_?(\d+)\b/g)].map((m) => m[1] + m[2]));
  return Object.entries(table).filter(([c]) => !vus.has(c)).map(([, v]) => v);
}

function distance(a, b) {
  let d = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const l = [i];
    for (let j = 1; j <= b.length; j++) l[j] = Math.min(l[j - 1] + 1, d[j] + 1, d[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    d = l;
  }
  return d[b.length];
}

/** Noms dictés absents du carnet mais très proches d'un nom du carnet (« Yanny » -> « Yanis »). */
export function suggestions(morceaux, nomsCarnet) {
  const connus = new Map(nomsCarnet.map((x) => [norme(x), x]));
  const res = new Map();
  for (const m of morceaux) {
    if (!m.masque || m.sorte !== "NOM") continue;
    const n = norme(m.t);
    if (connus.has(n) || res.has(m.t) || n.length < 3) continue;
    const max = n.length >= 5 ? 2 : 1;
    const proches = [...connus].filter(([k]) => k[0] === n[0] && distance(k, n) <= max).sort((a, b) => distance(a[0], n) - distance(b[0], n));
    if (proches.length) res.set(m.t, proches[0][1]);
  }
  return [...res].map(([dit, connu]) => ({ dit, connu }));
}
