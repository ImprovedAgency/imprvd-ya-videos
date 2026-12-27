// Les modèles de scène : la même vidéo peut être rendue dans tous les styles.
// Ici, seulement la mise en page et le minutage. Le style dessine chaque élément avec sa « trousse ».
import { composer, ecrire, estAccent, largeurDe, motsVises, typo } from './texte.js';
import { prog } from './noyau.js';

/** Zone utile rognée : gauche, haut, droite, bas en pixels du film. */
export const rogner = (z, g, h, d, b) => rect(z.x + g, z.y + h, z.l - g - d, z.h - h - b);
export const rect = (x, y, l, h) => ({ x, y, l, h, cx: x + l / 2, cy: y + h / 2 });

/** Partage la zone utile : un titre et un corps, l'un au-dessus de l'autre, ou côte à côte en horizontal. */
export function partager(S, partTitre = 0.24, { force = false } = {}) {
  const { x, y, l, h } = S.zone;
  if (!S.d.titre && !S.d.texte && !force) return { titre: null, corps: rect(x, y, l, h) };
  if (S.large) return { titre: rect(x, y, l * 0.4, h), corps: rect(x + l * 0.46, y, l * 0.54, h) };
  return { titre: rect(x, y, l, h * partTitre), corps: rect(x, y + h * (partTitre + 0.04), l, h * (0.96 - partTitre)) };
}

