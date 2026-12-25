// Sauvegarde chiffrée par mot de passe (PBKDF2 + AES-GCM).
const enc = new TextEncoder(), dec = new TextDecoder();
const b64 = (u) => { let s = ""; for (const o of u) s += String.fromCharCode(o); return btoa(s); };
const u8 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const TOURS = 600000;
async function cle(mdp, sel, tours) {
  const k = await crypto.subtle.importKey("raw", enc.encode(mdp), "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey({ name: "PBKDF2", hash: "SHA-256", salt: sel, iterations: tours }, k, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
}
export async function chiffrer(donnees, mdp) {
  const sel = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
  const c = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await cle(mdp, sel, TOURS), enc.encode(JSON.stringify(donnees)));
  return JSON.stringify({ format: "carnet-incident", version: 1, tours: TOURS, sel: b64(sel), iv: b64(iv), contenu: b64(new Uint8Array(c)) });
}
export async function dechiffrer(texte, mdp) {
  let f;
  try { f = JSON.parse(texte); } catch { /* traité juste après */ }
  if (f?.format !== "carnet-incident") throw new Error("Ce fichier n'est pas une sauvegarde du carnet.");
  try {
    return JSON.parse(dec.decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: u8(f.iv) }, await cle(mdp, u8(f.sel), f.tours), u8(f.contenu))));
  } catch { throw new Error("Mot de passe incorrect, ou fichier abîmé."); }
}
