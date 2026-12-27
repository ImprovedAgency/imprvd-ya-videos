// La recette : un film écrit en texte simple, une scène par ligne. Même un très petit modèle sait l'écrire,
// et une personne peut la corriger à la main. « lire » accepte aussi le JSON d'un film.
//
//   style: affiche-suisse
//   marque: Fournil Exemple
//   accroche: Votre bureau a faim à *10 h*.
//   liste: Dans le *panier* | Pains au chocolat | Jus de fruits
//   fin: On passe *demain* matin ? | Commandez sur WhatsApp | +237 6 00 00 00 00
import catalogue from './catalogue.json';

const simple = (x) => String(x ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9:]+/g, '');
const MODELES = {
  accroche: ['accroche', 'intro', 'introduction', 'ouverture', 'hook'], mot: ['mot', 'motgeant', 'word'], liste: ['liste', 'points', 'list'], etapes: ['etapes', 'etape', 'methode', 'steps'],
  chiffre: ['chiffre', 'nombre', 'compteur', 'number'], comparaison: ['comparaison', 'avantapres', 'versus', 'comparison'], message: ['message', 'messages', 'conversation', 'discussion', 'chat'],
  ecran: ['ecran', 'telephone', 'application', 'appli', 'screen'], image: ['image', 'photo', 'picture'], citation: ['citation', 'temoignage', 'quote'], fin: ['fin', 'conclusion', 'appelalaction', 'end', 'outro'],
};
const REGLAGES = {
  titre: ['titrevideo', 'titredufilm', 'titre', 'title'], style: ['style'], ambiance: ['ambiance', 'couleursdustyle', 'palette', 'mood'], format: ['format'], marque: ['marque', 'entreprise', 'nom', 'brand'],
  slogan: ['slogan'], contact: ['contact', 'whatsapp', 'telephonedecontact', 'site'], couleurs: ['couleurs', 'couleur', 'colors'], musique: ['musique', 'music'], bruitages: ['bruitages', 'sons', 'sounds'],
};
const PRECISIONS = { duree: ['duree', 'duration'], dessin: ['dessin', 'drawing'], surtitre: ['surtitre'], legende: ['legende', 'caption'], auteur: ['auteur', 'author'], action: ['action', 'bouton', 'cta'] };
const FORMATS = { '9:16': ['9:16', '916', 'vertical', 'reel', 'reels', 'tiktok', 'story', 'statut', 'short', 'shorts'], '4:5': ['4:5', '45', 'portrait'], '1:1': ['1:1', '11', 'carre', 'square'], '16:9': ['16:9', '169', 'horizontal', 'paysage', 'youtube', 'landscape'] };
const index = (table) => new Map(Object.entries(table).flatMap(([nom, cles]) => cles.map((c) => [c, nom])));
const I_MODELES = index(MODELES), I_REGLAGES = index(REGLAGES), I_PRECISIONS = index(PRECISIONS), I_FORMATS = index(FORMATS);
const PLURIELS = ['liste', 'etapes', 'message', 'ecran', 'comparaison'];

/** Style demandé par identifiant, nom ou numéro ; null s'il n'existe pas. */
export function trouverStyle(x) {
  const v = simple(x);
  return catalogue.styles.find((s, i) => v && [simple(s.id), simple(s.nom), String(i + 1)].includes(v))?.id ?? null;
}
export function trouverAmbiance(style, x) {
  const v = simple(x), f = catalogue.styles.find((s) => s.id === style);
  if (!v || !f) return null;
  if (v === 'marque') return 'marque';
  return Object.entries(f.ambiances).find(([k, nom]) => [simple(k), simple(nom)].includes(v))?.[0] ?? null;
}

/** « Bonjour *vous* » : le texte sans étoiles et les mots mis en valeur. */
function accentuer(texte) {
  const accents = [];
  const net = String(texte).replace(/\*\*([^*]+)\*\*|\*([^*\s][^*]*)\*|__([^_]+)__/g, (_, a, b, c) => { accents.push((a || b || c).trim()); return a || b || c; }).trim();
  return { texte: net, accents: accents.map((a) => a.replace(/[.,;:!?…\s]+$/u, '')).filter(Boolean) };
}
const etiquette = (x) => { const m = x.match(/^\s*([^=]{1,24}?)\s*=\s*(.+)$/s); return m ? [m[1], m[2].trim()] : [null, x.trim()]; };
const poser = (scene, champ, x) => { const { texte, accents } = accentuer(x); if (texte) scene[champ] = texte; if (accents.length) scene.accents = [...(scene.accents || []), ...accents]; };
const MOI = ['nous', 'moi', 'marque', 'vendeur', 'equipe', 'us', 'me', 'boutique'];