export const MODELES = {
  accroche(S) {
    const { x, y, l, h } = S.zone, t = S.style.trousse;
    const fait = t.titre(S, S.d.texte, rect(x, y + h * 0.08, l, h * 0.8), { grand: true, geant: S.modele === 'mot', accents: S.d.accents, surtitre: S.d.surtitre });
    return fait;
  },
  mot(S) { return (S.style.scenes?.accroche || MODELES.accroche)({ ...S, d: { ...S.d, surtitre: S.d.legende } }); },

  liste(S) {
    const { titre, corps } = partager(S), k = S.style.trousse, els = S.d.elements || [], n = els.length;
    const ecart = corps.h * 0.03, hr = Math.min((corps.h - ecart * (n - 1)) / n, S.H * (S.large ? 0.16 : 0.115));
    const tot = hr * n + ecart * (n - 1), y0 = S.large ? corps.y + (corps.h - tot) / 2 : corps.y + Math.min((corps.h - tot) * 0.3, S.H * 0.05);
    const T = titre && k.titre(S, S.d.titre, titre, { accents: S.d.accents, bas: !S.large, milieu: S.large });
    const rangs = els.map((e, i) => k.rangee(S, i, rect(corps.x, y0 + i * (hr + ecart), corps.l, hr), String(e), n, S.modele === 'etapes'));
    return (c, t) => { T?.(c, t); rangs.forEach((r, i) => { const q = t - S.T.rang[i]; if (q > 0) r(c, q); }); };
  },
  etapes(S) { return MODELES.liste(S); },

  comparaison(S) {
    const { titre, corps } = partager(S, 0.18), k = S.style.trousse, versObjet = (v) => (v && typeof v === 'object' ? v : { titre: '', texte: String(v ?? '') });
    const cotes = [versObjet(S.d.avant), versObjet(S.d.apres)], e = corps.h * 0.05;
    const T = titre && k.titre(S, S.d.titre, titre, { accents: S.d.accents, bas: !S.large, milieu: S.large });
    const hp = Math.min((corps.h - e) / 2, S.H * (S.large ? 0.4 : 0.26));
    const p = cotes.map((v, i) => k.panneau(S, i, rect(corps.x, corps.y + i * (hp + e) + (S.large ? (corps.h - hp * 2 - e) / 2 : 0), corps.l, hp), v));
    return (c, t) => { T?.(c, t); p.forEach((r, i) => { const q = t - (i ? S.duree * 0.36 : S.T.rang[0]); if (q > 0) r(c, q); }); };
  },

  message(S) {
    const { titre, corps } = partager(S, 0.16), k = S.style.trousse;
    const ms = (S.d.messages || []).map((m, i) => (typeof m === 'string' ? { de: i % 2 ? 'nous' : 'client', texte: m } : m));
    const T = titre && k.titre(S, S.d.titre, titre, { accents: S.d.accents, bas: !S.large, milieu: S.large });
    const police = k.policeBulle || S.style.polices.texte, lMax = corps.l * 0.8, max = Math.min(S.H * 0.03, 50 * S.u) * (S.large ? 1.15 : 1.12) * (k.echelleBulle || 1);
    let taille = max, blocs;
    const e = taille * 0.75, marge = taille * 0.9;
    do {
      blocs = ms.map((m) => composer(m.texte, { police, largeur: lMax - marge * 2, max: taille, min: taille, interligne: 1.24 }));
      taille *= 0.94;
    } while (blocs.reduce((s, b) => s + b.h + marge * 1.7 + e, 0) > corps.h && taille > 14);
    const hauteurs = blocs.map((b) => b.h + marge * 1.7), tot = hauteurs.reduce((s, h) => s + h + e, -e);
    let y = corps.y + Math.max(0, (corps.h - tot) * (S.large ? 0.5 : 0.3));
    const bulles = ms.map((m, i) => { const l = Math.min(lMax, Math.max(blocs[i].l + marge * 2, corps.l * 0.3)), droite = m.de === 'nous', r = rect(droite ? corps.x + corps.l - l : corps.x, y, l, hauteurs[i]); y += hauteurs[i] + e; return k.bulle(S, i, r, m, blocs[i], droite, marge); });
    return (c, t) => { T?.(c, t); bulles.forEach((b, i) => { const q = t - S.T.rang[i]; if (q > 0) b(c, q); }); };
  },

  ecran(S) {
    const { x, y, l, h } = S.zone, k = S.style.trousse, d = { image: S.im(S.d.image), titre: S.d.titre_ecran || '', lignes: S.d.lignes || [], bouton: S.d.bouton || '' };
    const T = S.d.texte && k.titre(S, S.d.texte, S.large ? rect(x, y, l * 0.5, h) : rect(x, y, l, h * 0.25), { accents: S.d.accents, bas: false, milieu: S.large });
    const zone = S.large ? rect(x + l * 0.58, S.H * 0.05, l * 0.36, S.H * 0.9) : rect(x + l * 0.08, y + h * (S.d.texte ? 0.3 : 0.04), l * 0.84, S.haut ? S.H * 0.55 : h * (S.d.texte ? 0.7 : 0.92));
    const tel = k.telephone(S, zone, d);
    return (c, t) => { tel(c, t); T?.(c, t); };
  },

  image(S) {
    const { x, y, l, h } = S.zone, k = S.style.trousse, im = S.im(S.d.fichier);
    const z = S.large ? rect(x, y, l * 0.62, h) : rect(x - l * 0.02, y, l * 1.04, h * (S.d.legende ? 0.74 : 0.95));
    const p = k.photo(S, z, im);
    const T = S.d.legende && k.titre(S, S.d.legende, S.large ? rect(x + l * 0.67, y, l * 0.33, h) : rect(x, y + h * 0.79, l, h * 0.21), { accents: S.d.accents, milieu: S.large, petit: true });
    return (c, t) => { p(c, t); if (T && t > 0.3) T(c, t - 0.3); };
  },

  citation(S) {
    const { x, y, l, h } = S.zone, k = S.style.trousse;
    const T = k.titre(S, `« ${S.d.texte} »`, rect(x, y + h * 0.1, l, h * 0.62), { accents: S.d.accents, milieu: true, cite: true });
    const A = S.d.auteur && k.titre(S, S.d.auteur, rect(x, y + h * 0.77, l, h * 0.1), { petit: true });
    return (c, t) => { T(c, t); if (A && t > 0.8) A(c, t - 0.8); };
  },

  chiffre(S) { return MODELES.accroche({ ...S, d: { ...S.d, texte: `${S.d.prefixe || ''} ${S.d.valeur} ${S.d.suffixe || ''}`.trim(), surtitre: S.d.legende } }); },
  fin(S) { return MODELES.accroche(S); },
};

