import { test } from "node:test";
import assert from "node:assert/strict";
import { decouper, delai, mettreAuPropre, faireBilan, ErreurIA } from "../js/ia.js";

const rep = (status, corps) => new Response(JSON.stringify(corps), { status });
const bonne = (o) => rep(200, { choices: [{ finish_reason: "stop", message: { content: JSON.stringify(o) } }] });
const simuler = (suite) => { const vus = []; globalThis.fetch = async (u, o) => { vus.push(JSON.parse(o.body)); return suite[Math.min(vus.length, suite.length) - 1](); }; return vus; };
const R = { description: "Propre.", titre: "Titre" };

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
test("texte long : parties assemblées puis titre commun", async () => {
  const vus = simuler([() => bonne(R), () => bonne(R), () => bonne({ titre: "T" })]);
  assert.deepEqual(await mettreAuPropre("Une phrase. ".repeat(800), { cle: "k" }), { titre: "T", description: "Propre.\n\nPropre." });
  assert.equal(vus.length, 3);
});
test("durées d'attente de Groq", () => {
  assert.equal(delai("Please try again in 450ms."), 450);
  assert.equal(delai("Please try again in 7.5s. Need more"), 7500);
  assert.equal(delai("Please try again in 1m12.5s"), 72500);
  assert.equal(delai("Please try again in 2h3m"), 7380000);
  assert.equal(delai("Request too large"), null);
});
test("limite par minute : attend ; limite du jour : passe à l'autre modèle, puis explique", async () => {
  let vus = simuler([() => rep(429, { error: { message: "Please try again in 200ms" } }), () => bonne(R)]);
  assert.equal((await mettreAuPropre("a", { cle: "k" })).titre, "Titre");
  assert.equal(vus[1].model, "openai/gpt-oss-120b");
  const jour = () => rep(429, { error: { message: "in organization `org_abc` try again in 7m12.5s" } });
  vus = simuler([jour, () => bonne(R)]);
  assert.equal((await mettreAuPropre("a", { cle: "k" })).titre, "Titre");
  assert.equal(vus[1].model, "openai/gpt-oss-20b");
  vus = simuler([jour]);
  await assert.rejects(mettreAuPropre("a", { cle: "k" }), (e) => e instanceof ErreurIA && /limite gratuite/.test(e.message) && !/org_abc/.test(e.detail));
  assert.equal(vus.length, 2);
});
test("demande refusée ou réponse coupée : essaie autrement", async () => {
  let vus = simuler([() => rep(400, { error: { message: "bad schema" } }), () => bonne(R)]);
  assert.deepEqual(await mettreAuPropre("a", { cle: "k" }), R);
  assert.equal(vus[1].response_format.type, "json_object");
  vus = simuler([() => rep(200, { choices: [{ finish_reason: "length", message: { content: '{"desc' } }] }), () => bonne(R)]);
  await mettreAuPropre("a", { cle: "k" });
  assert.ok(vus[0].max_completion_tokens < 3000 && vus[1].max_completion_tokens > vus[0].max_completion_tokens);
  vus = simuler([() => rep(400, { error: { message: "non" } })]);
  await assert.rejects(mettreAuPropre("a", { cle: "k" }), (e) => /400\s+non/.test(e.detail));
  assert.equal(vus.length, 3);
});
test("clé refusée", async () => { simuler([() => rep(401, {})]); await assert.rejects(mettreAuPropre("a", { cle: "k" }), /refusée/); });
const ev = (n, texte) => Array.from({ length: n }, (_, i) => ({ date: `jour ${i + 1}`, titre: `T${i + 1}`, texte }));
const lire = (c) => [...c.messages[1].content.matchAll(/numero="(\d+)"/g)].map((m) => +m[1]);
test("bilan court : une demande, un oubli de l'IA garde le texte d'origine", async () => {
  const vus = simuler([() => bonne({ evenements: [{ numero: 1, description: "Un." }], synthese: "Tout." })]);
  assert.deepEqual(await faireBilan(ev(2, "Origine."), { cle: "k" }), { synthese: "Tout.", textes: ["Un.", "Origine."] });
  assert.equal(vus.length, 1);
});
test("bilan long : groupes, aucun événement perdu, reprise après une panne", async () => {
  const vus = []; let panne = true;
  globalThis.fetch = async (u, o) => {
    const c = JSON.parse(o.body); vus.push(c);
    const n = lire(c);
    if (panne && n.includes(5)) return rep(401, {});
    return bonne(n.length ? { evenements: n.map((x) => ({ numero: x, description: `D${x}` })), synthese: `S${n[0]}` } : { synthese: "Globale" });
  };
  const e = ev(6, "Phrase banale. ".repeat(150));
  await assert.rejects(faireBilan(e, { cle: "k" }), /refusée/);
  const avant = vus.length; panne = false;
  const r = await faireBilan(e, { cle: "k" });
  assert.deepEqual(r, { synthese: "Globale", textes: ["D1", "D2", "D3", "D4", "D5", "D6"] });
  assert.equal(vus.length - avant, 2, "les deux premiers groupes ne sont pas redemandés");
  assert.ok(vus.every((c) => c.max_completion_tokens + (c.messages[0].content.length + c.messages[1].content.length) / 3 < 7700));
});
