// Musique et bruitages d'un film, calculés à partir de ses scènes : les coupes tombent sur les temps, les bruits sur les gestes.
import catalogue from './catalogue.json';
import { borne, graine } from './noyau.js';
import { EFFETS, INSTRUMENTS, PERCUSSIONS, SR } from './instruments.js';
import { minutage, minuter } from './minutage.js';

const cache = new Map();
const garde = (cle, faire) => { if (!cache.has(cle)) { if (cache.size > 900) cache.clear(); cache.set(cle, faire()); } return cache.get(cle); };

class Piste {
  constructor(duree) { this.n = Math.ceil(duree * SR); this.g = new Float32Array(this.n); this.d = new Float32Array(this.n); }
  /** pan : -1 (gauche) à 1 (droite). */
  poser(son, t, gain = 1, pan = 0) {
    const i0 = Math.max(0, Math.round(t * SR)), a = (pan + 1) * Math.PI / 4, kg = gain * Math.cos(a) * Math.SQRT2, kd = gain * Math.sin(a) * Math.SQRT2, n = Math.min(son.length, this.n - i0);
    for (let i = 0; i < n; i++) { this.g[i0 + i] += son[i] * kg; this.d[i0 + i] += son[i] * kd; }
  }
  ajouter(p, k = 1) { for (let i = 0; i < this.n; i++) { this.g[i] += p.g[i] * k; this.d[i] += p.d[i] * k; } }
}

/** Réverbération : peignes amortis puis passe-tout, deux salles légèrement différentes à gauche et à droite. */
function reverbe(p, taille = 0.8) {
  const canal = (x, ecart) => {
    const o = new Float32Array(x.length);
    for (const r of [1557, 1617, 1491, 1422, 1277, 1356]) { const m = Math.round((r + ecart) * SR / 44100), b = new Float32Array(m); let j = 0, l = 0; for (let i = 0; i < x.length; i++) { const y = b[j]; l = y * 0.72 + l * 0.28; b[j] = x[i] * 0.16 + l * taille; j = j + 1 === m ? 0 : j + 1; o[i] += y; } }
    for (const r of [556, 441, 341]) { const m = Math.round((r + ecart) * SR / 44100), b = new Float32Array(m); let j = 0; for (let i = 0; i < o.length; i++) { const y = b[j]; b[j] = o[i] + y * 0.5; o[i] = y - o[i] * 0.5 - y * 0.25; j = j + 1 === m ? 0 : j + 1; } }
    return o;
  };
  const r = new Piste(0); r.n = p.n; r.g = canal(p.g, 0); r.d = canal(p.d, 23); return r;
}

