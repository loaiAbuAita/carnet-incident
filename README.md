# Carnet d'incidents

Application web pour téléphone : dicter les événements d'une école, les retrouver par mot, date, personne ou gravité, les exporter en PDF ou en Word, avec les noms complets ou abrégés (Lucas → Luc.). Plusieurs événements cochés peuvent former un bilan : synthèse globale et détail un peu raccourci. L'IA reformule le récit dicté en une description claire, sans rien résumer. L'export contient cette description seule, sans la gravité ni la retranscription audio.

- **Essayer sur l'ordinateur** : `node serveur.mjs`, puis http://localhost:8123
- **Tests (masquage des noms, appels à l'IA)** : `npm test`
- **IA** : Groq (gratuit, modèle `openai/gpt-oss-120b`) par défaut, Claude en option payante. Limites gratuites de Groq relevées le 25/12/2026 : 100 demandes par jour, 8 000 jetons par minute. Un long récit est donc envoyé en plusieurs parties.
- **iPhone** : installer sur l'écran d'accueil avant toute saisie, car Safari et l'application installée ne partagent pas leurs données.
- **Mettre en ligne** : copier le dossier sur un hébergement statique en HTTPS (obligatoire pour le micro). Changer `VERSION` dans `sw.js` à chaque mise à jour.

## Où vont les données
- Événements, noms et clé de l'IA : dans le navigateur du téléphone (IndexedDB), nulle part ailleurs.
- Voix : transcrite sur le téléphone par Whisper. Seul le modèle est téléchargé (huggingface.co).
- IA : reçoit uniquement le texte où les noms sont devenus `[NOM1]`, `[NUM1]`. La table de correspondance n'est jamais envoyée (`js/noms.js`). Groq ne garde pas les textes par défaut, sauf incident ou abus (30 jours, États-Unis) ; « Zero Data Retention » dans son compte supprime aussi ce cas.

## Fichiers
`js/app.js` accueil et navigation, `js/saisie.js` saisie, `js/noms.js` masquage, `js/ia.js` appels à Groq et Claude, `js/apercu.js` choix des noms à cacher, `js/bilan.js` export de plusieurs événements, `js/personnes.js` répertoire des personnes (calculé sur l'appareil), `js/voix.js` micro, `js/export.js` choix du format, `js/pdf.js` PDF, `js/word.js` Word, `js/sauvegarde.js` sauvegarde chiffrée.
`js/voix-worker.js` et `vendor/` sont des bibliothèques assemblées avec esbuild (source du premier : `js/voix-worker.src.js`).

Bibliothèques : transformers.js (Apache 2.0), onnxruntime-web, jsPDF, docx et SDK Anthropic (MIT).
Sources : Atkinson Hyperlegible (OFL), Fichier des prénoms (Insee), Lexique 3.83 (CC BY-SA 4.0).