/** Range les morceaux d'une ligne dans les champs du modèle. */
function garnir(modele, parts, scene) {
  const p = parts.map((x) => x.trim()).filter(Boolean);
  if (modele === 'accroche') { if (p.length) poser(scene, 'texte', p[0]); if (p[1]) scene.surtitre = accentuer(p[1]).texte; }
  else if (modele === 'mot') { if (p.length) poser(scene, 'texte', p[0]); if (p[1]) scene.legende = accentuer(p[1]).texte; }
  else if (modele === 'liste' || modele === 'etapes') {
    // un seul morceau : le titre, les points suivent sur des lignes « - »
    const sansTitre = parts.length > 1 && !parts[0].trim();
    if (p.length && !sansTitre) poser(scene, 'titre', p[0]);
    scene.elements = p.slice(sansTitre ? 0 : 1).map((x) => accentuer(x).texte);
  } else if (modele === 'chiffre') {
    let v = accentuer(p[0] || '').texte, reste = p.slice(1).map((x) => accentuer(x).texte);
    const m = v.match(/^(\D*?)(\d[\d\s\u00a0\u202f]*(?:[.,]\d+)?)\s*(.*)$/s);
    if (m) {
      const nombre = m[2].replace(/[\s\u00a0\u202f]/g, '').replace(',', '.');
      scene.valeur = /^\d+(\.\d+)?$/.test(nombre) ? Number(nombre) : m[2].trim();
      if (m[1].trim()) scene.prefixe = m[1].trim();
      if (m[3].trim()) reste.unshift(m[3].trim());
    } else if (v) scene.valeur = v;
    if (reste.length > 1 || (reste.length === 1 && reste[0].split(/\s+/).length <= 1 && reste[0].length <= 6)) scene.suffixe = reste.shift();
    if (reste.length) scene.legende = reste.join(' ');
  } else if (modele === 'comparaison') {
    const cotes = p.length > 2 ? p.slice(-2) : p; if (p.length > 2) poser(scene, 'titre', p[0]);
    ['avant', 'apres'].forEach((k, i) => { if (cotes[i] == null) return; const [nom, texte] = etiquette(cotes[i]); scene[k] = { titre: nom || (i ? 'Après' : 'Avant'), texte: accentuer(texte).texte }; });
  } else if (modele === 'message') {
    scene.messages = [];
    p.forEach((x, i) => { const [qui, texte] = etiquette(x); if (!qui && i === 0 && p.length > 1 && p.slice(1).some((y) => etiquette(y)[0])) { poser(scene, 'titre', x); return; } ajouterBulle(scene, qui, texte); });
  } else if (modele === 'ecran') {
    const lignes = [];
    const sansPhrase = parts.length > 1 && !parts[0].trim();
    p.forEach((x, i) => { const b = x.match(/^\[(.+)\]$/); if (b) scene.bouton = b[1].trim(); else if (/^image\s*=/i.test(x)) scene.image = etiquette(x)[1]; else if (i === 0 && !sansPhrase) poser(scene, 'texte', x); else lignes.push(accentuer(x).texte); });
    if (lignes.length > 1) scene.titre_ecran = lignes.shift();
    if (lignes.length) scene.lignes = lignes;
  } else if (modele === 'image') { if (p[0]) scene.fichier = p[0]; if (p[1]) poser(scene, 'legende', p[1]); }
  else if (modele === 'citation') { if (p[0]) poser(scene, 'texte', p[0].replace(/^[«"“\s]+|[»"”\s]+$/gu, '')); if (p[1]) scene.auteur = accentuer(p[1]).texte; }
  else if (modele === 'fin') { const [t, a, c] = parts.map((x) => x.trim()); if (t) poser(scene, 'texte', t); if (a) scene.action = accentuer(a.replace(/^\[|\]$/g, '')).texte; if (c) scene.contact = c; } // une case vide reste vide : « phrase | | contact »
  return scene;
}
function ajouterBulle(scene, qui, texte) {
  const nous = qui ? MOI.includes(simple(qui)) : scene.messages.length % 2 === 1;
  scene.messages.push({ de: nous ? 'nous' : 'client', texte: accentuer(texte).texte });
}
function ajouterPoint(scene, x) {
  if (scene.modele === 'message') { const [q, t] = x.includes('=') ? etiquette(x) : (x.match(/^\s*(client|nous|moi|vous)\s*:\s*(.+)$/i) || [0, null, x]).slice(1); ajouterBulle(scene, q, t); }
  else if (scene.modele === 'ecran') { const b = x.match(/^\[(.+)\]$/); if (b) scene.bouton = b[1]; else (scene.lignes ??= []).push(accentuer(x).texte); }
  else if (scene.modele === 'comparaison') { const [nom, texte] = etiquette(x), k = scene.avant ? 'apres' : 'avant'; scene[k] = { titre: nom || (k === 'apres' ? 'Après' : 'Avant'), texte: accentuer(texte).texte }; }
  else (scene.elements ??= []).push(accentuer(x).texte);
}

