// La gravité se lit comme la météo : du soleil à l'orage.
const NUAGE = (c, dy = 0) => `<path transform="translate(0 ${dy})" fill="${c}" d="M7.2 18.2h9.9a3.9 3.9 0 0 0 .5-7.77A5.7 5.7 0 0 0 6.7 9.9a4.2 4.2 0 0 0 .5 8.3z"/>`;
const RAYONS = (x, y, r1, r2) => Array.from({ length: 8 }, (_, i) => {
  const a = (i * Math.PI) / 4, p = (r) => `${(x + r * Math.cos(a)).toFixed(2)} ${(y + r * Math.sin(a)).toFixed(2)}`;
  return `M${p(r1)}L${p(r2)}`;
}).join("");
const SOLEIL = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#F5A800"/><path d="${RAYONS(x, y, r + 1.9, r + 4.1)}" stroke="#F5A800" stroke-width="1.9" stroke-linecap="round"/>`;
export const NIVEAUX = [
  null,
  { nom: "Pour information", dessin: SOLEIL(12, 12, 4.8) },
  { nom: "Sans gravité", dessin: SOLEIL(16, 7.6, 3) + NUAGE("#A9B8D6", 2) },
  { nom: "À surveiller", dessin: NUAGE("#7486AE") },
  { nom: "Sérieux", dessin: NUAGE("#4A6BC9", -3.4) + `<path d="M8.4 17.4l-1.1 3.2M12.5 17.4l-1.1 3.2M16.6 17.4l-1.1 3.2" stroke="#4A6BC9" stroke-width="1.9" stroke-linecap="round"/>` },
  { nom: "Grave", dessin: NUAGE("#7650C4", -3.8) + `<path d="M12.9 12.6l-3.6 5h2.7l-1.2 4.4 4.6-6h-2.8l1.4-3.4z" fill="#F5A800" stroke="#fff" stroke-width=".5"/>` },
];
export const svgMeteo = (n, taille = 28) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="${taille}" height="${taille}" fill="none" aria-hidden="true">${NIVEAUX[n].dessin}</svg>`;
