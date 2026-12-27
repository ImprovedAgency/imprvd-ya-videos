// Point d'entrée des films construits sur de vraies images : window.IMPRVD_FILMS.
import catalogue from './catalogue.json';
import arretHeros from './arret-heros.js';
import collageVivant from './collage-vivant.js';
import enqueteDocumentaire from './enquete-documentaire.js';
import plancheContact from './planche-contact.js';
import galerieElegance from './galerie-elegance.js';
import pulsationCinema from './pulsation-cinema.js';
import { Film, FORMATS, peindre, sousTitres } from './commun.js';
import { Medias } from './socle.js';
import { MARGES } from '../styles/film.js';
import { dessinPropre } from '../styles/modeles.js';
import { installerPolices, police } from '../styles/polices.js';

export const STYLES = Object.fromEntries([collageVivant, pulsationCinema, arretHeros, enqueteDocumentaire, plancheContact, galerieElegance].map((s) => [s.id, s]));

const IMAGES = {}, attentes = [];
/** Un style sur mesure prend la place de celui dont il porte l'identifiant (scripts/style.mjs). */
export function adopter(style) {
  STYLES[style.id] = style;
  for (const [nom, source] of Object.entries(style.images || {})) { const im = new Image(); attentes.push(new Promise((ok) => { im.onload = im.onerror = ok; })); im.src = source; IMAGES[nom] = im; }
}
/** Ce que reçoit un dessin propre : les mêmes noms que dans les styles simples, plus media(nom, t) pour les plans filmés. */
function vue(film, s, style) {
  const { L, H, u, large } = film, [mh, md, mb, mg] = MARGES[film.d.format] || MARGES['9:16'];
  return { film, d: s, i: s.i, n: film.scenes.length, modele: s.modele, debut: s.debut, duree: s.fin - s.debut, L, H, u, large, haut: H > L * 1.4, pal: film.p, style, marque: film.d.marque || {},
    zone: { x: mg, y: mh, l: L - mg - md, h: H - mh - mb }, im: (nom) => IMAGES[nom] || null, media: (nom, t = 0) => film.image(nom, t) };
}

/** Prépare un film. `fiches` : médias déjà découpés en images ; `charger(id, nom, fiche)` renvoie une image. */
export function creer(donnees, fiches = {}, charger = async () => null) {
  const style = STYLES[donnees.style]; if (!style) throw new Error(`Style inconnu : ${donnees.style}`);
  const infos = catalogue.styles.find((s) => s.id === donnees.style), ambiances = style.ambiances || infos.ambiances, amb = ambiances[donnees.ambiance] || Object.values(ambiances)[0];
  const film = new Film(donnees, fiches, new Medias(fiches, charger), amb); style.preparer(film);
  film.sons.sort((a, b) => a.t - b.t);
  const propres = film.scenes.filter((s) => s.dessin).map((s) => ({ debut: s.debut, fin: s.fin, rendu: dessinPropre(style, s.dessin)(vue(film, s, style)) }));
  return { film, L: film.L, H: film.H, duree: film.duree, ips: film.ips, sons: film.sons, detourage: film.detourage || {}, bpm: infos.bpm || 100, scenes: film.scenes.map((s) => ({ modele: s.modele, debut: s.debut, fin: s.fin, monde: s.monde, passage: s.passage || null })), 
    dessiner: (ctx, t) => {
      const P = propres.findLast((x) => t >= x.debut - 1e-4 && t < x.fin - 1e-4); if (!P) return style.dessiner(ctx, film, t);
      return peindre(film, ctx, () => { ctx.save(); P.rendu(ctx, t - P.debut); ctx.restore(); sousTitres(ctx, film, t, { police: police('V Archivo', 800, { etendue: 'semi-condensed' }) }); });
    } };
}
if (typeof window !== 'undefined') window.IMPRVD_FILMS = { creer, adopter, catalogue, FORMATS, polices: () => Promise.all([installerPolices(), ...attentes]) };