// ---- partitions : une fonction par style, appelée à chaque mesure
// M : { b, t(temps), acc, basse, e (0 début, 1 plein, 2 fin), i, jouer(instrument, note, temps, gain, pan, duree), taper(percussion, temps, gain, pan) }
const mineur = (r) => [r, r + 3, r + 7], majeur = (r) => [r, r + 4, r + 7];
const PARTITIONS = {
  'papier-dechire': { salle: 0.74, accords: [majeur(62), majeur(57), mineur(59), majeur(55)], mesure(M) {
    [[0, 1], [1, 0.7], [1.5, 0.5], [2.5, 0.75], [3, 0.8], [3.5, 0.5]].forEach(([t, g], k) => { const c = [M.acc[0] - 12, ...M.acc, M.acc[0] + 12, M.acc[1] + 12]; (k % 3 === 2 ? [...c].reverse().slice(0, 4) : c).forEach((n, j) => M.jouer('guitare', n, t + j * 0.022, 0.15 * g, -0.3 + j * 0.1)); });
    M.jouer('basse', M.basse, 0, 0.42, 0, 0.55); M.jouer('basse', M.basse, 1.5, 0.3, 0, 0.3); M.jouer('basse', M.basse + 7, 2.5, 0.34, 0, 0.4);
    if (M.e) { M.taper('grosseCaisse', 0, 0.62); M.taper('grosseCaisse', 2.5, 0.5); M.taper('mains', 1, 0.42, 0.1); M.taper('mains', 3, 0.42, -0.1); }
    for (let k = 0; k < 8; k++) M.taper('hochet', k / 2, k % 2 ? 0.16 : 0.09, 0.35);
    if (M.e === 1 && M.i % 4 > 1) [[0, 2], [0.5, 1], [1, 2], [2, 0]].forEach(([t, d]) => M.jouer('carillon', M.acc[d] + 24, t, 0.13, 0.4));
  } },
  'papier-decoupe': { salle: 0.7, swing: 0.12, accords: [[65, 69, 72, 74], [62, 65, 69, 72], [67, 70, 74, 77], [60, 64, 67, 70]], mesure(M) {
    [0, 1.5, 2.5, 3.5].forEach((t, k) => M.acc.slice(k % 2, 3 + (k % 2)).forEach((n, j) => M.jouer('marimba', n, t, 0.16, -0.35 + j * 0.15)));
    const s = M.suivant; [M.basse, M.basse + 7, M.basse + 12, s + (s > M.basse ? -1 : 1)].forEach((n, k) => M.jouer('contrebasse', n, k, 0.42, 0));
    M.taper('doigts', 1, 0.42, 0.2); M.taper('doigts', 3, 0.42, -0.2); if (M.e) for (let k = 0; k < 8; k++) M.taper('balai', k / 2, k % 2 ? 0.12 : 0.22, 0.3);
    if (M.e) { M.taper('grosseCaisseDouce', 0, 0.45); M.taper('grosseCaisseDouce', 2, 0.35); }
    if (M.e === 1) (M.i % 2 ? [[0, 12], [0.5, 9], [1, 7], [2, 4], [2.5, 7]] : [[0.5, 7], [1, 9], [1.5, 12], [2.5, 14], [3, 12]]).forEach(([t, d]) => M.jouer('marimba', 65 + d, t, 0.22, 0.3));
  } },
  'compte-a-rebours': { salle: 0.6, accords: [mineur(57), majeur(53), majeur(55), mineur(52)], mesure(M) {
    for (let k = 0; k < 4; k++) { if (M.e || k % 2 === 0) M.taper('grosseCaisse', k, 0.66); M.taper(k % 2 ? 'boisGrave' : 'bois', k + 0.5, 0.2, k % 2 ? 0.3 : -0.3); if (M.e) M.taper('charleyOuvert', k + 0.5, 0.26, 0.15); }
    for (let k = 0; k < 8; k++) M.jouer('basseSynthe', M.basse + (k === 7 ? 12 : k === 5 ? 7 : 0), k / 2, k % 2 ? 0.44 : 0.3, 0, 0.2);
    if (M.e) { M.taper('mains', 1, 0.36); M.taper('mains', 3, 0.36); [0, 0.75, 1.5, 2.75].forEach((t) => M.acc.forEach((n, j) => M.jouer('accordSec', n + 12, t, 0.13, -0.3 + j * 0.3))); }
    if (M.e === 1) for (let k = 0; k < 16; k++) M.taper('charley', k / 4, k % 4 === 2 ? 0 : 0.12, 0.25);
  } },
  'demo-application': { salle: 0.86, accords: [[57, 60, 64, 71], [53, 57, 60, 67], [48, 55, 60, 64], [55, 59, 62, 69]], mesure(M) {
    M.acc.forEach((n, j) => { M.jouer('nappe', n, 0, 0.14, -0.7 + j * 0.45, M.d(4.2)); }); M.jouer('sousBasse', M.basse, 0, 0.44, 0, M.d(3.4));
    const f = [0, 2, 1, 3, 2, 1, 3, 2]; for (let k = 0; k < 16; k++) if (M.e || k % 2 === 0) M.jouer('arpege', M.acc[f[k % 8]] + (k % 8 > 4 ? 24 : 12), k / 4, 0.075 + 0.03 * (k % 4 === 0), Math.sin(k * 0.9) * 0.7, 0.3);
    if (M.e) { M.taper('grosseCaisseDouce', 0, 0.62); M.taper('grosseCaisseDouce', 1.75, 0.4); M.taper('grosseCaisseDouce', 2.5, 0.5); M.taper('mains', 2, 0.24); for (let k = 0; k < 8; k++) M.taper('charley', k / 2 + 0.25, 0.14, 0.4); }
    if (M.e === 1 && M.i % 2) [[1, 3], [1.5, 2], [3, 1]].forEach(([t, d]) => M.jouer('carillon', M.acc[d] + 24, t, 0.09, -0.4));
  } },
  'affiche-suisse': { salle: 0.62, accords: [[50, 57, 60, 64, 65], [50, 57, 60, 64, 65], [55, 58, 62, 65, 69], [57, 60, 64, 67, 71]], mesure(M) {
    for (let k = 0; k < 4; k++) { M.taper('grosseCaisse', k, 0.6); if (M.e) M.taper('charleyOuvert', k + 0.5, 0.2, 0.1); }
    [[0, 0], [0.75, 0], [1.5, 12], [2.25, 0], [2.75, 10], [3.5, 7]].forEach(([t, d]) => M.jouer('basse', M.basse + d, t, 0.42, 0, 0.16));
    [0.75, 1.5, 2.75].forEach((t) => M.taper('baguette', t, 0.24, 0.35)); if (M.e) { M.taper('mains', 1, 0.28); M.taper('mains', 3, 0.28); }
    M.acc.slice(1).forEach((n, j) => { M.jouer('accordSec', n + 12, 1.5, 0.16, -0.5 + j * 0.33, 0.14); if (M.e && M.i % 2) M.jouer('accordSec', n + 12, 3.25, 0.1, 0.5 - j * 0.33, 0.14); });
  } },
  'interface-verre': { salle: 0.8, swing: 0.09, accords: [[51, 58, 62, 67], [48, 55, 58, 63], [56, 60, 63, 67], [58, 62, 65, 68]], mesure(M) {
    M.acc.forEach((n, j) => { M.jouer('electrique', n, 0 + j * 0.02, 0.17, -0.3 + j * 0.2, M.d(2.4)); M.jouer('electrique', n + (j === 1 ? 12 : 0), 2.5, 0.11, 0.3 - j * 0.2, M.d(1.4)); });
    M.jouer('basse', M.basse, 0, 0.4, 0, 0.7); M.jouer('basse', M.basse, 2.5, 0.3, 0, 0.4);
    if (M.e) { M.taper('grosseCaisseDouce', 0, 0.62); M.taper('grosseCaisseDouce', 2.5, 0.5); M.taper('caisseClaire', 1, 0.26); M.taper('caisseClaire', 3, 0.26); for (let k = 0; k < 8; k++) M.taper('charley', k / 2, k % 2 ? 0.13 : 0.2, 0.3); }
    if (M.e === 1) (M.i % 2 ? [[0.5, 3, 12], [1, 2, 12], [2, 1, 12]] : [[1.5, 1, 12], [2, 2, 12], [3, 3, 12], [3.5, 2, 12]]).forEach(([t, d, o]) => M.jouer('carillon', M.acc[d] + o, t, 0.12, 0.45));
  } },
  'neon-nuit': { salle: 0.88, accords: [mineur(57), majeur(53), majeur(60), majeur(55)], mesure(M) {
    for (let k = 0; k < 8; k++) M.jouer('basseSynthe', M.basse + (k === 6 ? 12 : 0), k / 2, 0.4, 0, 0.26);
    M.acc.forEach((n, j) => M.jouer('nappe', n, 0, 0.17, -0.6 + j * 0.6, M.d(4.1)));
    if (M.e) { M.taper('grosseCaisse', 0, 0.68); M.taper('grosseCaisse', 2, 0.68); M.taper('grosseCaisse', 2.5, 0.4); M.taper('caisseAmple', 1, 0.5); M.taper('caisseAmple', 3, 0.5); for (let k = 0; k < 8; k++) M.taper('charley', k / 2, k % 2 ? 0.26 : 0.14, 0.2); }
    for (let k = 0; k < 16; k++) M.jouer('arpege', M.acc[[0, 1, 2, 1][k % 4]] + (k % 8 > 3 ? 24 : 12), k / 4, 0.085, k % 2 ? 0.55 : -0.55, 0.16);
    if (M.e === 1) ([[[0, 76, 1.4], [1.5, 74, 0.4], [2, 72, 1.8]], [[0, 69, 1.4], [1.5, 72, 0.4], [2, 77, 1.8]], [[0, 76, 1.4], [1.5, 79, 0.4], [2, 76, 1.8]], [[0, 74, 1.9], [2, 71, 0.9], [3, 74, 0.9]]][M.i % 4]).forEach(([t, n, d]) => M.jouer('soliste', n, t, 0.17, 0.1, M.d(d)));
  } },
  'plan-architecte': { salle: 0.85, accords: [mineur(62), majeur(58), majeur(53), majeur(60)], mesure(M) {
    const a = [M.acc[0], M.acc[2], M.acc[1] + 12, M.acc[2], M.acc[0] + 12, M.acc[2], M.acc[1] + 12, M.acc[2]]; a.forEach((n, k) => M.jouer('piano', n, k / 2, k % 4 ? 0.19 : 0.27, -0.25 + (n - 58) * 0.02, M.d(1.4)));
    M.jouer('piano', M.basse + 12, 0, 0.24, -0.2, M.d(3.5)); M.jouer('cordes', M.basse, 0, 0.2, -0.3, M.d(4.1)); M.jouer('cordes', M.acc[2] - 12, 0, 0.12, 0.4, M.d(4.1));
    if (M.e) { [0.5, 1.5, 2.5, 3.5].forEach((t, k) => M.jouer('pizz', M.acc[k % 3] + 12, t, 0.24, 0.4)); M.taper('grosseCaisseDouce', 0, 0.6); M.taper('grosseCaisseDouce', 2, 0.45); for (let k = 0; k < 8; k++) M.taper('baguette', k / 2, k % 2 ? 0.06 : 0.12, 0.5); }
    if (M.e === 1 && M.i % 4 > 1) [[0, 2], [1.5, 1], [2, 0]].forEach(([t, d]) => M.jouer('cordes', M.acc[d] + 12, t, 0.14, 0.2, M.d(1.7)));
  } },
  'pagne-geometrique': { salle: 0.68, accords: [majeur(55), majeur(60), majeur(62), majeur(60)], mesure(M) {
    [[0, 0], [0.5, 2], [0.75, 1], [1.25, 2], [1.75, 0], [2, 2], [2.5, 1], [3, 2], [3.25, 0], [3.75, 1]].forEach(([t, d]) => M.jouer('balafon', M.acc[d] + 12, t, 0.22, -0.4));
    if (M.e) [[0.25, 2], [1, 1], [1.5, 2], [2.25, 0], [2.75, 2], [3.5, 1]].forEach(([t, d]) => M.jouer('balafon', M.acc[d] + 24, t, 0.13, 0.4));
    [[0, 0], [0.75, 0], [1.5, 7], [2, 12], [2.75, 7], [3.5, 4]].forEach(([t, d]) => M.jouer('basse', M.basse + d, t, 0.42, 0, 0.3));
    if (M.e) for (let k = 0; k < 4; k++) M.taper('grosseCaisse', k, 0.44);
    [[0, 'djembeBasse', 0.42], [0.75, 'djembeTon', 0.3], [1, 'djembeClaque', 0.32], [1.75, 'djembeTon', 0.26], [2, 'djembeBasse', 0.36], [2.5, 'djembeTon', 0.3], [3, 'djembeClaque', 0.34], [3.5, 'djembeTon', 0.26], [3.75, 'djembeTon', 0.24]].forEach(([t, p, g]) => M.taper(p, t, g, 0.2));
    for (let k = 0; k < 16; k++) M.taper('hochet', k / 4, [0.2, 0.08, 0.13, 0.08][k % 4], 0.45); if (M.i % 4 === 3) { M.taper('tambourParlant', 3, 0.4, -0.3); M.taper('tambourParlant', 3.5, 0.32, -0.3); }
    if (M.e === 1) (M.i % 2 ? [[0, 79], [0.5, 76], [1, 74], [1.5, 72], [2.5, 74], [3, 71]] : [[0, 71], [0.5, 74], [1, 79], [2, 76], [2.5, 74], [3.25, 72]]).forEach(([t, n]) => M.jouer('kora', n, t, 0.2, 0.25));
  } },
  'tableau-departs': { salle: 0.82, swing: 0.16, accords: [[60, 63, 67, 70], [65, 68, 72, 75], [56, 60, 63, 67], [55, 59, 62, 65]], mesure(M) {
    const s = M.suivant; [M.basse, M.basse + 3 + (M.i % 4 === 3 ? 1 : 0), M.basse + 7, s + (s >= M.basse ? -1 : 1)].forEach((n, k) => M.jouer('contrebasse', n, k, 0.44, -0.05));
    [[0, 0.24], [1, 0.3], [1.5, 0.16], [2, 0.24], [3, 0.3], [3.5, 0.16]].forEach(([t, g]) => M.taper('balai', t, g, 0.3)); if (M.e) { M.taper('charley', 1, 0.2, -0.3); M.taper('charley', 3, 0.2, -0.3); M.taper('grosseCaisseDouce', 0, 0.3); }
    M.acc.slice(1).forEach((n, j) => { M.jouer('vibraphone', n, 0.5, 0.13, 0.3 - j * 0.2, 2.2); if (M.e && M.i % 2) M.jouer('vibraphone', n, 2.5, 0.09, 0.3 - j * 0.2, 1.6); });
    if (M.e === 1) (M.i % 2 ? [[0, 79], [1, 77], [1.5, 75], [2.5, 72]] : [[0.5, 72], [1, 75], [1.5, 77], [2.5, 79], [3.5, 80]]).forEach(([t, n]) => M.jouer('vibraphone', n, t, 0.16, -0.25, 1.6));
  } },
  'cite-isometrique': { salle: 0.7, accords: [majeur(60), majeur(55), mineur(57), majeur(53)], mesure(M) {
    [[0, 1], [1, 0.8], [1.5, 0.6], [2.5, 0.7], [3, 0.8], [3.5, 0.6]].forEach(([t, g], k) => { const c = [...M.acc.map((n) => n + 12), M.acc[0] + 24]; (k % 3 === 2 ? [...c].reverse() : c).forEach((n, j) => M.jouer('ukulele', n, t + j * 0.018, 0.17 * g, -0.35 + j * 0.08)); });
    M.jouer('basse', M.basse, 0, 0.42, 0, 0.45); M.jouer('basse', M.basse + 7, 2, 0.36, 0, 0.35); M.jouer('basse', M.basse + 12, 3.5, 0.24, 0, 0.18);
    if (M.e) { M.taper('grosseCaisse', 0, 0.55); M.taper('grosseCaisse', 2, 0.5); M.taper('grosseCaisse', 2.5, 0.3); M.taper('mains', 1, 0.38, 0.15); M.taper('mains', 3, 0.38, -0.15); }
    for (let k = 0; k < 8; k++) M.taper('hochet', k / 2, k % 2 ? 0.18 : 0.1, 0.4);
    if (M.e === 1) ([[[0, 79], [0.5, 76], [1, 79], [1.5, 84], [2.5, 83], [3, 79]], [[0, 74], [0.5, 79], [1.5, 83], [2.5, 81], [3, 79]], [[0, 76], [0.5, 81], [1.5, 84], [2, 83], [3, 81]], [[0, 77], [1, 81], [1.5, 79], [2.5, 77], [3, 76]]][M.i % 4]).forEach(([t, n]) => M.jouer('carillon', n, t, 0.14, 0.3));
  } },
  // ---- films construits sur de vraies images
  'collage-vivant': { salle: 0.7, swing: 0.1, accords: [majeur(60), mineur(57), majeur(53), majeur(55)], mesure(M) {
    [[0, 1], [0.5, 0.55], [1.5, 0.8], [2.5, 0.6], [3, 0.85], [3.5, 0.5]].forEach(([t, g], k) => { const c = [...M.acc.map((n) => n + 12), M.acc[0] + 24]; (k % 2 ? [...c].reverse() : c).forEach((n, j) => M.jouer('ukulele', n, t + j * 0.016, 0.15 * g, -0.4 + j * 0.1)); });
    M.jouer('contrebasse', M.basse, 0, 0.42, 0); M.jouer('contrebasse', M.basse + 7, 1.5, 0.32, 0); M.jouer('contrebasse', M.basse + 12, 2.5, 0.34, 0); M.jouer('contrebasse', M.suivant + (M.suivant > M.basse ? -2 : 2), 3.5, 0.26, 0);
    if (M.e) { M.taper('grosseCaisse', 0, 0.58); M.taper('grosseCaisse', 2.5, 0.46); M.taper('mains', 1, 0.42, 0.1); M.taper('mains', 3, 0.42, -0.1); M.taper('doigts', 3.5, 0.2, 0.3); }
    for (let k = 0; k < 8; k++) M.taper('hochet', k / 2, k % 2 ? 0.19 : 0.1, 0.4);
    if (M.e === 1) ([[[0, 79], [0.5, 76], [1.5, 79], [2, 81]], [[0, 76], [1, 81], [2.5, 79]], [[0, 77], [0.5, 81], [1.5, 84], [3, 81]], [[0, 79], [1, 83], [2, 81], [3, 79]]][M.i % 4]).forEach(([t, n]) => M.jouer('marimba', n, t, 0.2, 0.32));
  } },
  'pulsation-cinema': { salle: 0.88, accords: [mineur(45), mineur(45), majeur(41), majeur(43)], mesure(M) {
    M.jouer('nappe', M.acc[0], 0, 0.13, -0.4, M.d(4.1)); M.jouer('nappe', M.acc[2], 0, 0.1, 0.4, M.d(4.1)); M.jouer('sousBasse', M.basse, 0, 0.5, 0, M.d(3.6));
    M.taper('grosseCaisse', 0, 0.72); M.taper('grosseCaisse', 1.5, 0.4); M.taper('grosseCaisse', 2, 0.62); if (M.i % 2) M.taper('grosseCaisse', 3.5, 0.5);
    if (M.e) { M.taper('caisseAmple', 1, 0.32); M.taper('caisseAmple', 3, 0.36); for (let k = 0; k < 16; k++) M.taper(k % 4 === 2 ? 'boisGrave' : 'charley', k / 4, k % 4 === 2 ? 0.2 : k % 2 ? 0.05 : 0.11, k % 2 ? 0.45 : -0.45); for (let k = 0; k < 8; k++) M.jouer('basseSynthe', M.basse + (k === 6 ? 3 : 0), k / 2, k % 2 ? 0.2 : 0.3, 0, 0.16); }
  } },
  'enquete-documentaire': { salle: 0.86, accords: [mineur(50), mineur(50), majeur(46), majeur(45)], mesure(M) {
    M.jouer('cordes', M.acc[0], 0, 0.12, -0.5, M.d(4.1)); M.jouer('cordes', M.acc[1] + 12, 0, 0.08, 0.5, M.d(4.1)); [0, 1, 2, 1, 0, 1, 2, 1].forEach((d, k) => M.jouer('pizz', M.acc[d] + 12, k / 2, k % 4 ? 0.16 : 0.26, -0.3 + d * 0.3)); M.jouer('contrebasse', M.basse, 0, 0.44, 0); M.jouer('contrebasse', M.basse + 7, 2.5, 0.26, 0);
    for (let k = 0; k < 4; k++) M.taper(k % 2 ? 'boisGrave' : 'bois', k + 0.5, 0.13, 0.4); if (M.e) { M.taper('grosseCaisseDouce', 0, 0.55); M.taper('grosseCaisseDouce', 2.5, 0.35); M.taper('doigts', 2, 0.3); }
    if (M.e === 1) ([[[0, 77], [1.5, 76], [2, 74]], [[0.5, 74], [2, 81]], [[0, 77], [1, 74], [2.5, 70]], [[0, 76], [2, 73]]][M.i % 4]).forEach(([t, n]) => M.jouer('piano', n, t, 0.17, 0.25));
  } },
  'arret-heros': { salle: 0.7, accords: [mineur(57), majeur(53), majeur(48), majeur(55)], mesure(M) {
    M.taper('grosseCaisse', 0, 0.75); M.taper('grosseCaisse', 0.75, 0.42); M.taper('grosseCaisse', 2.5, 0.62); M.taper('mains', 1, 0.5, 0.08); M.taper('mains', 3, 0.5, -0.08); M.taper('caisseClaire', 3, 0.2);
    for (let k = 0; k < 16; k++) M.taper('charley', k / 4, k % 4 === 0 ? 0.16 : k % 2 ? 0.05 : 0.1, 0.3); M.jouer('sousBasse', M.basse, 0, 0.5, 0, M.d(0.7)); M.jouer('sousBasse', M.basse, 0.75, 0.42, 0, M.d(0.5)); M.jouer('sousBasse', M.basse + 12, 2.5, 0.38, 0, M.d(0.6));
    if (M.e) [[0, 1], [0.75, 0.7], [1.5, 0.8], [2.75, 0.7]].forEach(([t, g]) => M.acc.forEach((n, j) => M.jouer('accordSec', n + 12, t, 0.15 * g, -0.4 + j * 0.4))); if (M.e === 1 && M.i % 2) [[0, 1], [0.25, 2], [0.5, 0]].forEach(([t, d]) => M.jouer('carillon', M.acc[d] + 24, 3 + t, 0.1, 0.4));
  } },
  'planche-contact': { salle: 0.76, swing: 0.16, accords: [[50, 53, 57, 60], [55, 59, 62, 65], [48, 52, 55, 59], [45, 48, 52, 55]], mesure(M) {
    M.acc.forEach((n, j) => { M.jouer('electrique', n + 12, 0, 0.13, -0.4 + j * 0.25, M.d(1.6)); if (M.e) M.jouer('electrique', n + 12, 2.5, 0.09, -0.4 + j * 0.25, M.d(1)); }); [M.basse, M.basse + 7, M.basse + 12, M.suivant + (M.suivant > M.basse ? -1 : 1)].forEach((n, k) => M.jouer('contrebasse', n, k, 0.4, 0));
    for (let k = 0; k < 4; k++) { M.taper('balai', k, k % 2 ? 0.3 : 0.18, 0.3); M.taper('charley', k + 0.5, 0.1, 0.35); } if (M.e) { M.taper('grosseCaisseDouce', 0, 0.42); M.taper('grosseCaisseDouce', 2.5, 0.3); M.taper('doigts', 1, 0.3, 0.2); M.taper('doigts', 3, 0.3, -0.2); }
    if (M.e === 1) ([[[0.5, 72], [1, 74], [2, 77]], [[0, 76], [1.5, 74], [2.5, 71]], [[0.5, 72], [1.5, 76], [3, 79]], [[0, 76], [1, 72]]][M.i % 4]).forEach(([t, n]) => M.jouer('vibraphone', n, t, 0.15, 0.35));
  } },
  'galerie-elegance': { salle: 0.9, accords: [[53, 57, 60, 64], [52, 55, 59, 62], [50, 53, 57, 60], [48, 52, 55, 60]], mesure(M) {
    M.acc.forEach((n, j) => M.jouer('cordes', n, 0, 0.07, -0.6 + j * 0.4, M.d(4.1))); [[0, 0], [0.5, 2], [1, 3], [1.5, 1], [2, 2], [3, 3]].forEach(([t, d], k) => M.jouer('piano', M.acc[d] + (k > 2 ? 12 : 0), t, k ? 0.2 : 0.28, -0.25 + d * 0.15)); M.jouer('piano', M.basse + 12, 0, 0.3, -0.3); if (M.e) M.jouer('contrebasse', M.basse, 0, 0.3, 0);
    if (M.e === 1) ([[[1, 84], [2.5, 81]], [[0.5, 79], [2, 83]], [[1, 81], [3, 77]], [[0, 79], [2, 76]]][M.i % 4]).forEach(([t, n]) => M.jouer('piano', n, t, 0.16, 0.35)); if (M.e) M.taper('balai', 2, 0.1, 0.3);
  } },
  'craie-tableau': { salle: 0.72, accords: [majeur(55), mineur(52), majeur(60), majeur(62)], mesure(M) {
    [0, 1, 2, 1, 3, 2, 1, 2].forEach((d, k) => M.jouer('pizz', (d === 3 ? M.acc[0] + 12 : M.acc[d]) + 12, k / 2, k % 4 ? 0.26 : 0.34, -0.3 + d * 0.15)); M.jouer('pizz', M.basse + 12, 0, 0.42, 0); M.jouer('pizz', M.basse + 19, 2, 0.34, 0); M.jouer('basse', M.basse, 0, 0.26, 0, 0.4); M.jouer('basse', M.basse + 7, 2, 0.22, 0, 0.3);
    M.taper('bois', 1.5, 0.18, 0.4); M.taper('boisGrave', 3.5, 0.18, 0.4); if (M.e) { M.taper('grosseCaisseDouce', 0, 0.5); M.taper('grosseCaisseDouce', 2, 0.42); M.taper('doigts', 1, 0.32, 0.2); M.taper('doigts', 3, 0.32, -0.2); for (let k = 0; k < 8; k++) M.taper('hochet', k / 2, k % 2 ? 0.14 : 0.08, -0.4); }
    if (M.e === 1) ([[[0, 79], [1, 83], [1.5, 81], [2, 79]], [[0, 76], [1, 79], [2, 83], [3, 81]], [[0, 84], [0.5, 83], [1, 79], [2.5, 76]], [[0, 78], [1, 81], [2, 86], [3, 84]]][M.i % 4]).forEach(([t, n]) => M.jouer('carillon', n, t, 0.13, 0.35));
  } },
};

