// Dictée : découpe la parole aux silences et la transcrit sur l'appareil au fil de l'eau.
export const MOTEURS = {
  precis: { modele: "onnx-community/whisper-small", nom: "Précis", taille: "250 Mo" },
  leger: { modele: "onnx-community/whisper-base", nom: "Léger", taille: "80 Mo" },
};
let worker, suivant = 0;
const attentes = new Map();
let surProgression = null, attentePret = null;

function demarrerWorker() {
  if (worker) return worker;
  worker = new Worker(new URL("./voix-worker.js", import.meta.url), { type: "module" });
  const panne = (message) => {
    attentePret?.ko(new Error(message)); attentePret = null;
    for (const a of attentes.values()) a.ko(new Error(message));
    attentes.clear(); worker?.terminate(); worker = null;
  };
  worker.onerror = (e) => panne(e.message || "moteur vocal arrêté");
  worker.onmessage = ({ data }) => {
    if (data.type === "progression") surProgression?.(data.recu / data.total);
    else if (data.type === "pret") { attentePret?.ok(); attentePret = null; }
    else if (data.type === "texte") { attentes.get(data.id)?.ok(data.texte); attentes.delete(data.id); }
    else if (data.id === undefined) panne(data.message);
    else { attentes.get(data.id)?.ko(new Error(data.message)); attentes.delete(data.id); }
  };
  return worker;
}
export function preparer(moteur, progression) {
  surProgression = progression;
  return new Promise((ok, ko) => {
    attentePret = { ok, ko };
    demarrerWorker().postMessage({ type: "charger", modele: MOTEURS[moteur].modele });
  });
}
function transcrire(audio, moteur) {
  const id = ++suivant;
  return new Promise((ok, ko) => {
    attentes.set(id, { ok, ko });
    demarrerWorker().postMessage({ type: "transcrire", id, audio, modele: MOTEURS[moteur].modele }, [audio.buffer]);
  });
}

// Phrases que Whisper invente sur du bruit ou du silence.
const FANTOMES = /sous-titr|amara\.org|merci d'avoir regard|abonnez-vous|^\W*(\[.*\]|\(.*\)|♪.*|\*.*\*)?\W*$/i;

async function en16k(blocs, frequence) {
  const n = blocs.reduce((a, b) => a + b.length, 0), brut = new Float32Array(n);
  let i = 0;
  for (const b of blocs) { brut.set(b, i); i += b.length; }
  const c = new OfflineAudioContext(1, Math.ceil((n * 16000) / frequence), 16000);
  const t = c.createBuffer(1, n, frequence);
  t.copyToChannel(brut, 0);
  const s = c.createBufferSource();
  s.buffer = t; s.connect(c.destination); s.start();
  return (await c.startRendering()).getChannelData(0).slice();
}

/** Ouvre le micro. Renvoie { arreter, fini } ; onTexte reçoit chaque phrase transcrite, dans l'ordre. */
export async function dicter({ moteur, onTexte, onNiveau, onErreur, onCoupure }) {
  const flux = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
  const ctx = new AudioContext();
  await ctx.resume();
  await ctx.audioWorklet.addModule(new URL("./micro-worklet.js", import.meta.url));
  const source = ctx.createMediaStreamSource(flux), noeud = new AudioWorkletNode(ctx, "micro", { numberOfOutputs: 0 });
  source.connect(noeud);
  let veille = await navigator.wakeLock?.request("screen").catch(() => null);

  let blocs = [], parole = 0, silence = 0, bruit = 0.01, chaine = Promise.resolve(), actif = true;
  const dureeBloc = 2048 / ctx.sampleRate;
  const envoyer = () => {
    const lot = blocs, utile = parole;
    blocs = []; parole = 0; silence = 0;
    if (utile < 0.25) return;
    chaine = chaine.then(async () => {
      const t = await transcrire(await en16k(lot, ctx.sampleRate), moteur);
      if (t && !FANTOMES.test(t)) onTexte(t);
    }).catch(onErreur);
  };
  noeud.port.onmessage = ({ data }) => {
    if (!actif) return;
    let e = 0;
    for (const x of data) e += x * x;
    const rms = Math.sqrt(e / data.length);
    bruit = rms < bruit ? bruit * 0.8 + rms * 0.2 : Math.min(bruit * 1.003, 0.02);
    const parle = rms > Math.max(0.004, bruit * 2.5);
    onNiveau(Math.min(1, rms * 8));
    blocs.push(data);
    if (parle) { parole += dureeBloc; silence = 0; } else silence += dureeBloc;
    const duree = blocs.length * dureeBloc;
    if (!parole && duree > 0.4) blocs.shift();                     // garde un court élan avant la parole
    else if ((silence > 0.7 && duree > 4) || silence > 1.6 || duree > 26) envoyer();
  };
  const arreter = () => {
    if (!actif) return;
    actif = false;
    envoyer();
    flux.getTracks().forEach((t) => t.stop());
    veille?.release().catch(() => {});
  };
  flux.getAudioTracks()[0].onended = () => { if (actif) { arreter(); onCoupure(); } };
  return { arreter, fini: () => chaine.then(() => ctx.state !== "closed" && ctx.close()) };
}
