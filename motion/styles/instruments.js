// Instruments et bruitages calculés : aucun fichier sonore, donc aucun droit à demander et le même son partout.
import { borne, graine, TAU } from './noyau.js';

export const SR = 48000;
export const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);
const son = (d, f) => { const n = Math.ceil(d * SR), o = new Float32Array(n); for (let i = 0; i < n; i++) o[i] = f(i / SR, i); return o; };
const decrue = (t, k) => Math.exp(-t * k);
const attaque = (t, a) => (t < a ? t / a : 1);

/** Filtre à deux pôles : passe-bas, passe-bande et passe-haut, fréquence variable. */
function filtre(q = 0.7) {
  let b = 0, l = 0;
  return (x, f) => { const g = Math.tan(Math.PI * Math.min(f, SR * 0.45) / SR), k = 1 / q, a = 1 / (1 + g * (g + k)), v3 = x - l, v1 = a * b + g * a * v3, v2 = l + g * v1; b = 2 * v1 - b; l = 2 * v2 - l; return { bas: v2, bande: v1 * k, haut: x - k * v1 - v2 }; };
}
const souffleBlanc = (g) => { const h = graine(g); return () => h() * 2 - 1; };
const fin = (o, d = 0.01) => { const n = Math.min(o.length, Math.round(d * SR)); for (let i = 0; i < n; i++) o[o.length - 1 - i] *= i / n; return o; };

/** Corde pincée (Karplus-Strong). eclat 0..1, tenue : temps de chute en secondes. */
function corde(midi, { eclat = 0.5, tenue = 1.6, d = tenue * 1.2 } = {}) {
  const f = hz(midi), per = SR / f, n = Math.ceil(per) + 2, ligne = new Float32Array(n), b = souffleBlanc(`corde${midi}`);
  let lisse = 0; const L = Math.floor(per); for (let i = 0; i < L; i++) { lisse += (b() - lisse) * (0.18 + 0.75 * eclat); ligne[i] = lisse; }
  const moy = ligne.slice(0, L).reduce((s, x) => s + x, 0) / L; for (let i = 0; i < L; i++) ligne[i] -= moy;
  const perte = 10 ** (-3 / (tenue * f)), s = 0.5 - 0.42 * eclat; let e = 0, av = 0, dc = 0, pr = 0; const retard = per - s;
  const m = Math.ceil(retard) + 2, buf = new Float32Array(m); for (let i = 0; i < Math.min(L, m); i++) buf[i] = ligne[i]; e = Math.min(L, m) % m;
  const o = son(d, () => { let p = e - retard; if (p < 0) p += m; const i0 = Math.floor(p), fr = p - i0, x = buf[i0 % m] * (1 - fr) + buf[(i0 + 1) % m] * fr, y = (x * (1 - s) + av * s) * perte; av = x; buf[e] = y; e = (e + 1) % m; dc = x - pr + 0.995 * dc; pr = x; return dc; });
  let mx = 1e-4; for (const x of o) mx = Math.max(mx, Math.abs(x)); for (let i = 0; i < o.length; i++) o[i] /= mx; return fin(o, 0.05);
}
const lame = (midi, part, k, d, clic = 0.12) => { const f = hz(midi), b = souffleBlanc(`l${midi}`), vite = (f / 440) ** 0.45; return fin(son(d, (t) => part.reduce((s, [r, a, c]) => s + (f * r < SR * 0.45 ? a * Math.sin(TAU * f * r * t) * decrue(t, k * c * vite) : 0), 0) * attaque(t, 0.0015) + clic * b() * decrue(t, 420)), 0.03); };
const scie = (f, ph) => { let p = ph; const dt = f / SR; return () => { p += dt; if (p >= 1) p -= 1; let v = 2 * p - 1; if (p < dt) { const x = p / dt; v -= x + x - x * x - 1; } else if (p > 1 - dt) { const x = (p - 1) / dt; v -= x * x + x + x + 1; } return v; }; };

