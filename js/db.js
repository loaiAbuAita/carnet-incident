// Stockage local (IndexedDB). Rien n'est envoyé ailleurs.
let base;
const ouvrir = () => (base ??= new Promise((ok, ko) => {
  const r = indexedDB.open("carnet-incident", 1);
  r.onupgradeneeded = () => {
    r.result.createObjectStore("evenements", { keyPath: "id" });
    r.result.createObjectStore("reglages");
  };
  r.onsuccess = () => ok(r.result);
  r.onerror = () => ko(r.error);
}));
async function op(magasin, mode, f) {
  const t = (await ouvrir()).transaction(magasin, mode);
  const r = f(t.objectStore(magasin));
  return new Promise((ok, ko) => {
    t.oncomplete = () => ok(r?.result);
    t.onerror = t.onabort = () => ko(t.error);
  });
}
export const tous = () => op("evenements", "readonly", (m) => m.getAll());
export const lire = (id) => op("evenements", "readonly", (m) => m.get(id));
export const ecrire = (e) => op("evenements", "readwrite", (m) => m.put(e));
export const ecrireTous = (l) => op("evenements", "readwrite", (m) => { l.forEach((e) => m.put(e)); });
export const effacer = (id) => op("evenements", "readwrite", (m) => m.delete(id));
export const reglage = (k) => op("reglages", "readonly", (m) => m.get(k));
export const regler = (k, v) => op("reglages", "readwrite", (m) => (v === undefined ? m.delete(k) : m.put(v, k)));
