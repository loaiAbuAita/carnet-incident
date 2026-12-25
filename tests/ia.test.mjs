import { test } from "node:test";
import assert from "node:assert/strict";
import { decouper, mettreAuPropre, ErreurIA } from "../js/ia.js";

const rep = (status, corps) => new Response(JSON.stringify(corps), { status });
const bonne = (o) => rep(200, { choices: [{ finish_reason: "stop", message: { content: JSON.stringify(o) } }] });
const simuler = (suite) => { const vus = []; globalThis.fetch = async (u, o) => { vus.push(JSON.parse(o.body)); return suite[Math.min(vus.length, suite.length) - 1](); }; return vus; };
const R = { texte: "Propre.", synthese: "Court.", titre: "Titre" };

test("un long récit est coupé sans rien perdre", () => {
  const t = "Une phrase assez banale, avec des mots ! ".repeat(700) + "x".repeat(7000) + "\nFin";
  const p = decouper(t);
  assert.equal(p.join(""), t);
  assert.ok(p.every((x) => x.length <= 6000));
});
test("texte court : une seule demande", async () => {
  const vus = simuler([() => bonne(R)]);
  assert.deepEqual(await mettreAuPropre("[NOM1] est tombé.", { cle: "k" }), R);
  assert.equal(vus.length, 1);
});
test("texte long : parties assemblées puis synthèse commune", async () => {
  const vus = simuler([() => bonne(R), () => bonne(R), () => bonne({ synthese: "Ensemble.", titre: "T" })]);
  assert.deepEqual(await mettreAuPropre("Une phrase. ".repeat(800), { cle: "k" }), { texte: "Propre.\n\nPropre.", synthese: "Ensemble.", titre: "T" });
  assert.equal(vus.length, 3);
});
test("limite par minute : attend puis réessaie ; limite du jour : explique", async () => {
  simuler([() => rep(429, { error: { message: "Please try again in 0.2s" } }), () => bonne(R)]);
  assert.equal((await mettreAuPropre("a", { cle: "k" })).titre, "Titre");
  simuler([() => rep(429, { error: { message: "Please try again in 7m12.5s" } })]);
  await assert.rejects(mettreAuPropre("a", { cle: "k" }), (e) => e instanceof ErreurIA && /limite gratuite/.test(e.message));
});
test("clé refusée", async () => { simuler([() => rep(401, {})]); await assert.rejects(mettreAuPropre("a", { cle: "k" }), /refusée/); });
