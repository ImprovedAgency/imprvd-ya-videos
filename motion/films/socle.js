// Socle des grands styles : ressorts, médias filmés, repérage des mots prononcés, cadrage de la personne.
import { borne, courbes, mele, prog } from '../styles/noyau.js';
import { cle, motsVises } from '../styles/texte.js';

/** Ressort amorti de 0 à 1 : dépasse, revient, se pose. t en secondes depuis le départ. */
export function ressort(t, { f = 2.6, z = 0.5 } = {}) {
  if (t <= 0) return 0;
  const w = 2 * Math.PI * f, a = z * w, wd = w * Math.sqrt(1 - z * z);
  return 1 - Math.exp(-a * t) * (Math.cos(wd * t) + (a / wd) * Math.sin(wd * t));
}
/** Même ressort, mais qui part vite d'une petite taille : pour coller un papier. */
export const plaquer = (t, o) => (t <= 0 ? 0 : mele(0.18, 1, ressort(t, { f: 3.1, z: 0.42, ...o })));
/** Sortie nette vers 0 à l'instant `a`. */
export const sortir = (t, a, d = 0.22) => 1 - prog(t, a, d, courbes.entree3);
/** Petit battement qui s'éteint après l'instant a. */
export const secousse = (t, a, f = 9, d = 0.4) => (t < a ? 0 : Math.sin((t - a) * f * 6.283) * Math.exp(-(t - a) / (d * 0.35)));
/** Le papier est animé image par image : il change de pose n fois par seconde. */
export const pose = (t, g, n = 7) => { const k = Math.floor(t * n + 1e-6); let h = 2166136261; const s = `${g}|${k}`; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return ((h >>> 0) / 4294967295) * 2 - 1; };

/** Médias d'un film. `charger(id, nom)` renvoie une promesse d'image ; le reste est tenu en mémoire. */
export class Medias {
  constructor(fiches, charger, garde = 40) { this.fiches = fiches; this.charger = charger; this.garde = garde; this.images = new Map(); this.manques = new Set(); }

  static nom(fiche, genre, i) { return fiche.photo ? (genre === 'p' ? 'p00001.webp' : genre === 'c' ? 'c00001.webp' : fiche.nom || 'f00001.jpg') : `${genre}${String(i).padStart(5, '0')}.${genre === 'f' ? 'jpg' : 'webp'}`; }

  /** Image d'un média à l'instant t (secondes depuis son début). genre : f plein cadre, p personne détourée, c contour, plaque. */
  lire(id, t = 0, genre = 'f') {
    const F = this.fiches[id]; if (!F) return null;
    const nom = genre === 'plaque' ? F.plaque : Medias.nom(F, genre, borne(Math.round(t * F.ips) + 1, 1, F.n));
    if (!nom) return null;
    const k = `${id}/${nom}`, im = this.images.get(k);
    if (im) { this.images.delete(k); this.images.set(k, im); return im; }
    this.manques.add(k); return null;
  }

  /** Charge ce qui a manqué au dernier dessin. Renvoie vrai s'il faut redessiner. */
  async completer() {
    const l = [...this.manques]; this.manques.clear();
    if (!l.length) return false;
    await Promise.all(l.map(async (k) => { const i = k.indexOf('/'); this.images.set(k, await this.charger(k.slice(0, i), k.slice(i + 1), this.fiches[k.slice(0, i)])); }));
    for (const [k, im] of this.images) { if (this.images.size <= this.garde || l.includes(k)) break; if (!this.fiches[k.slice(0, k.indexOf('/'))].photo && !k.endsWith('plaque.jpg')) { im.close?.(); this.images.delete(k); } else { this.images.delete(k); this.images.set(k, im); if ([...this.images.keys()].every((x) => this.fiches[x.slice(0, x.indexOf('/'))].photo || x.endsWith('plaque.jpg'))) break; } }
    return true;
  }
}

