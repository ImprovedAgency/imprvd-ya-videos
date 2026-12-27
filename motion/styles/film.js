// Un film : des scènes qui se suivent dans un style. dessiner(ctx, t) peint l'image exacte de l'instant t.
import catalogue from './catalogue.json';
import { borne, contraste } from './noyau.js';
import { construire } from './modeles.js';
import { minutage, minuter } from './minutage.js';
import { toile } from './matieres.js';

export const FORMATS = { '9:16': [1080, 1920], '4:5': [1080, 1350], '1:1': [1080, 1080], '16:9': [1920, 1080] };
// Zone des textes : hors des boutons et légendes de TikTok, Reels et Shorts en vertical. haut, droite, bas, gauche.
export const MARGES = { '9:16': [250, 132, 470, 84], '4:5': [96, 84, 120, 84], '1:1': [84, 84, 96, 84], '16:9': [96, 130, 110, 130] };

/** Scènes où le texte est seul : le décor peut prendre une part de la largeur. */
export const TEXTE_SEUL = ['accroche', 'mot', 'chiffre', 'citation', 'fin'];
export function creerFilm(donnees, styles, images = {}) {
  const style = styles[donnees.style];
  if (!style) throw new Error(`Style inconnu : ${donnees.style}. Choix : ${Object.keys(styles).join(', ')}`);
  const format = donnees.format || '9:16', [L, H] = FORMATS[format], [mh, md, mb, mg] = MARGES[format];
  const fiche = catalogue.styles.find((s) => s.id === donnees.style), marque = donnees.marque || {};
  const palettes = style.ambiances;
  const pal = (donnees.ambiance || 'marque') === 'marque' && marque.couleurs ? { ...Object.values(palettes)[0], ...style.marque(marque.couleurs) } : palettes[donnees.ambiance] || Object.values(palettes)[0];
  const scenes = minuter(donnees.scenes || [], donnees.style);
  const film = {
    L, H, format, style, fiche, pal, marque, donnees, u: Math.min(L, H) / 1080, large: L > H, haut: H > L * 1.4,
    zone: { x: mg, y: mh, l: L - mg - md, h: H - mh - mb }, memoire: new Map(), scenes: [], duree: Math.max(0, ...scenes.map((s) => s.debut + s.duree)), tampons: [],
  };
  film.tampon = (i = 0) => { film.tampons[i] ??= toile(L, H); const c = film.tampons[i].getContext('2d'); c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; c.filter = 'none'; c.clearRect(0, 0, L, H); return c; };
  style.preparer?.(film);
  film.scenes = scenes.map((d, i) => {
    const S = { ...film, film, i, n: scenes.length, d, modele: d.modele, debut: d.debut, duree: d.duree, tenue: d.tenue || 0, T: minutage(d, d.duree), im: (nom) => (nom ? images[nom] : null), zone: style.zone ? style.zone(film, d.modele) : film.zone, cle: `${donnees.style}${i}` };
    S.rendu = construire(S);
    return S;
  });
  /** Une scène seule, à l'instant t compté depuis son début. */
  film.scene = (ctx, i, t, { sansFond = false } = {}) => {
    const S = film.scenes[i];
    ctx.save(); style.camera?.(ctx, S, t);
    ctx.save();
    if (S.d.transparent) { if (S.d.voile !== false) { ctx.fillStyle = 'rgba(0,0,0,.38)'; ctx.fillRect(0, 0, L, H); } } else if (!sansFond) style.fond(ctx, S, t);
    ctx.restore(); ctx.save();
    if (style.matiere) style.matiere(ctx, S, t, (c) => S.rendu(c, t)); else S.rendu(ctx, t);
    ctx.restore();
    if (style.dessus && !sansFond) { ctx.save(); style.dessus(ctx, S, t); ctx.restore(); }
    ctx.restore();
  };
  film.dessiner = (ctx, t) => {
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, L, H);
    let i = -1;
    film.scenes.forEach((S, k) => { if (t >= S.debut - 1e-6 && t < S.debut + S.duree + S.tenue - 1e-6) i = k; });
    if (i < 0 && film.scenes.length && Math.abs(t - film.duree) < 0.05) i = film.scenes.length - 1; // toute dernière image
    if (i >= 0) {
      const S = film.scenes[i], P = film.scenes[i - 1], local = t - S.debut, tr = style.transition, dt = tr ? (typeof tr.duree === 'function' ? tr.duree(S) : tr.duree) : 0;
      const suit = P && !S.d.transparent && !P.d.transparent && Math.abs(P.debut + P.duree - S.debut) < 0.02;
      if (suit && dt && local < dt) {
        tr.dessiner(ctx, (c) => film.scene(c, i - 1, P.duree + local), (c) => film.scene(c, i, local), borne(local / dt), S, t);
      } else film.scene(ctx, i, local);
      style.surcouche?.(ctx, film, t, S);
    }
    ctx.restore();
  };
  /** Ce qu'une machine peut dire du texte avant de regarder les images. */
  film.controles = () => {
    const pb = [];
    if (contraste(pal.fond, pal.texte) < 4.5) pb.push({ gravite: 'attention', probleme: 'texte peu contrasté sur le fond', correction: 'choisir une autre ambiance' });
    return pb;
  };
  return film;
}
