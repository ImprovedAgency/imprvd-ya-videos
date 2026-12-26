// Composition du texte sur canvas : typographie française, coupe équilibrée, taille ajustée à la place disponible.
import { borne } from './noyau.js';

const FIN = '\u00a0';
/** Apostrophes et guillemets français, espaces insécables, milliers. */
export function typo(texte) {
  return String(texte ?? '')
    .replace(/'/g, '’')
    .replace(/"([^"]*)"/g, `«${FIN}$1${FIN}»`)
    .replace(/\s*([:;?!»])/g, (m, s, i, tout) => (/[\d]/.test(tout[i - 1] || '') && s === ':' && /\d/.test(tout[i + 1] || '') ? s : /[?!]/.test(tout[i - 1] || '') ? s : `${FIN}${s}`))
    .replace(/(https?):?\u00a0?:?\/\//g, '$1://')
    .replace(/«\s*/g, `«${FIN}`)
    .replace(/(\d) (?=\d{3}(?!\d))/g, `$1${FIN}`)
    .replace(/(\d) (?=(?:h|min|s|%|€|F|FCFA|XAF|km|m|cm|kg|g|l|ans?|jours?|mois)(?![\p{L}\d]))/gu, `$1${FIN}`)
    .trim();
}
export const milliers = (n, decimales = 0) => {
  const [e, d] = Math.abs(n).toFixed(decimales).split('.');
  return `${n < 0 ? '−' : ''}${e.replace(/\B(?=(\d{3})+(?!\d))/g, FIN)}${d ? `,${d}` : ''}`;
};
export const cle = (m) => String(m).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');

/** Mots mis en valeur : un accent peut compter plusieurs mots, un mot peut porter une espace insécable (« 10 h »). */
export const motsVises = (accents = []) => new Set(accents.flatMap((a) => String(a).split(/\s+/)).map(cle).filter(Boolean));
export const estAccent = (mot, cibles) => String(mot).split(FIN).map(cle).some((m) => m && cibles.has(m));

let toile = null;
export function pinceau() {
  if (!toile) { toile = document.createElement('canvas').getContext('2d'); }
  return toile;
}
export function regler(ctx, police, taille, inter = 0) {
  ctx.font = police(taille);
  ctx.letterSpacing = `${(inter * taille).toFixed(2)}px`;
}
export function largeurDe(texte, police, taille, inter = 0) {
  const c = pinceau();
  regler(c, police, taille, inter);
  return Math.max(0, c.measureText(texte).width - inter * taille);
}

function couper(mots, larg, espace, maxi) {
  const lignes = [];
  let ligne = [], l = 0;
  mots.forEach((m, i) => {
    if (m === null) { lignes.push(ligne); ligne = []; l = 0; return; }
    const ajout = (ligne.length ? espace : 0) + larg[i];
    if (ligne.length && l + ajout > maxi + 0.5) { lignes.push(ligne); ligne = [i]; l = larg[i]; } else { ligne.push(i); l += ajout; }
  });
  lignes.push(ligne);
  return lignes.filter((x) => x.length);
}

/**
 * Compose un texte dans un rectangle. Renvoie { taille, l, h, lignes: [{ mots, l, y }], mots }.
 * Chaque mot connaît sa position : un style l'anime comme il veut. Un retour à la ligne (\n) est respecté.
 */
export function composer(texte, { police, largeur, hauteur = Infinity, max = 200, min = 18, interligne = 1.06, inter = 0, accents = [], majuscules = false, lignesMax = 99, equilibre = true, espace: ecartMots = 1, policeFine = null }) {
  let propre = typo(texte);
  if (majuscules) propre = propre.toLocaleUpperCase('fr');
  const cibles = motsVises(accents);
  const mots = propre.split('\n').flatMap((l, i) => [...(i ? [null] : []), ...l.split(/ +/).filter(Boolean)]);
  // mesuré une fois à 100 px puis mis à l'échelle : la recherche de taille ne coûte rien
  const fine = policeFine && mots.some((m) => m && estAccent(m, cibles)) ? policeFine : null, policeDe = (m) => (fine && !estAccent(m, cibles) ? fine : police);
  const l100 = mots.map((m) => (m === null ? 0 : largeurDe(m, policeDe(m), 100, inter)));
  const e100 = (largeurDe('a b', police, 100, inter) - largeurDe('ab', police, 100, inter)) * ecartMots;
  const essai = (taille) => {
    const k = taille / 100, larg = l100.map((x) => x * k), espace = e100 * k;
    if (Math.max(0, ...larg) > largeur) return null;
    const lignes = couper(mots, larg, espace, largeur);
    const h = taille * interligne * (lignes.length - 1) + taille;
    return h <= hauteur && lignes.length <= lignesMax ? { larg, espace, lignes, h } : null;
  };
  let bas = min, haut = max, garde = essai(max);
  let taille = max;
  if (!garde) {
    for (let i = 0; i < 18; i++) { const m = (bas + haut) / 2, r = essai(m); if (r) { bas = m; garde = r; taille = m; } else haut = m; }
  }
  let force = false;
  if (!garde) {
    // même à la taille minimale, ça ne tient pas : on réduit encore plutôt que de couper un mot
    force = true;
    const k = Math.min(1, largeur / Math.max(1, Math.max(...l100) * (min / 100)));
    taille = min * k;
    const larg = l100.map((x) => x * taille / 100);
    garde = { larg, espace: e100 * taille / 100, lignes: couper(mots, larg, e100 * taille / 100, largeur) };
  }
  const long = (ligne) => ligne.reduce((s, i) => s + garde.larg[i], 0) + garde.espace * (ligne.length - 1);
  if (equilibre && garde.lignes.length > 1 && !mots.includes(null)) {
    // la plus petite largeur qui garde le même nombre de lignes : des lignes de longueurs voisines
    let a = Math.max(...garde.larg), b = largeur;
    for (let i = 0; i < 12; i++) { const m = (a + b) / 2; if (couper(mots, garde.larg, garde.espace, m).length <= garde.lignes.length) b = m; else a = m; }
    garde.lignes = couper(mots, garde.larg, garde.espace, b + 0.5);
  }
  let rang = 0;
  const lignes = garde.lignes.map((ligne, j) => {
    let x = 0;
    const m = ligne.map((i) => {
      const mot = { texte: mots[i], x, l: garde.larg[i], ligne: j, i: rang++, accent: estAccent(mots[i], cibles), police: policeDe(mots[i]) };
      x += garde.larg[i] + garde.espace;
      return mot;
    });
    return { mots: m, l: long(ligne), y: taille * interligne * j, texte: ligne.map((i) => mots[i]).join(' ') };
  });
  const h = taille * interligne * (lignes.length - 1) + taille;
  return { taille, inter, police, interligne, lignes, mots: lignes.flatMap((l) => l.mots), l: Math.max(1, ...lignes.map((l) => l.l)), h, force, espace: garde.espace };
}

/** Position de la ligne de base dans la hauteur d'une ligne (proportion de la taille). */
export const BASE = 0.8;

/**
 * Dessine un bloc. `parMot(ctx, mot, x, y, taille)` dessine un mot (x à gauche, y ligne de base) ; par défaut, il le remplit.
 * align : 0 gauche, 0.5 centre, 1 droite ; x est le point d'alignement, y le haut du bloc.
 */
export function ecrire(ctx, bloc, x, y, align = 0, parMot = null) {
  regler(ctx, bloc.police, bloc.taille, bloc.inter);
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
  for (const ligne of bloc.lignes) {
    const gx = x - ligne.l * align, by = y + ligne.y + bloc.taille * BASE;
    for (const mot of ligne.mots) {
      if (parMot) parMot(ctx, mot, gx + mot.x, by, bloc.taille, ligne);
      else ctx.fillText(mot.texte, gx + mot.x, by);
    }
  }
}

/** Lettres d'un mot avec leur position (crénage compris). */
export function lettres(texte, police, taille, inter = 0) {
  const c = pinceau();
  regler(c, police, taille, inter);
  const res = [];
  let passe = '';
  for (const ch of texte) {
    const avant = passe ? c.measureText(passe).width : 0;
    passe += ch;
    res.push({ c: ch, x: avant, l: c.measureText(passe).width - avant });
  }
  return res;
}

/** Une seule ligne dont la taille s'adapte à la largeur. */
export function tailleLigne(texte, police, largeur, max, inter = 0) {
  const l = largeurDe(texte, police, 100, inter);
  return borne((largeur / Math.max(l, 1)) * 100, 1, max);
}
