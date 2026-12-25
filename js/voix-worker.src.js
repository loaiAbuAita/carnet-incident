// Transcription Whisper, exécutée sur l'appareil. L'audio ne quitte jamais ce fichier.
import { pipeline, env } from "@huggingface/transformers";
env.allowLocalModels = false;
env.backends.onnx.wasm.wasmPaths = new URL("../vendor/ort/", self.location.href).href;

let moteur = null, charge = null;
async function charger(modele) {
  if (charge === modele && moteur) return;
  if (moteur) { await moteur.dispose(); moteur = null; }
  const fichiers = {};
  moteur = await pipeline("automatic-speech-recognition", modele, {
    device: "wasm",
    dtype: { encoder_model: "q8", decoder_model_merged: "q8" },
    progress_callback: (p) => {
      if (p.status !== "progress" || !p.total) return;
      fichiers[p.file] = [p.loaded, p.total];
      const t = Object.values(fichiers).reduce((a, [l, n]) => [a[0] + l, a[1] + n], [0, 0]);
      self.postMessage({ type: "progression", recu: t[0], total: t[1] });
    },
  });
  charge = modele;
}

let file = Promise.resolve();
self.onmessage = ({ data }) => {
  file = file.then(async () => {
    try {
      await charger(data.modele);
      if (data.type === "charger") return self.postMessage({ type: "pret" });
      const r = await moteur(data.audio, { language: "french", task: "transcribe" });
      self.postMessage({ type: "texte", id: data.id, texte: r.text.trim() });
    } catch (e) {
      self.postMessage({ type: "erreur", id: data.id, message: String(e?.message ?? e) });
    }
  });
};