export const INSTRUMENTS = {
  guitare: (m) => corde(m, { eclat: 0.62, tenue: 1.5 }),
  ukulele: (m) => corde(m, { eclat: 0.5, tenue: 0.7 }),
  kora: (m) => corde(m, { eclat: 0.72, tenue: 1.3 }),
  pizz: (m) => corde(m, { eclat: 0.24, tenue: 0.34, d: 0.5 }),
  contrebasse: (m) => { const c = corde(m, { eclat: 0.16, tenue: 0.85 }), f = hz(m); return c.map((x, i) => { const t = i / SR; return x * 0.55 + 0.6 * Math.sin(TAU * f * t) * decrue(t, 3.4) * attaque(t, 0.004); }); },
  marimba: (m) => lame(m, [[1, 0.8, 1], [3.93, 0.26, 3], [9.2, 0.07, 8]], 5.2, 1.1),
  balafon: (m) => lame(m, [[1, 0.75, 1], [2.02, 0.12, 1.4], [3.85, 0.3, 2.4], [6.6, 0.12, 5]], 8, 0.7, 0.24).map((x) => Math.tanh(x * 1.7) * 0.75),
  vibraphone: (m, d = 2.4) => { const o = lame(m, [[1, 0.8, 1], [4, 0.2, 2.6], [10.2, 0.03, 9]], 1.3, d, 0.03); return o.map((x, i) => x * (0.82 + 0.18 * Math.sin(TAU * 4.6 * i / SR))); },
  carillon: (m) => lame(m, [[1, 0.7, 1], [2.76, 0.28, 1.8], [5.4, 0.13, 3.4], [8.9, 0.05, 6]], 2.6, 1.8, 0.05),
  electrique: (m, d = 1.8) => { const f = hz(m); return fin(son(d, (t) => (Math.sin(TAU * f * t + 1.35 * decrue(t, 3.2) * Math.sin(TAU * f * t)) * decrue(t, 1.5) * 0.75 + 0.09 * Math.sin(TAU * f * t + 0.8 * Math.sin(TAU * f * 14 * t)) * decrue(t, 16)) * attaque(t, 0.003) * (0.9 + 0.1 * Math.sin(TAU * 4.2 * t))), 0.12); },
  piano: (m, d = 2.2) => { const f = hz(m), b = souffleBlanc(`p${m}`), k = 1.1 * (f / 260) ** 0.6; const pa = Array.from({ length: 9 }, (_, i) => [(i + 1) * Math.sqrt(1 + 0.0004 * (i + 1) ** 2), 0.62 / (i + 1) ** 1.35, 1 + i * 0.55]); return fin(son(d, (t) => pa.reduce((s, [r, a, c]) => s + (f * r < SR * 0.4 ? a * Math.sin(TAU * f * r * t) * decrue(t, k * c) : 0), 0) * attaque(t, 0.003) + 0.05 * b() * decrue(t, 160)), 0.15); },
  basse: (m, d = 0.4) => { const f = hz(m); return fin(son(d, (t) => Math.tanh((Math.sin(TAU * f * t) + 0.35 * Math.sin(TAU * 2 * f * t) * decrue(t, 7) + 0.14 * Math.sin(TAU * 3 * f * t) * decrue(t, 12)) * 1.3) * 0.8 * attaque(t, 0.004) * decrue(t, 1.6)), 0.05); },
  basseSynthe: (m, d = 0.28) => { const s = scie(hz(m), 0.1), s2 = scie(hz(m) * 1.005, 0.6), f = filtre(1.1); return fin(son(d, (t) => f((s() + s2()) * 0.42, 160 + 1300 * decrue(t, 11)).bas * attaque(t, 0.003)), 0.04); },
  sousBasse: (m, d = 1.5) => { const f = hz(m); return fin(son(d, (t) => (Math.sin(TAU * f * t) + 0.12 * Math.sin(TAU * 2 * f * t)) * 0.8 * attaque(t, 0.02)), 0.12); },
  arpege: (m, d = 0.3) => { const s = scie(hz(m), 0.3), f = filtre(1.4); return fin(son(d, (t) => f(s() * 0.6, 420 + 3600 * decrue(t, 15)).bas * attaque(t, 0.002) * decrue(t, 5)), 0.04); },
  soliste: (m, d = 0.5) => { const f0 = hz(m), a = scie(f0 * 0.997, 0), b = scie(f0 * 1.004, 0.5), f = filtre(0.8); return fin(son(d, (t) => f((a() + b()) * 0.32, 1500 + 1400 * decrue(t, 5)).bas * attaque(t, 0.012)), 0.09); },
  nappe: (m, d = 2.4, g = 0) => { const f0 = hz(m), o = [0.994, 1.0005, 1.0065].map((r, i) => scie(f0 * (g ? 2 - r : r), (i * 0.37 + g * 0.21) % 1)), f = filtre(0.6); return son(d, (t) => f(o.reduce((s, x) => s + x(), 0) * 0.2, 620 + 260 * Math.sin(TAU * 0.13 * t + g)).bas * borne(t / Math.min(0.5, d * 0.3)) * borne((d - t) / Math.min(0.6, d * 0.3))); },
  cordes: (m, d = 2.4, g = 0) => { const f0 = hz(m), a = scie(f0 * (g ? 1.003 : 0.997), 0.2 + g * 0.4), b = scie(f0, 0.7), f = filtre(0.6); return son(d, (t) => f((a() + b()) * 0.3, 900).bas * borne(t / 0.35) * borne((d - t) / Math.min(0.5, d * 0.4)) * (0.94 + 0.06 * Math.sin(TAU * 5 * t))); },
  accordSec: (m, d = 0.16) => { const a = scie(hz(m), 0), b = scie(hz(m) * 1.008, 0.4), f = filtre(1); return fin(son(d, (t) => f((a() + b()) * 0.4, 700 + 3200 * decrue(t, 18)).bas * attaque(t, 0.002)), 0.05); },
};

