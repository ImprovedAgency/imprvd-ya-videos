// Quand les choses arrivent dans une scène. Partagé par le dessin et par les bruitages : ils tombent ensemble.
import catalogue from './catalogue.json';
import { borne } from './noyau.js';

export const mots = (x) => (x == null ? 0 : typeof x === 'object' ? Object.entries(x).reduce((s, [k, v]) => s + (['heure', 'de', 'fichier'].includes(k) ? 0 : mots(v)), 0) : String(x).split(/\s+/).filter(Boolean).length);

/** Durée conseillée d'une scène : le temps de lire, arrondi aux temps de la musique du style. */
export function dureeScene(scene, style) {
  const m = catalogue.modeles[scene.modele], s = catalogue.styles.find((x) => x.id === style);
  const lus = m.lus.reduce((n, champ) => n + mots(scene[champ]), 0);
  const brut = Math.max(m.duree, catalogue.lecture.base + catalogue.lecture.par_mot * lus + (s?.lenteur ?? 0));
  const temps = (60 / (s?.bpm ?? 100)) * 2;
  return Math.round(Math.ceil(brut / temps - 0.15) * temps * 1000) / 1000;
}

/** Donne un début et une durée à chaque scène qui n'en a pas. */
export function minuter(scenes, style) {
  let t = 0;
  return scenes.map((s) => { const debut = s.debut ?? t, duree = s.duree ?? dureeScene(s, style); t = debut + duree; return { ...s, debut, duree }; });
}

/** Instants d'arrivée des éléments d'une scène de durée d. */
export function minutage(scene, d) {
  const elements = scene.modele === 'message' ? scene.messages : scene.modele === 'comparaison' ? [1, 1] : scene.modele === 'ecran' ? scene.lignes : scene.elements;
  const n = Math.max(1, (elements || []).length);
  const depart = scene.titre || scene.texte ? 0.55 : 0.2;
  const pas = scene.modele === 'message' ? Math.min(1.15, (d * 0.62) / n) : borne((d * 0.5 - depart) / n, 0.12, 0.62);
  return {
    mot: (i, total = 6) => 0.08 + i * Math.min(0.13, (d * 0.32) / Math.max(1, total)),
    rang: Array.from({ length: n }, (_, i) => depart + i * pas),
    compte: [0.25, 0.25 + Math.min(1.7, d * 0.5)],
    legende: Math.min(1.1, d * 0.3),
    suite: [0.1, Math.min(0.75, d * 0.2), Math.min(1.25, d * 0.33)],
  };
}
