// Export d'un événement : PDF ou Word, avec les noms complets ou abrégés.
import { $, feuille, annoncer, etat, regler, ech } from "./commun.js";
import { choisirNoms } from "./apercu.js";
import { abreger } from "./noms.js";

/** Donne le fichier. Téléphone : feuille de partage (Fichiers, Mail, impression). Ordinateur : téléchargement. */
export async function remettre(fichier) {
  if (matchMedia("(pointer: coarse)").matches && navigator.canShare?.({ files: [fichier] })) {
    try { await navigator.share({ files: [fichier] }); return "partage"; }
    catch (e) {
      if (e.name === "AbortError") return "annule";
      if (e.name === "NotAllowedError") return "retoucher"; // iPhone : préparation trop longue, il faut un nouveau toucher
    }
  }
  const a = document.createElement("a");
  a.href = URL.createObjectURL(fichier);
  a.download = fichier.name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  return "telecharge";
}

export function ecranExport(e) {
  const choix = { format: etat.rg.format ?? "pdf", noms: etat.rg.nomsExport ?? "complets" };
  const option = (groupe, valeur, titre, note) => `<label><input type="radio" name="${groupe}" value="${valeur}"${choix[groupe] === valeur ? " checked" : ""}><span><b>${titre}</b>${note}</span></label>`;
  const { d, fermer } = feuille("Exporter", `
    <p class="etiquette" id="x-f">Format</p><div class="choix deux" role="radiogroup" aria-labelledby="x-f">${option("format", "pdf", "PDF", "À transmettre")}${option("format", "word", "Word", "À modifier")}</div>
    <p class="etiquette" id="x-n">Noms</p><div class="choix deux" role="radiogroup" aria-labelledby="x-n">${option("noms", "complets", "Complets", ech("Lucas Martin"))}${option("noms", "abreges", "Abrégés", "Luc. Mar.")}</div>
    <p class="note erreur" id="n" role="status"></p>
    <div class="actions"><button type="button" class="second" data-ferme>Annuler</button><button type="button" class="premier" id="go">Exporter</button></div>`);
  const go = $("#go", d);
  let pret = null;
  d.addEventListener("change", (ev) => { choix[ev.target.name] = ev.target.value; pret = null; go.textContent = "Exporter"; });
  go.onclick = async () => {
    go.disabled = true;
    $("#n", d).textContent = "";
    try {
      if (!pret) {
        let v = e;
        if (choix.noms === "abreges") {
          const blocs = await choisirNoms([e.titre, e.synthese ?? "", e.texte ?? ""], { titre: "Noms à abréger", aide: "Les mots surlignés seront réduits à leurs premières lettres.", bouton: () => "Continuer" });
          if (!blocs) return;
          const [titre, synthese, texte] = abreger(blocs);
          v = { ...e, titre, synthese, texte };
        }
        go.textContent = "Préparation…";
        pret = choix.format === "word" ? await (await import("./word.js")).wordEvenement(v, etat.rg.etablissement) : await (await import("./pdf.js")).pdfEvenement(v, etat.rg.etablissement);
        await regler("format", choix.format);
        await regler("nomsExport", choix.noms);
      }
      const r = await remettre(pret);
      if (r === "retoucher") { go.textContent = "Partager le fichier"; return; }
      go.textContent = "Exporter";
      if (r === "annule") return;
      fermer();
      if (r === "telecharge") annoncer(`${choix.format === "word" ? "Document Word" : "PDF"} téléchargé`);
    } catch (x) { console.error(x); pret = null; go.textContent = "Exporter"; $("#n", d).textContent = "Le fichier n'a pas pu être créé. Réessayez."; }
    finally { go.disabled = false; }
  };
}