const frappe = (g, d, k, f, q, sorte, a = 0.001) => { const b = souffleBlanc(g), fi = filtre(q); return son(d, (t) => fi(b(), typeof f === 'function' ? f(t) : f)[sorte] * decrue(t, k) * attaque(t, a)); };
const ajoute = (...p) => { const n = Math.max(...p.map((x) => x.length)), o = new Float32Array(n); for (const x of p) for (let i = 0; i < x.length; i++) o[i] += x[i]; return o; };
const force = (o, g) => o.map((x) => x * g);
const decale = (o, t) => { const n = Math.round(t * SR), r = new Float32Array(o.length + n); r.set(o, n); return r; };
const glissando = (f0, f1, k, d, chute) => { let ph = 0; return son(d, (t) => { ph += (f1 + (f0 - f1) * decrue(t, k)) / SR; return Math.sin(TAU * ph) * decrue(t, chute) * attaque(t, 0.001); }); };

export const PERCUSSIONS = {
  grosseCaisse: () => ajoute(glissando(155, 47, 30, 0.42, 7.5).map((x) => Math.tanh(x * 1.6) * 0.85), force(frappe('gc', 0.02, 260, 3000, 0.7, 'bas'), 0.3)),
  grosseCaisseDouce: () => ajoute(force(glissando(105, 46, 24, 0.36, 9), 0.85), force(frappe('gcd', 0.02, 300, 1200, 0.7, 'bas'), 0.15)),
  caisseClaire: () => ajoute(force(frappe('cc', 0.24, 17, 1600, 0.7, 'haut'), 0.42), force(glissando(240, 182, 30, 0.16, 24), 0.5)),
  caisseAmple: () => ajoute(force(frappe('ca', 0.42, 5.5, 1300, 0.6, 'haut'), 0.4).map((x, i) => (i > 0.3 * SR ? x * decrue(i / SR - 0.3, 45) : x)), force(glissando(250, 170, 26, 0.22, 16), 0.6)),
  mains: () => ajoute(...[0, 0.011, 0.021, 0.03].map((d, i) => decale(force(frappe(`m${i}`, i === 3 ? 0.17 : 0.03, i === 3 ? 26 : 150, 1500, 1.5, 'bande'), 0.7), d))),
  doigts: () => ajoute(force(frappe('d', 0.09, 60, 2600, 3.2, 'bande'), 1.1), force(glissando(2100, 1700, 40, 0.06, 80), 0.2)),
  charley: () => force(frappe('ch', 0.06, 75, 8200, 0.8, 'haut'), 0.5),
  charleyOuvert: () => force(frappe('co', 0.24, 15, 7600, 0.8, 'haut'), 0.42),
  hochet: () => force(frappe('h', 0.09, 42, 6200, 1, 'bande', 0.018), 0.8),
  balai: () => force(frappe('b', 0.2, 16, 4200, 0.8, 'bande', 0.03), 0.5),
  baguette: () => ajoute(force(glissando(1750, 1700, 10, 0.05, 90), 0.6), force(frappe('ba', 0.02, 220, 3200, 1, 'bande'), 0.4)),
  bois: () => ajoute(force(glissando(930, 900, 10, 0.08, 52), 0.7), force(glissando(1890, 1860, 10, 0.05, 90), 0.3)),
  boisGrave: () => ajoute(force(glissando(640, 612, 10, 0.1, 44), 0.7), force(glissando(1300, 1270, 10, 0.05, 80), 0.3)),
  djembeBasse: () => force(glissando(118, 72, 20, 0.34, 10), 0.9),
  djembeTon: () => ajoute(force(glissando(330, 290, 30, 0.2, 19), 0.6), force(frappe('dt', 0.04, 110, 1300, 1, 'bande'), 0.4)),
  djembeClaque: () => ajoute(force(glissando(520, 430, 40, 0.1, 40), 0.35), force(frappe('dc', 0.1, 48, 2400, 1.2, 'bande'), 0.9)),
  tambourParlant: () => { let ph = 0; return son(0.4, (t) => { ph += (165 + 95 * Math.sin(Math.PI * borne(t / 0.26))) / SR; return Math.sin(TAU * ph) * decrue(t, 8) * attaque(t, 0.002) * 0.85; }); },
  cymbale: () => force(frappe('cy', 1.7, 2.6, 5200, 0.6, 'haut'), 0.4),
  montee: () => { const b = souffleBlanc('mo'), f = filtre(1.6), d = 1.6; return son(d, (t) => f(b(), 500 + 7000 * (t / d) ** 2).bande * (t / d) ** 2 * 0.7 * borne((d - t) / 0.02)); },
};

