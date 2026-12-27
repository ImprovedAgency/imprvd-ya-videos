// Lecture d'un film filmé écrit en texte simple, comme moteur/films.py : une scène par ligne, « modele: morceau | morceau | champ = valeur ».
export const plat = (x) => String(x ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/œ/g, 'oe').trim();
const REGLAGES = ['style', 'ambiance', 'format', 'marque', 'contact', 'rush', 'titre', 'faits', 'couleurs', 'musique', 'voix', 'sujet', 'objectif', 'public'];
const NOMBRES = ['debut', 'duree', 'depuis', 'gel'];

export function trouver(catalogue, x) {
  const v = plat(x).replace(/[^a-z0-9]/g, ''); if (!v) return null;
  return catalogue.styles.find((s, i) => [s.id, s.nom, `f${i + 1}`].some((n) => plat(n).replace(/[^a-z0-9]/g, '') === v)) || null;
}

export function lire(catalogue, texte) {
  const film = {}, scenes = [], decouper = (x) => x.split('|').map((y) => y.trim()).filter(Boolean);
  for (const ligne of String(texte).split(/\r?\n/)) {
    const m = ligne.match(/^\s*([\p{L}\d_-]+)\s*:\s*(.*)$/u); if (!m || ligne.trimStart().startsWith('#')) continue;
    const nom = plat(m[1]), reste = m[2].trim();
    if (!(nom === 'marque' && 'marque' in film) && REGLAGES.includes(nom)) { film[nom] = nom === 'faits' ? [film.faits, reste].filter(Boolean).join('\n') : nom === 'couleurs' ? reste.match(/#[0-9A-Fa-f]{6}/g) || [] : reste; continue; }
    if (nom === 'media' || nom === 'medias') { for (const x of decouper(reste)) { const i = x.indexOf('='), chemin = i < 0 ? x : x.slice(i + 1).trim(); (film.medias ??= {})[i < 0 ? x.split('/').pop().replace(/\.[^.]+$/, '') : x.slice(0, i).trim()] = chemin; } continue; }
    const fiche = catalogue.modeles[nom]; if (!fiche) continue;
    const scene = { modele: nom }, libres = [];
    for (const x of decouper(reste)) {
      const e = x.match(/^\s*([A-Za-z]{2,14})\s*=([\s\S]*)$/);
      if (e) { const v = e[2].trim(); scene[e[1]] = NOMBRES.includes(e[1]) && /^\d+(\.\d+)?$/.test(v) ? Number(v) : v; } else libres.push(x);
    }
    for (const c of fiche.ordre) if (libres.length && !(c in scene)) scene[c] = libres.shift();
    if (fiche.liste && libres.length) scene[fiche.liste] = fiche.sous ? libres.map((x) => Object.fromEntries(x.split(',').slice(0, fiche.sous.length).map((v, i) => [fiche.sous[i], v.trim()]))) : libres.map((x) => (/^\d+$/.test(x) ? Number(x) : x));
    scenes.push(scene);
  }
  if (scenes.length) film.scenes = scenes;
  return film;
}

/** Ce qui empêche de dessiner le film, dit simplement. */
export function problemes(catalogue, style, film, medias) {
  const l = [], c = catalogue.modeles;
  if (!film.scenes) return [`Aucune scène. Exemple : « accroche: votre phrase ». Scènes de ce style : ${style.modeles.join(', ')}.`];
  film.scenes.forEach((s, i) => {
    if (!style.modeles.includes(s.modele)) l.push(`Scène ${i + 1} : « ${s.modele} » n'existe pas dans ce style. Choix : ${style.modeles.join(', ')}.`);
    else if (c[s.modele].un_de.length && !c[s.modele].un_de.some((k) => s[k] != null && s[k] !== '')) l.push(`Scène ${i + 1} (${s.modele}) : il manque ${c[s.modele].un_de[0]}.`);
    if (s.media && !(s.media in medias)) s.media = undefined; // le style choisit alors lui-même un plan
  });
  return l;
}

export const LIEN = /[\w.+-]+@[\w-]+\.[\w.-]+|(?:https?:\/\/|www\.)\S+|\b[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,}(?:\/\S*)?/gi;
/** Chiffres, dates, liens et citations écrits à l'écran : la personne les relit avant de publier. */
export function aVerifier(scenes) {
  const vus = new Set(), hors = new Set(['modele', 'media', 'image', 'fichier', 'duree', 'debut', 'gel', 'plan', 'traitement', 'accents', 'heure', 'de']);
  const lire1 = (v, k, s) => {
    if (v == null || hors.has(k)) return; if (Array.isArray(v)) { v.forEach((x) => lire1(x, k, s)); return; } if (typeof v === 'object') { Object.entries(v).forEach(([kk, x]) => lire1(x, kk, s)); return; }
    const t = String(v).replace(/\*/g, '').trim(), liens = t.match(LIEN) || []; liens.forEach((x) => vus.add(x));
    if (k === 'texte' && s.modele === 'citation') vus.add(`« ${t} »`);
    else if (/\d/.test(t.replace(LIEN, ''))) vus.add(k === 'valeur' ? [s.prefixe, t, s.unite || s.suffixe].filter(Boolean).join(' ') : t);
    else if (/\b(janvier|fevrier|avril|mai|juin|juillet|aout|septembre|octobre|novembre|decembre|lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche)\b/.test(plat(t))) vus.add(t);
  };
  scenes.forEach((s) => Object.entries(s).forEach(([k, v]) => !(s.modele === 'chiffre' && ['unite', 'suffixe', 'prefixe'].includes(k)) && lire1(v, k, s)));
  return [...vus];
}