/** Les films construits sur de vraies images arrivent déjà minutés ; les autres sont minutés ici. */
const deroule = (d) => (d.fiche ? d.scenes : minuter(d.scenes, d.style));

/** Musique du style : légère au début, pleine ensuite, un silence d'un temps avant la dernière scène, un accord final tenu. */
export function musique(donnees) {
  const fiche = donnees.fiche || catalogue.styles.find((s) => s.id === donnees.style), P = PARTITIONS[fiche.partition || donnees.style], scenes = deroule(donnees);
  const duree = donnees.duree ?? Math.max(...scenes.map((s) => s.debut + s.duree)), noire = 60 / fiche.bpm, sec = new Piste(duree), envoi = new Piste(duree), nappes = new Piste(duree), pompe = [];
  const plein = scenes.length > 2 ? scenes[1].debut : 0, der = scenes[scenes.length - 1], finale = scenes.length > 1 ? der.debut : duree, mesures = Math.ceil(duree / (noire * 4)), basseDe = (a) => { let b = a[0] - 24; while (b < 31) b += 12; while (b > 43) b -= 12; return b; };
  // l'accord final tombe sur un temps, avec au moins 1,5 s de résonance
  const accordFinal = Math.max(finale, Math.floor((duree - 1.5) / noire + 1e-6) * noire), silence = finale > 4 * noire && finale < duree ? [finale - noire, finale] : [-1, -1];
  const permis = (t) => t < accordFinal - 0.02 && !(t >= silence[0] - 0.02 && t < silence[1] - 0.02);
  const h = graine(`${donnees.style}|humain`), vers = { nappe: 0.35, cordes: 0.4, carillon: 0.4, vibraphone: 0.4, electrique: 0.28, piano: 0.34, soliste: 0.45, arpege: 0.35, mains: 0.22, caisseAmple: 0.5, accordSec: 0.3, guitare: 0.18, kora: 0.25, marimba: 0.22, balafon: 0.16, pizz: 0.24, ukulele: 0.16, tambourParlant: 0.2, doigts: 0.3 };
  const jouerA = (ins, n, t, gain, pan = 0, d) => {
    const g = gain * (0.92 + 0.16 * h());
    if (ins === 'nappe' || ins === 'cordes') { const v = d ?? 2.4; for (const c of [0, 1]) { const s = garde(`${ins}${n}|${v.toFixed(3)}|${c}`, () => INSTRUMENTS[ins](n, v, c)); nappes.poser(s, t, g * 0.75, borne(pan * 0.5 + (c ? 0.6 : -0.6), -1, 1)); envoi.poser(s, t, g * vers[ins], c ? 0.8 : -0.8); } return; }
    const s = garde(`${ins}${n}|${d ? d.toFixed(3) : ''}`, () => INSTRUMENTS[ins](n, d)); sec.poser(s, t, g, pan); if (vers[ins]) envoi.poser(s, t, g * vers[ins], -pan * 0.5);
  };
  const taperA = (p, t, gain, pan = 0) => { if (!gain) return; const s = garde(p, PERCUSSIONS[p]); sec.poser(s, t, gain * (0.93 + 0.14 * h()), pan); if (p.startsWith('grosseCaisse')) pompe.push(t); if (vers[p]) envoi.poser(s, t, gain * vers[p], 0); };
  for (let i = 0; i < mesures; i++) {
    const t0 = i * noire * 4, acc = P.accords[i % P.accords.length], temps = (b) => { const d = b * 2, contre = Math.abs(d - Math.round(d)) < 0.05 && Math.round(d) % 2; return t0 + (b + (contre ? (P.swing || 0) : 0)) * noire; };
    P.mesure({ i, acc, basse: basseDe(acc), suivant: basseDe(P.accords[(i + 1) % P.accords.length]), d: (b) => b * noire,
      e: t0 < plein - 0.05 ? 0 : t0 >= finale - 0.05 || i % 8 === 4 || i % 8 === 5 ? 2 : 1, // la mélodie se tait deux mesures sur huit
      jouer: (ins, n, b, g, pan, d) => { const t = temps(b); if (permis(t)) jouerA(ins, n, t, g, pan, d && Math.min(d, Math.max(0.08, (t < silence[0] ? silence[0] + 0.3 : accordFinal + 0.2) - t))); },
      taper: (p, b, g, pan) => { const t = temps(b); if (permis(t)) taperA(p, t, g, pan); } });
  }
  if (silence[0] > 0) { const m = garde('montee', PERCUSSIONS.montee); sec.poser(m, finale - m.length / SR, 0.15); taperA('cymbale', finale, 0.22); }
  { // accord final, dans le timbre du style
    const a = P.accords[0], r = duree - accordFinal, timbre = { 'collage-vivant': 'marimba', 'pulsation-cinema': 'nappe', 'enquete-documentaire': 'piano', 'arret-heros': 'accordSec', 'planche-contact': 'electrique', 'galerie-elegance': 'piano', 'papier-dechire': 'guitare', 'papier-decoupe': 'marimba', 'compte-a-rebours': 'accordSec', 'demo-application': 'nappe', 'affiche-suisse': 'accordSec', 'interface-verre': 'electrique', 'neon-nuit': 'nappe', 'plan-architecte': 'piano', 'pagne-geometrique': 'kora', 'tableau-departs': 'vibraphone', 'cite-isometrique': 'ukulele', 'craie-tableau': 'pizz' }[fiche.partition || donnees.style];
    [...a, a[0] + 12].forEach((n, j) => { jouerA(timbre, n + (timbre === 'accordSec' ? 12 : 0), accordFinal + j * 0.02, 0.24, -0.4 + j * 0.2, ['nappe', 'electrique', 'piano', 'vibraphone'].includes(timbre) ? r : undefined); jouerA('carillon', n + 24, accordFinal + 0.05 + j * 0.05, 0.07, 0.4 - j * 0.2); });
    jouerA('basse', basseDe(a), accordFinal, 0.42, 0, Math.min(1.4, r)); taperA('grosseCaisseDouce', accordFinal, 0.6);
  }
  // la grosse caisse creuse un peu les nappes
  pompe.sort((x, y) => x - y); let k = -1; for (let i = 0; i < nappes.n; i++) { const t = i / SR; while (k + 1 < pompe.length && pompe[k + 1] <= t) k++; if (k >= 0) { const g = 1 - 0.5 * Math.exp(-(t - pompe[k]) * 9); nappes.g[i] *= g; nappes.d[i] *= g; } }
  sec.ajouter(nappes); sec.ajouter(reverbe(envoi, P.salle), 0.9);
  return finir(sec, 0.16, duree);
}

