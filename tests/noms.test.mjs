import { test } from "node:test";
import assert from "node:assert/strict";
import { analyser, masquer, demasquer, nomsPerdus, suggestions, norme, abreger, personnes } from "../js/noms.js";
const caches = (t, o) => analyser(t, o).filter((m) => m.masque).map((m) => m.t);
const carnet = (...n) => ({ carnet: new Set(n.map(norme)) });

test("masque prénoms, noms de famille et lieux", () => {
  assert.deepEqual(caches("Pendant la récréation, Lucas est tombé. Emma et Yanis ont prévenu Mme Martin."), ["Lucas", "Emma", "Yanis", "Martin"]);
  assert.deepEqual(caches("J'ai vu la maman d'Inès Benali rue Pasteur."), ["Inès", "Benali", "Pasteur"]);
  assert.deepEqual(caches("Jean-Pierre et M. Le Goff étaient là."), ["Jean-Pierre", "Goff"]);
});
test("masque un prénom écrit en minuscules", () => assert.deepEqual(caches("hier lucas a poussé emma"), ["lucas", "emma"]));
test("masque un prénom en début de phrase, même si c'est aussi un mot", () => assert.deepEqual(caches("Rose pleurait. Pierre aussi."), ["Rose", "Pierre"]));
test("masque téléphones et courriels", () => assert.deepEqual(caches("Rappeler le 06 12 34 56 78 ou parent@exemple.fr"), ["06 12 34 56 78", "parent@exemple.fr"]));
test("laisse le vocabulaire courant et les sigles", () => {
  assert.deepEqual(caches("Aujourd'hui, la classe de CE1 et l'ATSEM sont allées à la mairie. Le SAMU est venu. Mardi, fête de Noël à l'École. Après la neige, une rose dans la cour."), []);
});
test("masque un nom de famille rare, même en tête de phrase ou en minuscules après madame", () => {
  assert.deepEqual(caches("Benali est arrivé en retard. Wojcik aussi."), ["Benali", "Wojcik"]);
  assert.deepEqual(caches("madame benali est venue, la maîtresse était là"), ["benali"]);
});
test("un nom rare en minuscules est reconnu grâce au carnet", () => assert.deepEqual(caches("hier wojcik pleurait", carnet("Wojcik")), ["wojcik"]));
test("un mot écarté par l'utilisateur n'est plus masqué", () => assert.deepEqual(caches("La salle Tournesol est fermée", { jamais: new Set(["tournesol"]) }), []));
test("aller-retour exact, un même nom garde le même code", () => {
  const t = "Lucas a poussé Emma. LUCAS s'est excusé auprès d'Emma (tél. 06 12 34 56 78).";
  const { texte, table } = masquer(analyser(t));
  assert.equal(texte, "[NOM1] a poussé [NOM2]. [NOM1] s'est excusé auprès d'[NOM2] (tél. [NUM1]).");
  assert.equal(demasquer(texte, table), t.replace("LUCAS", "Lucas"));
});
test("retour de l'IA : élision, crochets oubliés, plus de dix noms", () => {
  assert.equal(demasquer("La mère de [NOM2] et NOM1, de école.", { NOM1: "Lucas", NOM2: "Emma" }), "La mère d'Emma et Lucas, de école.");
  assert.equal(demasquer("[NOM12] et [NOM1]", { NOM1: "A", NOM12: "B" }), "B et A");
  assert.deepEqual(nomsPerdus("[NOM1] est là", { NOM1: "Lucas", NOM2: "Emma" }), ["Emma"]);
});
test("propose un nom proche du carnet sans jamais remplacer seul", () => {
  const m = analyser("Emma et Yanny jouaient avec Léa.");
  assert.deepEqual(suggestions(m, ["Yanis", "Emma", "Léa"]), [{ dit: "Yanny", connu: "Yanis" }]);
});
test("abrège les noms à l'export, sans confondre deux enfants", () => {
  const b = ["Lucas et Emma", "Léo a vu Lucas. Tél. 06 12 34 56 78, Mme Martin."].map((x) => analyser(x));
  assert.deepEqual(abreger(b), ["Luc. et Em.", "Lé. a vu Luc. Tél. [masqué], Mme Mar."]);
  assert.deepEqual(abreger([analyser("Lucas et Lucie, puis Lucas.")]), ["Luc.1 et Luc.2, puis Luc.1."]);
});
test("repère les personnes, regroupe les prénoms et met les lieux à part", () => {
  const p = (t, c) => [...personnes(analyser(t, c), c?.carnet).values()].map((x) => (x.autre ? `(${x.nom})` : x.nom));
  assert.deepEqual(p("Hier Lucas Martin a poussé emma. Mme Martin et monsieur Durand sont venus. Lucas pleurait."), ["Lucas", "Lucas Martin", "Emma", "Mme Martin", "M. Durand"]);
  assert.deepEqual(p("Sortie à Trifouillis avec LUCAS et Jean-Pierre."), ["(Trifouillis)", "Lucas", "Jean-Pierre"]);
  assert.deepEqual(p("Hier wojcik pleurait", carnet("Wojcik")), ["Wojcik"]);
});
