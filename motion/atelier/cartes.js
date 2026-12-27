// Le film vu comme une pile de scènes à remplir, et l'inverse. Le texte du film reste la référence : une scène par ligne.
// « comprendre » range aussi un texte ordinaire en scènes : elle découpe et déplace les mots de la personne, elle n'en ajoute pas.
import { LIEN, lire as lireFilme, plat } from './recette-film.js';
import { ecrire as ecrireRecette, lire as lireRecette } from '../styles/recette.js';

const PHRASE = ['texte', 'Phrase', { long: true }], IMAGE = ['media', 'Image', { image: true }];
/** Pour chaque scène : son nom, puis ses champs [clé, étiquette, { long, lignes, image, voulu }]. Le premier champ est toujours nécessaire, sauf mention. */
export const SIMPLES = {
  accroche: ['Phrase', [PHRASE, ['surtitre', 'Petite ligne au-dessus']]],
  mot: ['Mot géant', [['texte', 'Un ou deux mots'], ['legende', 'Petite ligne au-dessous']]],
  chiffre: ['Chiffre', [['valeur', 'Nombre'], ['suffixe', 'Unité'], ['legende', 'Ce qu\'il mesure']]],
  liste: ['Liste', [['titre', 'Titre'], ['elements', 'Un point par ligne', { lignes: true, voulu: true }]]],
  etapes: ['Étapes', [['titre', 'Titre'], ['elements', 'Une étape par ligne', { lignes: true, voulu: true }]]],
  comparaison: ['Avant et après', [['titre', 'Titre'], ['avant', 'Avant', { long: true, voulu: true }], ['apres', 'Après', { long: true, voulu: true }]]],
  message: ['Conversation', [['titre', 'Titre'], ['messages', 'Une bulle par ligne : le client, la réponse, le client…', { lignes: true, voulu: true }]]],
  ecran: ['Téléphone', [PHRASE, ['titre_ecran', 'Titre dans l\'écran'], ['lignes', 'Lignes dans l\'écran', { lignes: true }], ['bouton', 'Bouton']]],
  image: ['Photo', [['fichier', 'Photo', { image: true }], ['legende', 'Légende']]],
  citation: ['Citation', [['texte', 'Phrase réellement dite', { long: true }], ['auteur', 'Qui l\'a dite']]],
  fin: ['Fin', [PHRASE, ['action', 'Bouton'], ['contact', 'Téléphone, site ou adresse']]],
};
export const FILMES = {
  accroche: ['Première phrase', [PHRASE, IMAGE]],
  texte: ['Phrase', [PHRASE, ['legende', 'Petite ligne'], IMAGE]],
  chiffre: ['Chiffre', [['valeur', 'Nombre'], ['unite', 'Unité'], ['texte', 'Ce qu\'il mesure'], IMAGE]],
  citation: ['Citation', [['texte', 'Phrase réellement dite', { long: true }], ['auteur', 'Qui l\'a dite'], IMAGE]],
  lieu: ['Lieu', [['nom', 'Nom du lieu'], ['adresse', 'Adresse'], IMAGE]],
  personnage: ['Personne', [['titre', 'Nom'], ['texte', 'Fonction'], IMAGE]],
  fin: ['Fin', [PHRASE, ['action', 'Action à faire'], ['contact', 'Téléphone, site ou adresse']]],
};
export const fichesDe = (filme) => (filme ? FILMES : SIMPLES);
const net = (x) => String(x ?? '').replace(/\s*\|\s*/g, ' / ').replace(/\s+/g, ' ').trim(), enLignes = (x) => String(x ?? '').split('\n').map(net).filter(Boolean);

/** Une carte sans ses champs nécessaires est gardée à l'écran mais n'entre pas dans le film. */
export function complete(carte, filme) {
  if (carte.brut) return true;
  const champs = fichesDe(filme)[carte.modele][1], voulus = champs.filter(([, , o]) => o?.voulu); return (voulus.length ? voulus : [champs[0]]).every(([k]) => net(carte.v[k]));
}

