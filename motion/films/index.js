// Point d'entrée des films construits sur de vraies images : window.IMPRVD_FILMS.
import catalogue from './catalogue.json';
import arretHeros from './arret-heros.js';
import collageVivant from './collage-vivant.js';
import enqueteDocumentaire from './enquete-documentaire.js';
import plancheContact from './planche-contact.js';
import galerieElegance from './galerie-elegance.js';
import pulsationCinema from './pulsation-cinema.js';
import { Film, FORMATS } from './commun.js';
import { Medias } from './socle.js';
import { installerPolices } from '../styles/polices.js';

export const STYLES = Object.fromEntries([collageVivant, pulsationCinema, arretHeros, enqueteDocumentaire, plancheContact, galerieElegance].map((s) => [s.id, s]));

/** Prépare un film. `fiches` : médias déjà découpés en images ; `charger(id, nom, fiche)` renvoie une image. */
export function creer(donnees, fiches = {}, charger = async () => null) {
  const style = STYLES[donnees.style]; if (!style) throw new Error(`Style inconnu : ${donnees.style}`);
  const infos = catalogue.styles.find((s) => s.id === donnees.style), amb = infos.ambiances[donnees.ambiance] || Object.values(infos.ambiances)[0];
  const film = new Film(donnees, fiches, new Medias(fiches, charger), amb); style.preparer(film);
  film.sons.sort((a, b) => a.t - b.t);
  return { film, L: film.L, H: film.H, duree: film.duree, ips: film.ips, sons: film.sons, detourage: film.detourage || {}, bpm: infos.bpm || 100, scenes: film.scenes.map((s) => ({ modele: s.modele, debut: s.debut, fin: s.fin, monde: s.monde, passage: s.passage || null })), dessiner: (ctx, t) => style.dessiner(ctx, film, t) };
}
if (typeof window !== 'undefined') window.IMPRVD_FILMS = { creer, catalogue, FORMATS, polices: installerPolices };