// volumes comparables d'un son à l'autre
const calibrer = (table, regle) => { for (const [nom, f] of Object.entries(table)) table[nom] = () => regle(nom, f()); };
const CRETES = { mains: 0.95, doigts: 0.8, hochet: 0.6, balai: 0.5, charley: 0.6, charleyOuvert: 0.6 };
calibrer(PERCUSSIONS, (nom, o) => (CRETES[nom] ? force(o, CRETES[nom] / o.reduce((m, x) => Math.max(m, Math.abs(x)), 1e-6)) : o));

const balaye = (g, d, f0, f1, q = 1.2, pic = 0.5) => { const b = souffleBlanc(g), f = filtre(q); return son(d, (t) => { const p = t / d; return f(b(), f0 * (f1 / f0) ** p).bande * (p < pic ? (p / pic) ** 2 : ((1 - p) / (1 - pic)) ** 1.6); }); };
const craque = (g, d, dens, f0, f1, q = 1) => { const h = graine(g), b = souffleBlanc(`${g}b`), f = filtre(q); let e = 0; return son(d, (t) => { if (h() < dens / SR) e = 0.35 + 0.65 * h(); e *= 0.9975; const p = t / d; return f(b(), f0 + (f1 - f0) * p).bande * (0.16 + e) * Math.sin(Math.PI * borne(p * 1.05)) ** 0.5; }); };
const rafale = (g, n, d, unite) => { const h = graine(g); return ajoute(...Array.from({ length: n }, (_, i) => decale(force(unite(i), 0.45 + 0.55 * h()), (i + h() * 0.7) * d / n))); };
const volet = (i = 0) => ajoute(force(frappe(`v${i}`, 0.022, 230, 2400 + (i * 397) % 1500, 1.6, 'bande'), 1.1), force(glissando(520 + (i * 61) % 160, 380, 60, 0.035, 110), 0.35));