function lireJson(texte) {
  let d;
  try { d = JSON.parse(texte); } catch (e) { throw new Error(`JSON illisible : ${e.message}. Le plus simple est d'écrire le film en texte, une scène par ligne.`); }
  if (Array.isArray(d)) d = { scenes: d };
  if (d.film && !d.scenes) d = d.film;
  if (typeof d.marque === 'string') d.marque = { nom: d.marque };
  return d;
}

/** Lit une recette ou un JSON. Renvoie { film, remarques } ; ne refuse que ce qui est inutilisable. `ambiances` : celles d'un style sur mesure. */
export function lire(source, { ambiances = [] } = {}) {
  let texte = String(source ?? '').replace(/\r/g, '').trim();
  const bloc = texte.match(/```[a-z]*\n([\s\S]*?)```/i); if (bloc) texte = bloc[1].trim();
  const remarques = [];
  let film;
  if (/^[[{]/.test(texte) && /"\s*:|^\s*[[{]\s*[{"}\]]/.test(texte)) film = lireJson(texte);
  else {
    film = { scenes: [] }; const marque = {}; let scene = null;
    texte.split('\n').forEach((brute, i) => {
      const ligne = brute.trim(); if (!ligne || /^(#|\/\/|---|===)/.test(ligne)) return;
      const puce = ligne.match(/^(?:[-•–]|\d+[.)])\s+(.+)$/), corps = (puce ? puce[1] : ligne).replace(/^\*\*([^*:]+?)\s*:?\*\*\s*:?/, '$1:');
      const m = corps.match(/^([\p{L}\s'’_/-]{2,28}?)\s*:\s*(.*)$/u), cle = m && simple(m[1]);
      if (cle && I_MODELES.has(cle) && !(puce && scene?.modele === 'message')) { scene = { modele: I_MODELES.get(cle) }; garnir(scene.modele, m[2].split('|'), scene); film.scenes.push(scene); return; }
      if (cle && scene && I_PRECISIONS.has(cle) && !puce) { const k = I_PRECISIONS.get(cle); scene[k] = k === 'duree' ? parseFloat(m[2].replace(',', '.')) || undefined : accentuer(m[2]).texte; if (scene[k] === undefined) delete scene[k]; return; }
      if (cle && I_REGLAGES.has(cle) && !puce) {
        const k = I_REGLAGES.get(cle), v = m[2].trim(); if (!v) return;
        if (k === 'marque') marque.nom = v; else if (k === 'slogan') marque.slogan = v; else if (k === 'contact') marque.contact = { contact: v };
        else if (k === 'couleurs') { const c = v.match(/#[0-9a-f]{6}\b|#[0-9a-f]{3}\b/gi); if (c) marque.couleurs = { accent: c[0], ...(c[1] ? { accent2: c[1] } : {}), ...(c[2] ? { fond: c[2] } : {}), ...(c[3] ? { texte: c[3] } : {}) }; else remarques.push(`Ligne ${i + 1} : couleurs attendues sous la forme #E8381B.`); }
        else if (k === 'musique' || k === 'bruitages') { if (/^(non|aucun|sans|no|false|off)/i.test(v)) film[k] = false; } else film[k] = v;
        return;
      }
      if (scene && PLURIELS.includes(scene.modele) && (puce || !m)) { ajouterPoint(scene, (puce ? puce[1] : ligne).replace(/^\|/, '').trim()); return; }
      remarques.push(`Ligne ${i + 1} ignorée : « ${ligne.slice(0, 60)} ». Attendu : « accroche: votre phrase ».`);
    });
    if (Object.keys(marque).length) film.marque = { nom: '', ...marque };
  }
  return { film: nettoyer(film, remarques, ambiances), remarques };
}

function nettoyer(film, remarques, ambiances) {
  const { titre, style, ambiance, format, marque, musique, bruitages } = film, net = {};
  if (titre) net.titre = String(titre);
  if (style != null && style !== '') { const s = trouverStyle(style); if (s) net.style = s; else remarques.push(`Style inconnu : ${style}. Choix : ${catalogue.styles.map((x) => x.id).join(', ')}.`); }
  if (ambiance && net.style) { const a = ambiances.find((x) => simple(x) === simple(ambiance)) ?? trouverAmbiance(net.style, ambiance); if (a) net.ambiance = a; else remarques.push(`Ambiance inconnue pour ce style : ${ambiance}.`); }
  if (format) { const f = I_FORMATS.get(simple(format)); if (f) net.format = f; else remarques.push(`Format inconnu : ${format}. Choix : 9:16, 4:5, 1:1, 16:9.`); }
  if (marque) net.marque = marque;
  if (musique === false) net.musique = false;
  if (bruitages === false) net.bruitages = false;
  net.scenes = [];
  (Array.isArray(film.scenes) ? film.scenes : []).forEach((s, i) => {
    const modele = s && I_MODELES.get(simple(s.modele)); if (!modele) { remarques.push(`Scène ${i + 1} ignorée : modèle ${s?.modele ?? 'absent'}. Choix : ${Object.keys(catalogue.modeles).join(', ')}.`); return; }
    const m = catalogue.modeles[modele], v = { ...s, modele };
    ['elements', 'messages', 'lignes'].forEach((k) => { if (v[k] == null) return; if (!Array.isArray(v[k])) v[k] = [v[k]]; if (m.max && v[k].length > m.max) { remarques.push(`Scène ${i + 1} (${modele}) : ${m.max} lignes au plus, les suivantes sont laissées de côté.`); v[k] = v[k].slice(0, m.max); } });
    if (v.accents && !Array.isArray(v.accents)) v.accents = [v.accents];
    const manque = m.requis.filter((c) => v[c] == null || v[c] === '' || (Array.isArray(v[c]) && !v[c].length));
    if (manque.length) { remarques.push(`Scène ${i + 1} (${modele}) ignorée : il manque ${manque.join(', ')}.`); return; }
    net.scenes.push(v);
  });
  return net;
}

const marquer = (texte, accents) => (accents || []).reduce((t, a) => (a && t.includes(a) ? t.replace(a, `*${a}*`) : t), String(texte ?? ''));
/** Écrit un film en recette, prêt à être relu et corrigé. */
export function ecrire(film) {
  const l = [], b = film.marque && typeof film.marque === 'object' ? film.marque : film.marque ? { nom: film.marque } : {}, ajouter = (k, v) => { if (v) l.push(`${k}: ${v}`); };
  ajouter('titre', film.titre); ajouter('style', film.style); ajouter('ambiance', film.ambiance); ajouter('format', film.format);
  ajouter('marque', b.nom); ajouter('slogan', b.slogan); ajouter('contact', typeof b.contact === 'string' ? b.contact : Object.values(b.contact || {}).find(Boolean));
  if (b.couleurs) ajouter('couleurs', [b.couleurs.accent, b.couleurs.accent2, b.couleurs.fond, b.couleurs.texte].filter(Boolean).join(' '));
  if (film.musique === false) l.push('musique: non'); if (film.bruitages === false) l.push('bruitages: non');
  l.push('');
  const cote = (x, nom) => (typeof x === 'object' ? `${x.titre || nom} = ${x.texte}` : `${nom} = ${x}`);
  for (const s of film.scenes || []) {
    const a = s.accents, p = { accroche: () => [marquer(s.texte, a), s.surtitre], mot: () => [marquer(s.texte, a), s.legende], liste: () => [marquer(s.titre, a) || ' ', ...s.elements], etapes: () => [marquer(s.titre, a) || ' ', ...s.elements],
      chiffre: () => [[s.prefixe, s.valeur].filter((x) => x != null && x !== '').join(' '), s.suffixe, s.legende], comparaison: () => [marquer(s.titre, a), cote(s.avant, 'Avant'), cote(s.apres, 'Après')],
      message: () => [marquer(s.titre, a), ...s.messages.map((m) => `${m.de === 'nous' ? 'nous' : 'client'} = ${m.texte}`)], ecran: () => [marquer(s.texte, a), s.titre_ecran, ...(s.lignes || []), s.image && `image = ${s.image}`, s.bouton && `[${s.bouton}]`],
      image: () => [s.fichier, marquer(s.legende, a)], citation: () => [marquer(s.texte, a), s.auteur], fin: () => [marquer(s.texte, a), s.action, s.contact] }[s.modele]();
    l.push(`${s.modele}: ${p.filter((x) => x != null && x !== '').join(' | ').replace(/^\s+\|/, '|')}`);
    if (s.duree) l.push(`duree: ${s.duree}`);
    if (s.dessin) l.push(`dessin: ${s.dessin}`);
  }
  return `${l.join('\n')}\n`;
}