/** Bloc justifié : chaque ligne occupe toute la largeur, donc chaque ligne a sa propre taille. */
export function justifier(texte, { police, largeur, hauteur, max = 600, inter = -0.03, interligne = 0.86, accents = [], majuscules = true, lignesMax = 7, espace = 1 }) {
  let propre = typo(texte); if (majuscules) propre = propre.toLocaleUpperCase('fr');
  const mots = propre.split(/\s*\n\s*| +/).filter(Boolean), cibles = motsVises(accents);
  const l100 = mots.map((m) => largeurDe(m, police, 100, inter)), e100 = (largeurDe('A B', police, 100, inter) - largeurDe('AB', police, 100, inter)) * espace;
  let mieux = null;
  for (let k = 1; k <= Math.min(mots.length, lignesMax); k++) {
    // coupe en k lignes de longueurs voisines
    let a = Math.max(...l100), b = l100.reduce((s, x) => s + x + e100, 0), lignes = null;
    for (let i = 0; i < 16; i++) {
      const m = (a + b) / 2, res = [[]]; let l = 0;
      l100.forEach((x, j) => { if (res.at(-1).length && l + e100 + x > m) { res.push([j]); l = x; } else { l += (res.at(-1).length ? e100 : 0) + x; res.at(-1).push(j); } });
      if (res.length <= k) { b = m; lignes = res; } else a = m;
    }
    if (!lignes) continue;
    const tailles = lignes.map((li) => Math.min(max, (largeur / (li.reduce((s, j) => s + l100[j], 0) + e100 * (li.length - 1))) * 100));
    const h = tailles.reduce((s, t) => s + t * interligne, 0), f = Math.min(1, hauteur / h), note = Math.min(h, hauteur) * f * f;
    if (!mieux || note > mieux.note) mieux = { note, lignes, tailles: tailles.map((t) => t * f), h: h * f };
  }
  let y = 0, rang = 0;
  const lignes = mieux.lignes.map((li, i) => {
    const taille = mieux.tailles[i], k = taille / 100; let x = 0;
    const m = li.map((j) => { const mot = { texte: mots[j], x, l: l100[j] * k, i: rang++, ligne: i, accent: estAccent(mots[j], cibles) }; x += l100[j] * k + e100 * k; return mot; });
    const ligne = { mots: m, taille, y, h: taille * interligne, base: y + taille * (interligne / 2 + 0.355), l: x - e100 * k, texte: li.map((j) => mots[j]).join(' ') };
    y += taille * interligne; return ligne;
  });
  return { lignes, h: y, police, inter };
}

/** Le dessin que cite une scène (« dessin: moto »), écrit dans le style sur mesure du film. */
export function dessinPropre(style, nom) {
  const f = style.dessins?.[nom]; if (f) return f;
  throw new Error(`Dessin « ${nom} » absent du style. Disponibles : ${Object.keys(style.dessins || {}).join(', ') || 'aucun, il s\'écrit dans style.js, sous « dessins »'}.`);
}
export function construire(S) {
  if (S.d.dessin) return dessinPropre(S.style, S.d.dessin)(S);
  const propres = S.style.scenes || {};
  const faire = propres[S.modele] || (S.modele === 'etapes' && propres.liste) || MODELES[S.modele];
  if (!faire) throw new Error(`Modèle de scène inconnu : ${S.modele}`);
  return faire(S);
}

/** Valeur affichée pendant un compteur : garde les décimales et le texte autour du nombre. */
export function lireNombre(v) {
  if (typeof v === 'number') return { n: v, dec: Number.isInteger(v) ? 0 : (String(v).split('.')[1] || '').length, avant: '', apres: '' };
  const m = String(v).match(/^(\D*)([\d\s\u00a0\u202f.,]*\d)(.*)$/s);
  if (!m) return null;
  const brut = m[2].replace(/[\s\u00a0\u202f]/g, ''), dec = /[.,]\d{1,2}$/.test(brut) && !/^\d{1,3}([.,]\d{3})+$/.test(brut) ? brut.split(/[.,]/).pop().length : 0;
  const n = dec ? parseFloat(brut.replace(',', '.')) : parseInt(brut.replace(/[.,]/g, ''), 10);
  return { n, dec, avant: m[1], apres: m[3] };
}

/** Contenu d'une fin : phrase, action, contact, marque. */
export function contenuFin(S) {
  const m = S.marque || {}, c = m.contact || {};
  return { texte: S.d.texte || '', action: S.d.action || '', contact: S.d.contact ?? (c.whatsapp || c.telephone || ''), nom: m.nom && m.nom !== 'Neutre' ? m.nom : '', slogan: m.slogan || '', logo: S.im(S.d.logo || '_logo') };
}

export { composer, ecrire, prog };