/** Bruitages des styles. Chaque nom est cité par « bruitages » dans catalogue.json. */
export const EFFETS = {
  papier: () => force(craque('pa', 0.2, 420, 2600, 4200, 0.8), 0.9),
  papier_long: () => force(craque('pl', 0.55, 700, 1700, 4600, 0.8), 1.1),
  feutre: () => force(balaye('fe', 0.26, 2200, 3300, 3, 0.4), 0.7),
  ciseaux: () => ajoute(...[0, 0.11].map((d, i) => decale(ajoute(force(balaye(`ci${i}`, 0.08, 4200, 7200, 2.2, 0.7), 0.7), decale(force(glissando(5200, 4700, 10, 0.05, 90), 0.14), 0.065)), d))),
  souffle: () => force(balaye('so', 0.6, 320, 2600, 1.3, 0.45), 1),
  tic: () => force(PERCUSSIONS.bois(), 0.7),
  pop: () => { let ph = 0; return son(0.1, (t) => { ph += (330 + 6200 * t) / SR; return Math.sin(TAU * ph) * decrue(t, 34) * attaque(t, 0.002) * 0.9; }); },
  coup: () => ajoute(force(PERCUSSIONS.grosseCaisse(), 0.95), force(frappe('co2', 0.14, 30, 1200, 0.8, 'bande'), 0.5)),
  glisse: () => force(balaye('gl', 0.34, 900, 4200, 1.4, 0.35), 0.8),
  clic: () => ajoute(force(frappe('k1', 0.012, 420, 3600, 1.2, 'bande'), 1.2), decale(force(frappe('k2', 0.012, 420, 2600, 1.2, 'bande'), 0.7), 0.075)),
  eclat: () => ajoute(...[84, 88, 91, 96].map((m, i) => decale(force(INSTRUMENTS.carillon(m), 0.32), i * 0.045))),
  bulle: () => { let ph = 0; return son(0.16, (t) => { ph += (480 + 900 * (t / 0.16) ** 2) / SR; return Math.sin(TAU * ph) * Math.sin(Math.PI * t / 0.16) ** 1.4 * 0.6; }); },
  neon: () => { const s = scie(100, 0), f = filtre(1.6), h = graine('ne'); let on = 1; return fin(son(0.34, (t, i) => { if (i % 960 === 0) on = t > 0.2 ? 1 : h() > 0.42 ? 1 : 0; return (f(s(), 1900).bande * 0.6 + (on ? 0 : 0)) * on * (t > 0.2 ? decrue(t - 0.2, 16) : 1); }), 0.02); },
  coupure: () => ajoute(force(glissando(190, 38, 9, 0.5, 7), 0.8), force(PERCUSSIONS.boisGrave(), 0.7), force(frappe('cp', 0.03, 180, 1800, 1, 'bande'), 0.7)),
  crayon: () => { const b = souffleBlanc('cr'), f = filtre(1.4); return son(0.34, (t) => f(b(), 3300 + 900 * Math.sin(TAU * 9 * t)).bande * (0.35 + 0.65 * Math.abs(Math.sin(TAU * 7 * t))) * Math.sin(Math.PI * t / 0.34) * 0.55); },
  tambour: () => ajoute(PERCUSSIONS.tambourParlant(), force(PERCUSSIONS.djembeClaque(), 0.4)),
  bois: () => force(INSTRUMENTS.balafon(79), 0.7),
  volet: () => volet(1),
  volets: () => rafale('vs', 9, 0.42, volet),
  volet_long: () => rafale('vl', 34, 0.85, volet),
  bloc: () => ajoute(force(glissando(210, 105, 32, 0.2, 17), 0.85), force(frappe('bl', 0.03, 150, 900, 0.9, 'bande'), 0.5)),
  craie: () => ajoute(force(craque('cq', 0.26, 260, 2500, 3600, 1.4), 0.6), force(frappe('cr1', 0.02, 260, 2000, 1.4, 'bande'), 0.9), decale(force(frappe('cr2', 0.02, 260, 2300, 1.4, 'bande'), 0.7), 0.14)),
  dechire: () => ajoute(force(craque('de1', 0.62, 1500, 1500, 5200, 0.7), 1.1), force(balaye('de2', 0.5, 900, 5200, 0.8, 0.3), 0.5)),
  impact: () => ajoute(force(glissando(118, 31, 11, 1.1, 3.4).map((x) => Math.tanh(x * 2.2) * 0.8), 1), force(frappe('im', 0.5, 9, 420, 0.7, 'bas'), 0.8), force(frappe('im2', 0.03, 170, 2600, 0.8, 'bande'), 0.5)),
  aspire: () => { const b = souffleBlanc('as'), f = filtre(1.1), d = 0.55; return son(d, (t) => f(b(), 300 + 5200 * (t / d) ** 2.2).bande * (t / d) ** 2.6 * borne((d - t) / 0.006)); },
  obturateur: () => ajoute(force(frappe('ob1', 0.02, 260, 5200, 1.2, 'bande'), 1), decale(force(frappe('ob2', 0.045, 110, 3000, 1.4, 'bande'), 0.8), 0.05), decale(force(frappe('ob3', 0.02, 260, 4300, 1.2, 'bande'), 0.7), 0.105)),
  metal: () => ajoute(...[1, 2.76, 5.4, 8.93].map((r, i) => force(son(0.5, (t) => Math.sin(TAU * 612 * r * t) * decrue(t, 9 + i * 7)), 0.34 / (i + 1))), force(frappe('mt', 0.02, 240, 5200, 1, 'bande'), 0.6)),
  machine: () => ajoute(force(frappe('ma1', 0.03, 150, 1900, 1.8, 'bande'), 1), force(glissando(240, 150, 40, 0.05, 70), 0.5)),
  tampon: () => ajoute(force(glissando(160, 60, 26, 0.24, 14), 0.9), force(frappe('ta', 0.06, 60, 1500, 0.8, 'bande'), 0.7)),
  eponge: () => ajoute(force(balaye('e1', 0.36, 500, 1300, 0.9, 0.5), 0.8), decale(force(balaye('e2', 0.36, 1300, 520, 0.9, 0.5), 0.8), 0.3)),
};
// même force ressentie pour tous les bruitages : énergie des 40 ms les plus fortes, sans dépasser la crête
calibrer(EFFETS, (nom, o) => {
  const n = Math.round(0.04 * SR); let m = 1e-6, c = 1e-6;
  for (const x of o) c = Math.max(c, Math.abs(x));
  for (let i = 0; i < Math.max(1, o.length - n); i += n >> 1) { let s = 0; for (let j = i; j < Math.min(o.length, i + n); j++) s += o[j] * o[j]; m = Math.max(m, Math.sqrt(s / n)); }
  return force(o, Math.min(0.2 / m, 0.95 / c));
});