// ---- texte vers cartes
const etoiler = (t, accents) => (accents || []).reduce((x, a) => (a && x.includes(a) ? x.replace(a, `*${a}*`) : x), String(t ?? ''));
function carteSimple(s) {
  const a = s.accents, v = {}; for (const [k] of SIMPLES[s.modele][1]) if (typeof s[k] === 'string' || typeof s[k] === 'number') v[k] = ['texte', 'titre', 'legende'].includes(k) ? etoiler(s[k], a) : String(s[k]);
  if (s.modele === 'chiffre') v.valeur = [s.prefixe, s.valeur].filter((x) => x != null && x !== '').join(' ');
  for (const k of ['elements', 'lignes']) if (s[k]) v[k] = s[k].join('\n');
  for (const k of ['avant', 'apres']) if (s[k]) v[k] = s[k].texte ?? String(s[k]);
  if (s.messages) v.messages = s.messages.map((m, i) => (m.de === (i % 2 ? 'nous' : 'client') ? m.texte : `${m.de} = ${m.texte}`)).join('\n');
  const plus = {}; if (s.duree) plus.duree = s.duree; if (s.modele === 'comparaison') plus.titres = [s.avant?.titre, s.apres?.titre];
  return { modele: s.modele, v, plus };
}
function carteFilmee(s) {
  if (!s || !FILMES[s.modele] || Object.values(s).some((x) => typeof x === 'object')) return null;
  const v = {}, plus = {}, connus = FILMES[s.modele][1].map(([k]) => k);
  for (const [k, x] of Object.entries(s)) if (k !== 'modele') (connus.includes(k) ? v : plus)[k] = String(x);
  return { modele: s.modele, v, plus };
}
const REGLAGE = /^\s*(titre|slogan|couleurs?|musique|bruitages|voix|sujet|objectif|public)\s*:\s*\S/i;

/** { marque, autres (réglages gardés tels quels), cartes } */
export function lireCartes(texte, filme, catalogue) {
  const lignes = String(texte).split(/\r?\n/), un = (re) => lignes.map((l) => l.match(re)?.[1]).find(Boolean)?.trim() || '';
  const marque = un(/^\s*(?:marque|entreprise)\s*:\s*(.+)$/i), contact = un(/^\s*(?:contact|whatsapp|site)\s*:\s*(.+)$/i), autres = lignes.filter((l) => REGLAGE.test(l)).map((l) => l.trim());
  let cartes;
  if (filme) {
    let nommee = false; // la première ligne « marque » est un réglage, les suivantes sont des scènes
    const vues = lignes.filter((l) => { const m = l.match(/^\s*([\p{L}\d_-]+)\s*:/u), k = m && plat(m[1]); if (k === 'marque' && !nommee) { nommee = true; return false; } return Boolean(catalogue.modeles[k]); });
    cartes = vues.map((l) => carteFilmee(lireFilme(catalogue, l).scenes?.[0]) || { modele: plat(l.match(/^\s*([^:]+)/)[1]), brut: l.trim(), v: {}, plus: {} });
  } else cartes = lireRecette(texte).film.scenes.map(carteSimple);
  const fin = cartes.findLast?.((c) => c.modele === 'fin') || cartes.find((c) => c.modele === 'fin');
  if (contact && fin && !fin.v.contact) fin.v.contact = contact; else if (contact && !fin) autres.push(`contact: ${contact}`);
  return { marque, autres, cartes };
}

