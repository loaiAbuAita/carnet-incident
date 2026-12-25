import { iso, aujourdhui, longue } from "./dates.js";
const MOIS = Array.from({ length: 12 }, (_, m) => new Date(2024, m, 1).toLocaleDateString("fr-FR", { month: "long" }));
const fleche = (d) => `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;

/** Calendrier mensuel. du/au : jours choisis (identiques pour un seul jour). marques : Map jour -> gravité la plus forte. */
export function calendrier(hote, { du = null, au = du, periode = false, marques = new Map(), onChoix }) {
  const depart = du ?? aujourdhui();
  let annee = +depart.slice(0, 4), mois = +depart.slice(5, 7) - 1;
  const cetteAnnee = new Date().getFullYear();
  const annees = [...marques.keys()].map((d) => +d.slice(0, 4)).concat(annee);
  const min = Math.min(cetteAnnee - 10, ...annees), max = Math.max(cetteAnnee + 1, ...annees);

  function dessiner() {
    const decalage = (new Date(annee, mois, 1).getDay() + 6) % 7, nb = new Date(annee, mois + 1, 0).getDate();
    const cases = Array.from({ length: nb }, (_, i) => {
      const j = iso(new Date(annee, mois, i + 1)), n = marques.get(j);
      const choisi = du && j >= du && j <= au;
      const c = [j === aujourdhui() && "auj", choisi && "choisi", choisi && j === du && "debut", choisi && j === au && "fin"].filter(Boolean).join(" ");
      return `<button type="button" data-jour="${j}" class="${c}" aria-pressed="${!!choisi}" aria-label="${longue(j)}${n ? ", avec événement" : ""}"${i ? "" : ` style="grid-column:${decalage + 1}"`}>${i + 1}${n ? `<i class="n${n}"></i>` : ""}</button>`;
    }).join("");
    hote.innerHTML = `<div class="cal">
      <div class="cal-tete">
        <button type="button" class="rond" data-pas="-1" aria-label="Mois précédent">${fleche("M15 5l-7 7 7 7")}</button>
        <div class="cal-mois"><select aria-label="Mois" data-m>${MOIS.map((m, i) => `<option value="${i}"${i === mois ? " selected" : ""}>${m}</option>`).join("")}</select>
        <select aria-label="Année" data-a>${Array.from({ length: max - min + 1 }, (_, i) => `<option${min + i === annee ? " selected" : ""}>${min + i}</option>`).join("")}</select></div>
        <button type="button" class="rond" data-pas="1" aria-label="Mois suivant">${fleche("M9 5l7 7-7 7")}</button>
      </div>
      <div class="cal-sem" aria-hidden="true">${["lun.", "mar.", "mer.", "jeu.", "ven.", "sam.", "dim."].map((j) => `<span>${j}</span>`).join("")}</div>
      <div class="cal-jours">${cases}</div></div>`;
  }
  hote.onclick = (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    if (b.dataset.pas) {
      const d = new Date(annee, mois + +b.dataset.pas, 1);
      if (d.getFullYear() < min || d.getFullYear() > max) return;
      annee = d.getFullYear(); mois = d.getMonth();
      dessiner();
      hote.querySelector(`[data-pas="${b.dataset.pas}"]`).focus({ preventScroll: true });
    } else if (b.dataset.jour) {
      const j = b.dataset.jour;
      if (periode && du && du === au && j !== du) [du, au] = [du, j].sort();
      else du = au = j;
      dessiner();
      hote.querySelector(`[data-jour="${j}"]`).focus({ preventScroll: true });
      onChoix(du, au);
    }
  };
  hote.onchange = (e) => {
    if (e.target.matches("[data-m]")) mois = +e.target.value;
    if (e.target.matches("[data-a]")) annee = +e.target.value;
    dessiner();
  };
  dessiner();
  return { effacer() { du = au = null; dessiner(); } };
}