/** Instant où un texte est prononcé, cherché dans la transcription entre a et b ; sinon null. Les petits mots ne suffisent pas. */
export function prononce(mots, texte, a = -1, b = Infinity, mini = 1.35) {
  const voulu = decouper(texte); if (!mots?.length || !voulu.length) return null;
  const dits = mots.flatMap((m) => decouper(m.w).map((k) => ({ k, s: m.s })));
  const poids = (m) => (/^\d/.test(m) ? 1.4 : m.length > 3 ? 1 + m.length * 0.1 : 0.3);
  let meilleur = null, note = 0;
  dits.forEach((d, i) => {
    if (d.s < a - 0.3 || d.s > b) return;
    let n = 0, j = i;
    for (const v of voulu.slice(0, 6)) { let p = j; while (p < Math.min(dits.length, j + 3) && dits[p].k !== v) p++; if (p < dits.length && dits[p].k === v) { n += poids(v) - (p - j) * 0.15; j = p + 1; } }
    if (voulu[0] !== d.k) n -= 0.7;
    if (n > note + 0.01) { note = n; meilleur = d.s; }
  });
  return note >= mini ? meilleur : null;
}
const decouper = (t) => String(t ?? '').replace(/\*/g, '').split(/[\s'’\-.,/]+/).map(cle).filter(Boolean);

/** Groupes de sous-titres : 3 mots ou 18 signes au plus, coupés aux silences et à la ponctuation. */
export function groupes(mots, max = 3, signes = 19) {
  const g = []; let c = [];
  const poser = () => { if (c.length) g.push(c); c = []; };
  (mots || []).forEach((m, i) => {
    const long = c.reduce((n, x) => n + x.w.length + 1, 0) + m.w.length;
    if (c.length && (c.length >= max || long > signes || m.s - c[c.length - 1].e > 0.45)) poser();
    c.push(m); if (/[.!?…,;:]$/.test(m.w)) poser();
  });
  poser();
  return g.map((l, i) => ({ mots: l, debut: l[0].s, fin: Math.min(g[i + 1]?.[0].s ?? Infinity, l[l.length - 1].e + 0.5) }));
}

/** Découpe une phrase en morceaux équilibrés, un accent seul sur son morceau si possible. */
export function morceaux(texte, accents = [], n = 0) {
  const mots = String(texte).replace(/ ([?!:;»])/g, '\u00a0$1').replace(/« /g, '«\u00a0').split(/ +/).filter(Boolean), total = mots.join(' ').length;
  const k = n || borne(Math.round(total / 13), 1, 4); if (mots.length <= 1 || k === 1) return [mots.join(' ')];
  const vise = motsVises(accents), nu = (m) => vise.has(cle(m));
  let mieux = null, cout = Infinity;
  const essayer = (i, l) => {
    if (l.length === k - 1) { const tout = [...l, mots.slice(i)]; if (!tout[tout.length - 1].length) return; const larg = tout.map((x) => x.join(' ').length), cible = total / k; let c = larg.reduce((s, x) => s + (x - cible) ** 2, 0) / cible; tout.forEach((x) => { const a = x.filter(nu).length; if (a && a < x.length && x.length > 3) c += 3; if (/^(de|du|des|le|la|les|un|une|et|à|au|en|sur|pour|par|vos|votre|nos|notre|d'|l')$/i.test(x[x.length - 1])) c += 9; }); if (c < cout) { cout = c; mieux = tout; } return; }
    for (let j = i + 1; j <= mots.length - (k - 1 - l.length); j++) essayer(j, [...l, mots.slice(i, j)]);
  };
  essayer(0, []);
  return mieux.map((x) => x.join(' '));
}

/**
 * Place la personne dans le cadre. Une seule position pour tout le film : elle ne saute pas quand le décor change.
 * Renvoie { k, x, y, tete: { haut, cx, l } } en pixels du film.
 */
export function cadrer(film, fiche, { hautTete = 0.38, serre = 1 } = {}) {
  const { L, H } = film, s = fiche.sujet, l = fiche.l, h = fiche.h, couvre = Math.max(L / l, H / h);
  const med = (i) => { const v = s.map((r) => r[i]).sort((a, b) => a - b); return v[v.length >> 1]; };
  if (!s) return { k: couvre, x: (L - l * couvre) / 2, y: (H - h * couvre) / 2, tete: { haut: H * 0.35, cx: L / 2, l: L * 0.2 }, libre: H * 0.32, couvre };
  const haut = s.map((r) => r[0]).sort((a, b) => a - b)[Math.floor(s.length * 0.06)], cx = med(1), tl = med(2), g = med(3), d = med(4), bas = med(5);
  // de la place au-dessus de la tête : la personne descend et rapetisse au besoin, sans montrer un bord coupé
  const cible = H * hautTete, coupeG = g < 0.012, coupeD = d > 0.988;
  let k = couvre * serre;
  const mini = Math.max(coupeG && coupeD ? L / l : 0, couvre * 0.56);
  const corps = Math.max(0.3, Math.min(1, bas) - haut) * h; // du haut de la tête au bas visible
  if (H - corps * k < cible) k = Math.max(mini, (H - cible) / corps);
  else if (H - corps * k > cible * 1.1) k = Math.max(k, Math.min((H - cible) / corps, couvre * 1.5, (L * (film.large ? 0.2 : 0.4)) / (tl * l))); // cadrage serré : on se rapproche jusqu'à la bonne hauteur
  const milieu = film.large ? L * 0.5 : L * 0.5, axe = mele((g + d) / 2, cx, 0.6);
  let x = milieu - axe * l * k; if (coupeG) x = Math.min(x, 0); if (coupeD) x = Math.max(x, L - l * k);
  const y = H - Math.min(1, bas > 0.97 ? 1 : bas) * h * k + (bas > 0.97 ? 2 : 0);
  return { k, x, y, tete: { haut: y + haut * h * k, cx: x + cx * l * k, l: tl * l * k }, libre: y + haut * h * k, couvre };
}