/** Les bruits d'un film : { t, nom, gain, pan }. */
export function evenements(donnees) {
  if (donnees.sons) return donnees.sons.map((e) => ({ nom: e.effet, ...e })).filter((e) => EFFETS[e.nom]);
  const fiche = catalogue.styles.find((s) => s.id === donnees.style), b = fiche.bruitages, scenes = minuter(donnees.scenes, donnees.style), l = [];
  scenes.forEach((s, i) => {
    const T = minutage(s, s.duree), a = (t, nom, gain, pan = 0) => { if (nom && t < s.duree - 0.05) l.push({ t: s.debut + t, nom, gain, pan }); };
    if (i) a(0, b.transition, 0.8);
    if (['accroche', 'mot', 'citation'].includes(s.modele) && i) a(T.mot(0) + 0.12, b.mot, 0.5);
    if (['liste', 'etapes', 'comparaison'].includes(s.modele)) T.rang.forEach((t, j) => a(t, b.rang, 0.6, j % 2 ? 0.25 : -0.25));
    if (s.modele === 'ecran') T.rang.forEach((t, j) => a(t + 0.25, b.bulle, 0.32, 0.2));
    if (s.modele === 'message') T.rang.forEach((t, j) => a(t, b.bulle, 0.6, (s.messages[j] || {}).de === 'nous' ? 0.35 : -0.35));
    if (s.modele === 'chiffre') { const [x, y] = T.compte, n = Math.max(4, Math.round((y - x) * 9)); for (let j = 0; j < n; j++) a(x + (y - x) * (1 - (1 - j / n) ** 1.7), b.compte, 0.2 + 0.15 * j / n, 0.1); a(y, b.fin, 0.55); }
    if (s.modele === 'fin' && s.action) { a(T.suite[1], b.rang, 0.5); a(T.suite[2] + 0.55, b.fin, 0.5); }
  });
  return l;
}

