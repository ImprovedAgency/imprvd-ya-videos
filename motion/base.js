// Motion « à la Remotion » : une image = une fonction du numéro de frame.
// interpolate / spring / Easing / sequence suivent la sémantique documentée de Remotion
// (code écrit ici, comparé à la bibliothèque officielle dans tests/test_motion.mjs).

const lineaire = (x) => x;

function bezier(x1, y1, x2, y2) {
  const courbe = (a, b, t) => 3 * a * t * (1 - t) ** 2 + 3 * b * t * t * (1 - t) + t ** 3;
  return (x) => {
    if (x <= 0 || x >= 1) return x;
    let bas = 0, haut = 1, t = x;
    for (let i = 0; i < 40; i++) {
      if (courbe(x1, x2, t) < x) bas = t; else haut = t;
      t = (bas + haut) / 2;
    }
    return courbe(y1, y2, t);
  };
}

export const Easing = {
  linear: lineaire,
  quad: (t) => t * t,
  cubic: (t) => t * t * t,
  exp: (t) => (t === 0 ? 0 : 2 ** (10 * (t - 1))),
  back: (s = 1.70158) => (t) => t * t * ((s + 1) * t - s),
  in: (f) => f,
  out: (f) => (t) => 1 - f(1 - t),
  inOut: (f) => (t) => (t < 0.5 ? f(t * 2) / 2 : 1 - f((1 - t) * 2) / 2),
  bezier,
};

export function interpolate(valeur, entree, sortie, options = {}) {
  if (entree.length !== sortie.length || entree.length === 0) {
    throw new Error('interpolate : les deux plages doivent avoir la même taille');
  }
  if (entree.length === 1) return sortie[0];
  const { easing = lineaire, extrapolateLeft = 'extend', extrapolateRight = 'extend' } = options;
  let i = 1;
  while (i < entree.length - 1 && valeur > entree[i]) i++;
  const [a, b] = [entree[i - 1], entree[i]];
  const [c, d] = [sortie[i - 1], sortie[i]];
  let x = valeur;
  const cote = x < entree[0] ? extrapolateLeft : x > entree[entree.length - 1] ? extrapolateRight : null;
  if (cote === 'identity') return x;
  if (cote === 'clamp') x = Math.min(Math.max(x, entree[0]), entree[entree.length - 1]);
  if (cote === 'wrap') {
    const debut = entree[0], etendue = entree[entree.length - 1] - debut;
    return interpolate(((((x - debut) % etendue) + etendue) % etendue) + debut, entree, sortie, { easing });
  }
  const f = Array.isArray(easing) ? easing[i - 1] : easing;
  return c + (d - c) * f((x - a) / (b - a));
}

const RESSORT_DEFAUT = { mass: 1, damping: 10, stiffness: 100, overshootClamping: false };

// Oscillateur amorti avancé pas à pas (une étape par frame), comme le fait Remotion.
function etatRessort(frame, fps, c) {
  let position = 0, vitesse = 0, temps = 0;
  const dernier = Math.max(0, frame);
  const entier = Math.floor(dernier);
  const reste = dernier - entier;
  for (let f = 0; f <= entier; f++) {
    const instant = ((f === entier ? f + reste : f) / fps) * 1000;
    const delta = Math.min(instant - temps, 64) / 1000;
    temps = instant;
    const zeta = c.damping / (2 * Math.sqrt(c.stiffness * c.mass));
    const w0 = Math.sqrt(c.stiffness / c.mass);
    const x0 = 1 - position;
    const v0 = -vitesse;
    if (zeta < 1) {
      const w1 = w0 * Math.sqrt(1 - zeta * zeta);
      const env = Math.exp(-zeta * w0 * delta);
      const s = Math.sin(w1 * delta), k = Math.cos(w1 * delta);
      const frag = env * (s * ((v0 + zeta * w0 * x0) / w1) + x0 * k);
      position = 1 - frag;
      vitesse = zeta * w0 * frag - env * (k * (v0 + zeta * w0 * x0) - w1 * x0 * s);
    } else {
      const env = Math.exp(-w0 * delta);
      position = 1 - env * (x0 + (v0 + w0 * x0) * delta);
      vitesse = env * (v0 * (delta * w0 - 1) + delta * x0 * w0 * w0);
    }
  }
  return { position, vitesse };
}

export function mesurerRessort({ fps, config = {}, seuil = 0.005 }) {
  const c = { ...RESSORT_DEFAUT, ...config };
  let frame = 0, calmes = 0, fin = 0;
  while (frame < fps * 60) {
    const ecart = Math.abs(1 - etatRessort(frame, fps, c).position);
    if (ecart < seuil) {
      if (calmes === 0) fin = frame;
      if (++calmes >= 20) return fin;
    } else calmes = 0;
    frame++;
  }
  return frame;
}

export function spring({ frame, fps, config = {}, from = 0, to = 1, durationInFrames, durationRestThreshold, delay = 0, reverse = false }) {
  const c = { ...RESSORT_DEFAUT, ...config };
  const naturelle = durationInFrames === undefined && !reverse
    ? undefined
    : mesurerRessort({ fps, config: c, seuil: durationRestThreshold });
  let f = frame;
  if (reverse) f = (durationInFrames ?? naturelle) - (frame - delay);
  else f = frame - delay;
  if (durationInFrames !== undefined) f = f / (durationInFrames / naturelle);
  if (durationInFrames !== undefined && frame - delay > durationInFrames && !reverse) return to;
  let p = etatRessort(f, fps, c).position;
  if (c.overshootClamping) p = Math.min(p, 1);
  return from + (to - from) * p;
}

// Équivalent de <Sequence from durationInFrames> : rend le frame local, ou null hors fenêtre.
export function sequence(frame, { from = 0, durationInFrames = Infinity } = {}) {
  const local = frame - from;
  return local < 0 || local >= durationInFrames ? null : local;
}

// Générateur pseudo-aléatoire reproductible (Math.random est interdit au rendu).
export function graine(texte) {
  let h = 2166136261;
  for (const ch of String(texte)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}