// ---- cartes vers texte
function ligneSimple({ modele, v, plus }) {
  const c = (k) => net(v[k]), l = (k) => enLignes(v[k]), titres = plus.titres || [];
  const parts = {
    accroche: () => [c('texte'), c('surtitre')], mot: () => [c('texte'), c('legende')], liste: () => [c('titre'), ...l('elements')], etapes: () => [c('titre'), ...l('elements')],
    chiffre: () => (c('suffixe') ? [c('valeur'), c('suffixe'), c('legende')] : [c('valeur')]), comparaison: () => [...(c('titre') ? [c('titre')] : []), `${titres[0] || 'Avant'} = ${c('avant')}`, `${titres[1] || 'Après'} = ${c('apres')}`],
    message: () => [...(c('titre') ? [c('titre')] : []), ...l('messages').map((x, i) => (/^(client|nous)\s*=/i.test(x) ? x : `${i % 2 ? 'nous' : 'client'} = ${x.replace(/=/g, ':')}`))],
    ecran: () => [c('texte'), c('titre_ecran'), ...l('lignes'), c('bouton') && `[${c('bouton')}]`].filter((x, i) => x || i === 0), image: () => [c('fichier'), c('legende')], citation: () => [c('texte'), c('auteur')], fin: () => [c('texte'), c('action'), c('contact')],
  }[modele]();
  while (parts.length && !parts[parts.length - 1]) parts.pop();
  const sortie = [`${modele}: ${parts.join(' | ')}`]; if (modele === 'chiffre' && !c('suffixe') && c('legende')) sortie.push(`legende: ${c('legende')}`); if (plus.duree) sortie.push(`duree: ${plus.duree}`);
  return sortie.join('\n');
}
function ligneFilmee({ modele, v, plus, brut }, catalogue) {
  if (brut) return brut;
  const ordre = catalogue.modeles[modele].ordre, parts = []; let suivi = true;
  for (const k of ordre) { const x = net(v[k] ?? plus[k]); if (!x) suivi = false; else parts.push(suivi && !/^[A-Za-z]{2,14}\s*=/.test(x) ? x : `${k} = ${x}`); }
  for (const [k, x] of Object.entries({ ...plus, ...v })) if (!ordre.includes(k) && net(x)) parts.push(`${k} = ${net(x)}`);
  return `${modele}: ${parts.join(' | ')}`;
}
export function ecrireCartes({ marque, autres = [], cartes }, filme, catalogue) {
  return [net(marque) && `marque: ${net(marque)}`, ...autres, ...cartes.filter((c) => complete(c, filme)).map((c) => (filme ? ligneFilmee(c, catalogue) : ligneSimple(c)))].filter(Boolean).join('\n');
}

/** Changer de famille de style sans perdre ce qui est écrit. */
export function convertir(cartes, versFilme) {
  const sortie = [], ajouter = (modele, v) => { if (Object.values(v).some((x) => net(x))) sortie.push({ modele, v, plus: {} }); };
  for (const c of cartes) {
    const v = c.v, phrase = versFilme ? 'texte' : 'accroche'; if (c.brut) continue;
    if (c.modele === 'fin') ajouter('fin', { texte: v.texte, action: v.action, contact: v.contact });
    else if (c.modele === 'citation') ajouter('citation', { texte: v.texte, auteur: v.auteur });
    else if (c.modele === 'chiffre') ajouter('chiffre', versFilme ? { valeur: v.valeur, unite: v.suffixe, texte: v.legende } : { valeur: v.valeur, suffixe: v.unite, legende: v.texte });
    else if (c.modele === 'lieu') ajouter('accroche', { texte: v.nom, surtitre: v.adresse });
    else if (c.modele === 'comparaison') { ajouter(phrase, { texte: v.avant }); ajouter(phrase, { texte: v.apres }); }
    else if (v.elements || v.messages || v.lignes) { ajouter(phrase, { texte: v.titre || v.texte }); enLignes(v.elements || v.messages || v.lignes).forEach((x) => ajouter(phrase, { texte: x.replace(/^(client|nous)\s*=\s*/i, '') })); }
    else ajouter(phrase, versFilme ? { texte: v.texte || v.titre || v.legende } : { texte: v.texte || v.titre, surtitre: v.legende });
  }
  if (versFilme && sortie[0]?.modele === 'texte') { sortie[0].modele = 'accroche'; delete sortie[0].v.legende; }
  return sortie;
}