export function bruitages(donnees) {
  const scenes = deroule(donnees), duree = donnees.duree ?? Math.max(...scenes.map((s) => s.debut + s.duree)), p = new Piste(duree), envoi = new Piste(duree);
  for (const { t, nom, gain, pan } of evenements(donnees)) { const s = garde(`e:${nom}`, EFFETS[nom]); p.poser(s, t, gain, pan); envoi.poser(s, t, gain * 0.16, -pan); }
  p.ajouter(reverbe(envoi, 0.6), 0.7);
  return finir(p, null, duree);
}

/** Niveau moyen réglé (musique), crêtes arrondies, fin sans claquement. */
function finir(p, cible, duree) {
  let k = 1;
  if (cible) { let s = 0; for (let i = 0; i < p.n; i++) s += p.g[i] ** 2 + p.d[i] ** 2; k = cible / Math.max(1e-6, Math.sqrt(s / (2 * p.n))); }
  const doux = (x) => { const a = Math.abs(x); return a < 0.6 ? x : Math.sign(x) * (0.6 + 0.36 * Math.tanh((a - 0.6) / 0.36)); };
  for (let i = 0; i < p.n; i++) { const f = borne((duree - i / SR) / 0.35); p.g[i] = doux(p.g[i] * k) * f; p.d[i] = doux(p.d[i] * k) * f; }
  return { gauche: p.g, droite: p.d, frequence: SR };
}

/** Fichier WAV 16 bits stéréo. */
export function wav({ gauche, droite, frequence }) {
  const n = gauche.length, o = new DataView(new ArrayBuffer(44 + n * 4)), ecrire = (a, s) => [...s].forEach((c, i) => o.setUint8(a + i, c.charCodeAt(0)));
  ecrire(0, 'RIFF'); o.setUint32(4, 36 + n * 4, true); ecrire(8, 'WAVEfmt '); o.setUint32(16, 16, true); o.setUint16(20, 1, true); o.setUint16(22, 2, true); o.setUint32(24, frequence, true); o.setUint32(28, frequence * 4, true); o.setUint16(32, 4, true); o.setUint16(34, 16, true); ecrire(36, 'data'); o.setUint32(40, n * 4, true);
  for (let i = 0; i < n; i++) { o.setInt16(44 + i * 4, Math.round(borne(gauche[i], -1, 1) * 32767), true); o.setInt16(46 + i * 4, Math.round(borne(droite[i], -1, 1) * 32767), true); }
  return new Uint8Array(o.buffer);
}
export { minuter };
export { lire as lireRecette, ecrire as ecrireRecette } from './recette.js';
