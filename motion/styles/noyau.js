// Noyau des styles : temps, courbes, hasard reproductible et couleurs.
// Une image dépend uniquement de l'instant demandé : aucune horloge, aucun hasard sans graine.

export const borne = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
export const mele = (a, b, k) => a + (b - a) * k;
export const TAU = Math.PI * 2;

export const courbes = {
  ligne: (x) => x,
  sortie: (x) => (x >= 1 ? 1 : 1 - 2 ** (-10 * x)),
  sortie3: (x) => 1 - (1 - x) ** 3,
  entree2: (x) => x * x,
  entree3: (x) => x ** 3,
  doux: (x) => (x < 0.5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2),
  sinus: (x) => 0.5 - Math.cos(Math.PI * x) / 2,
  rebond: (x) => 1 + 2.2 * (x - 1) ** 3 + 1.2 * (x - 1) ** 2,
  elastique: (x) => (x <= 0 ? 0 : x >= 1 ? 1 : 2 ** (-9 * x) * Math.sin((x * 10 - 0.75) * (TAU / 3)) + 1),
};

/** 0 → 1 à partir de l'instant a, en d secondes. */
export const prog = (t, a, d = 0.5, courbe = courbes.sortie) => courbe(borne((t - a) / Math.max(d, 1e-6)));
/** Le papier fait main ne bouge pas à chaque image : temps par crans. */
export const cran = (t, parSeconde = 6) => Math.floor(t * parSeconde + 1e-6) / parSeconde;

/** Générateur reproductible. */
export function graine(g) {
  let a = 0;
  for (const c of String(g)) a = (Math.imul(a ^ c.charCodeAt(0), 2654435761) + 0x9e3779b9) | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
/** Nombre entre -1 et 1, toujours le même pour les mêmes arguments. */
export const signe = (...cles) => graine(cles.join('|'))() * 2 - 1;

/** Bruit lisse à une dimension (0 à 1). */
export function bruit1(g) {
  const cache = new Map();
  const v = (i) => { if (!cache.has(i)) cache.set(i, graine(`${g}:${i}`)()); return cache.get(i); };
  return (x) => { const i = Math.floor(x), f = x - i; return mele(v(i), v(i + 1), f * f * (3 - 2 * f)); };
}

/** Bruit lisse à deux dimensions (0 à 1), sur une table tirée une fois. */
export function bruit2(g, n = 64) {
  const h = graine(g), table = Float32Array.from({ length: n * n }, h);
  const v = (x, y) => table[(((y % n) + n) % n) * n + (((x % n) + n) % n)];
  return (x, y) => {
    const i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j;
    const u = a * a * (3 - 2 * a), w = b * b * (3 - 2 * b);
    return mele(mele(v(i, j), v(i + 1, j), u), mele(v(i, j + 1), v(i + 1, j + 1), u), w);
  };
}

// ---- couleurs
export function rvb(c) {
  if (Array.isArray(c)) return c;
  const h = c.replace('#', '');
  const p = h.length === 3 ? [...h].map((x) => x + x) : [h.slice(0, 2), h.slice(2, 4), h.slice(4, 6)];
  return p.map((x) => parseInt(x, 16));
}
export const hexa = (c) => `#${rvb(c).map((x) => Math.round(borne(x, 0, 255)).toString(16).padStart(2, '0')).join('')}`;
export const voile = (c, a) => { const [r, v, b] = rvb(c); return `rgba(${r | 0},${v | 0},${b | 0},${borne(a).toFixed(4)})`; };
export const melange = (a, b, k) => { const x = rvb(a), y = rvb(b); return hexa(x.map((v, i) => mele(v, y[i], k))); };
export const plusClair = (c, k = 0.2) => melange(c, '#ffffff', k);
export const plusSombre = (c, k = 0.2) => melange(c, '#000000', k);
export function luminance(c) {
  const [r, v, b] = rvb(c).map((x) => { const s = x / 255; return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * r + 0.7152 * v + 0.0722 * b;
}
export function contraste(a, b) { const x = luminance(a), y = luminance(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); }
/** Parmi les couleurs proposées, la première qui se lit sur le fond ; sinon la plus lisible. */
export function lisible(fond, choix, mini = 4.5) {
  return choix.find((c) => contraste(fond, c) >= mini) || [...choix, '#ffffff', '#0b0b0b'].sort((a, b) => contraste(fond, b) - contraste(fond, a))[0];
}
/** Fonce un accent trop pâle jusqu'à ce qu'il se lise en grand sur un fond clair, sans changer sa teinte. */
export function franc(c, fond, mini = 2.6) { let r = c; for (let i = 0; i < 12 && contraste(r, fond) < mini; i++) r = decaler(r, 0, 1.03, 0.93); return r; }
/** Décale une couleur (teinte en degrés, saturation et clarté en proportion). */
export function decaler(c, dt = 0, ds = 1, dl = 1) {
  const [r, v, b] = rvb(c).map((x) => x / 255);
  const M = Math.max(r, v, b), m = Math.min(r, v, b), l = (M + m) / 2, e = M - m;
  let h = 0; const s = e === 0 ? 0 : e / (1 - Math.abs(2 * l - 1));
  if (e) h = M === r ? ((v - b) / e + 6) % 6 : M === v ? (b - r) / e + 2 : (r - v) / e + 4;
  const H = (((h * 60 + dt) % 360) + 360) % 360, S = borne(s * ds), L = borne(l * dl);
  const C = (1 - Math.abs(2 * L - 1)) * S, X = C * (1 - Math.abs(((H / 60) % 2) - 1)), o = L - C / 2;
  const [x, y, z] = H < 60 ? [C, X, 0] : H < 120 ? [X, C, 0] : H < 180 ? [0, C, X] : H < 240 ? [0, X, C] : H < 300 ? [X, 0, C] : [C, 0, X];
  return hexa([x, y, z].map((q) => (q + o) * 255));
}