// ---- texte ordinaire vers cartes
const DEMANDE = /^(?:(?:tu peux|peux-tu|pouvez-vous|vous pouvez|est-ce que tu peux)\s+(?:me\s+)?)?(?:fais|fait|faire|faites|je veux|je voudrais|j'aimerais|cree|creer|creez|realise|realiser|realisez|fabrique|fabriquer|fabriquez|il me faut|il nous faut|on veut|nous voulons|j'ai besoin)\b.*\b(?:video|videos|film|clip|pub|publicite|spot|reel|reels|tiktok|montage|annonce)\b/;
const TELEPHONE = /(?:\+|\b00)?\d(?:[\s.\u00a0\u202f-]?\d){7,13}(?![\s.\u00a0\u202f-]?\d)(?!\s*(?:f\b|fcfa|francs?|xaf|€|eur|\$|%|m²|m2|km|kg))/i;
const UNITE = '(FCFA|F\\s?CFA|XAF|F|francs?|€|euros?|\\$|%|min|minutes?|heures?|h|jours?|semaines?|mois|ans?|années?|km|m²|m2|kg|clients?|places?|personnes?|chambres?|produits?)';
const NOMBRE = new RegExp(`^(.*?)(\\d{1,3}(?:[\\s\\u00a0\\u202f.]\\d{3})+|\\d+(?:[.,]\\d+)?)\\s?${UNITE}(?![\\p{L}\\d])(.*)$`, 'iu');
const mots = (x) => x.split(/\s+/).filter(Boolean).length, capitale = (x) => x.charAt(0).toLocaleUpperCase('fr') + x.slice(1);
const sansQueue = (x, re) => { let a; do { a = x; x = x.replace(re, '').trim(); } while (x !== a); return x; };
const LIAISON = /[\s,:;=–-]+$|\s(?:est|sont|coûte|coute|coûtent|coutent|à|a|au|de|en|pour|dure|faut)$/iu;

