// Changer VERSION à chaque mise en ligne : les téléphones récupèrent alors la nouvelle version.
const VERSION = "7";
const CACHE = `carnet-${VERSION}`;
const COQUILLE = ["./", "style.css", "manifest.webmanifest", "js/app.js", "js/commun.js", "js/saisie.js", "js/reglages.js", "js/db.js", "js/dates.js", "js/calendrier.js", "js/meteo.js", "js/noms.js", "js/prenoms.js", "js/dictionnaire.js", "js/ia.js", "js/voix.js", "js/voix-worker.js", "js/micro-worklet.js", "js/pdf.js", "js/word.js", "js/export.js", "js/apercu.js", "js/personnes.js", "js/bilan.js", "js/sauvegarde.js", "vendor/anthropic.min.js", "vendor/jspdf.js", "vendor/docx.js", "vendor/ort/ort-wasm-simd-threaded.mjs", "vendor/ort/ort-wasm-simd-threaded.wasm", "fonts/AtkinsonHyperlegible-Regular.ttf", "fonts/AtkinsonHyperlegible-Bold.ttf", "icons/icone.svg"];
self.addEventListener("install", (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(COQUILLE.map((u) => new Request(u, { cache: "reload" }))))));
self.addEventListener("activate", (e) => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith("carnet-") && k !== CACHE) await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener("message", (e) => { if (e.data === "activer") self.skipWaiting(); });
self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin) return;
  e.respondWith((async () => {
    const r = (await (await caches.open(CACHE)).match(e.request, { ignoreSearch: true })) ?? (await fetch(e.request));
    if (!r.ok) return r;
    // Isole la page : la transcription peut alors utiliser plusieurs cœurs du téléphone.
    const h = new Headers(r.headers);
    h.set("Cross-Origin-Opener-Policy", "same-origin");
    h.set("Cross-Origin-Embedder-Policy", "require-corp");
    h.set("Cross-Origin-Resource-Policy", "same-origin");
    return new Response(r.body, { status: r.status, statusText: r.statusText, headers: h });
  })());
});