function chiffre(phrase) {
  const m = phrase.match(NOMBRE); if (!m || /\d/.test(m[1] + m[4])) return null;
  const avant = plat(m[1]); if (/(a partir de|moins de|plus de|jusqu'?a|environ|presque|entre)\s*$/.test(avant)) return null; // ces mots changent le sens du nombre
  if (/^h/i.test(m[3]) && /\b(a|des|vers|avant|apres|depuis)\s*$/.test(avant)) return null; // une heure de rendez-vous n'est pas une quantité
  const legende = [sansQueue(` ${m[1]}`, LIAISON).trim(), m[4].trim()].filter(Boolean).join(' ').replace(/^[\s,:;.–-]+|[\s,:;.–-]+$/g, ''); if (!legende) return null;
  return { valeur: m[2].replace(/[\s\u00a0\u202f]/g, '').replace(/\.(?=\d{3}$)/, ''), unite: m[3].trim(), legende: capitale(legende) };
}

/** Les phrases, dans l'ordre : lignes, puis phrases, puis morceaux des phrases longues. */
function phrases(texte) {
  return texte.replace(/[’‘]/g, '\'').split(/\n+/).map((l) => l.replace(/^\s*(?:[-•–*]|\d+[.)])\s+/, '').trim()).filter(Boolean)
    .flatMap((l) => l.replace(/([.!?…])\s+(?=[\p{Lu}\d«"])/gu, '$1\n').split('\n'))
    .flatMap((p) => { if (mots(p) <= 9) return [p]; const m = p.split(/\s*[,;]\s+/); return m.every((x) => mots(x) >= 2) ? m : [p]; })
    .map((p) => p.trim().replace(/([^.])\.$/, '$1').trim()).filter(Boolean);
}

export function deviner(texte, filme) {
  const contacts = [], suite = []; let appel = '', marque = '';
  for (let p of phrases(texte)) {
    const nom = p.match(/(?:s'appelle|nommée?|appelée?)\s+((?:\p{Lu}[\p{L}'-]*)(?:\s+\p{Lu}[\p{L}'-]*){0,2})/u) || p.match(/\b(chez\s+\p{Lu}[\p{L}'-]*(?:\s+\p{Lu}[\p{L}'-]*)?)/iu); if (nom && !marque) marque = capitale(nom[1]);
    p = p.replace(/^(?:bonjour|bonsoir|salut|hello|svp|stp|s'il (?:te|vous) pla[iî]t)\b[\s,!.]*/i, '').trim(); if (!p) continue;
    if (DEMANDE.test(plat(p))) { const m = p.match(/\b(?:pour|sur)\s+(.+)$/i); if (!m) continue; p = m[1]; }
    const vus = [...(p.match(LIEN) || []), ...(p.replace(LIEN, ' ').match(TELEPHONE) || [])];
    if (vus.length) {
      contacts.push(...vus.map((x) => x.trim())); let reste = p; vus.forEach((x) => { reste = reste.replace(x, ' '); });
      reste = sansQueue(reste.replace(/\s+/g, ' ').trim(), /[\s,:;=–-]+$|(?:^|\s)(?:au|le|la|les|sur|à|a|par|ou|et|numéro|numero|n°|tel|tél|téléphone|telephone|contact|site)$/iu).replace(/^[\s,:;=–-]+/, '');
      if (!reste) continue; if (mots(reste) <= 5) { appel ||= capitale(reste); continue; } p = reste;
    }
    suite.push(capitale(p));
  }
  const cartes = [], phrase = filme ? 'texte' : 'accroche', ajouter = (modele, v) => cartes.push({ modele, v, plus: {} }), courte = (p) => mots(p) <= 6 && !/[?!]$/.test(p) && !chiffre(p);
  for (let i = 0; i < suite.length; i++) {
    const p = suite[i], n = i > 0 && chiffre(p);
    if (!i) { ajouter('accroche', { texte: p }); continue; }
    if (n) { ajouter('chiffre', filme ? { valeur: n.valeur, unite: n.unite, texte: n.legende } : { valeur: n.valeur, suffixe: n.unite, legende: n.legende }); continue; }
    let j = i; while (!filme && j < suite.length && j - i < 5 && courte(suite[j])) j++;
    if (j - i >= 3) { ajouter('liste', { elements: suite.slice(i, j).join('\n') }); i = j - 1; } else if (!filme && mots(p) === 1) ajouter('mot', { texte: p }); else ajouter(phrase, { texte: p });
  }
  const contact = [...new Set(contacts)].slice(0, 2).join(' · ');
  if (contact || appel) ajouter('fin', { texte: appel || marque || 'Contactez-nous', contact }); else if (cartes.length > 2 && cartes[cartes.length - 1].modele === phrase) cartes[cartes.length - 1].modele = 'fin'; else ajouter('fin', {});
  return { marque, autres: [], cartes };
}

/** Un film déjà écrit (par une IA ou à la main) est repris tel quel ; un texte ordinaire est réparti en scènes. { texte, devine, ... } */
export function comprendre(brut, filme, catalogue) {
  let texte = String(brut).replace(/\r/g, '').trim(); const bloc = texte.match(/```[a-z]*\n([\s\S]*?)```/i); if (bloc) texte = bloc[1].trim();
  if (/^[[{]/.test(texte)) { try { texte = ecrireRecette(lireRecette(texte).film).trim(); } catch { /* du texte ordinaire qui commence par un crochet */ } }
  const scene = new RegExp(`^\\s*(?:[-*•]\\s+)?\\**(?:${[...new Set([...Object.keys(SIMPLES), ...Object.keys(catalogue.modeles)])].filter((x) => x !== 'marque').join('|')})\\**\\s*:`, 'i');
  if (texte.split('\n').some((l) => scene.test(plat(l)))) return { texte, devine: false };
  return { ...deviner(texte, filme), devine: true };
}
