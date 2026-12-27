// Atelier web : choisir un style, déposer ses images, corriger le texte, écouter, enregistrer la vidéo. Aucun serveur.
import '../styles/index.js';
import '../films/index.js';
import exempleSimple from '../styles/exemple.json';
import collage from '../films/exemples/collage-vivant.txt';
import pulsation from '../films/exemples/pulsation-cinema.txt';
import heros from '../films/exemples/arret-heros.txt';
import enquete from '../films/exemples/enquete-documentaire.txt';
import planche from '../films/exemples/planche-contact.txt';
import galerie from '../films/exemples/galerie-elegance.txt';
import { ecrire as ecrireVideo, sonner } from './export.js';
import { comprendre, complete, convertir, ecrireCartes, fichesDe, lireCartes } from './cartes.js';
import { IPS, preparer } from './medias.js';
import { aVerifier, lire as lireFilme, plat, problemes, trouver } from './recette-film.js';

const S = window.IMPRVD_STYLES, F = window.IMPRVD_FILMS, DEPOT = 'https://github.com/ImprovedAgency/imprvd-ya-videos';
const EXEMPLES = { 'collage-vivant': collage, 'pulsation-cinema': pulsation, 'arret-heros': heros, 'enquete-documentaire': enquete, 'planche-contact': planche, 'galerie-elegance': galerie };
const PERSONNE = ['collage-vivant', 'arret-heros']; // la découpe d'une personne demande l'application complète
const $ = (id) => document.getElementById(id), creer = (nom, o = {}, ...enfants) => { const e = Object.assign(document.createElement(nom), o); e.append(...enfants); return e; };
const STYLES = [...F.catalogue.styles.map((s, i) => ({ ...s, filme: true, n: `F${i + 1}` })), ...S.catalogue.styles.map((s, i) => ({ ...s, filme: false, n: String(i + 1) }))];
const ambiances = (s) => Object.entries(s.ambiances).map(([k, a]) => [k, a.nom || a]);
const calme = matchMedia('(prefers-reduced-motion: reduce)');

const etat = { style: STYLES[1], ambiance: null, format: '9:16', modifie: false, medias: new Map(), film: null, scenes: [], t: 0, regard: null, joue: false, occupe: false, tour: 0 };
const ctx = $('toile').getContext('2d', { alpha: false });
let audio = null, source = null, depart = 0, sonFilm = null;

// ---- texte
/** Retire du texte le style, l'ambiance et le format : ils ont leurs propres boutons. */
function absorber(texte) {
  const garde = [];
  for (const l of String(texte).split(/\r?\n/)) {
    const m = l.match(/^\s*(style|ambiance|format)\s*:\s*(.+?)\s*$/i); if (!m) { if (!/^\s*(#|media\s*:|rush\s*:|faits\s*:)/i.test(l)) garde.push(l); continue; }
    if (/^style$/i.test(m[1])) { const v = trouver(F.catalogue, m[2]), id = v ? v.id : S.recette.trouverStyle(m[2]), s = STYLES.find((x) => x.id === id); if (s) { etat.style = s; etat.ambiance = null; } }
    else if (/^ambiance$/i.test(m[1])) { const a = ambiances(etat.style).find(([k, n]) => [plat(k), plat(n)].includes(plat(m[2]))); if (a || plat(m[2]) === 'marque') etat.ambiance = a ? a[0] : 'marque'; }
    else if (S.FORMATS[m[2]]) etat.format = m[2];
  }
  return garde.join('\n').trim();
}
const exemple = (s) => (s.filme ? EXEMPLES[s.id].split('\n').map((l) => l.replace(/\s*\|\s*media = [\w-]+/g, '')).join('\n') : S.recette.ecrire({ ...exempleSimple, titre: undefined, format: undefined, marque: { ...exempleSimple.marque, slogan: undefined }, scenes: exempleSimple.scenes.filter((x) => ['accroche', 'liste', 'chiffre', 'etapes', 'fin'].includes(x.modele)) }));

// ---- film
const petites = () => Math.min(screen.width, screen.height) < 700 || (navigator.deviceMemory || 8) < 4;
function composer() {
  const s = etat.style, texte = $('texte').value, notes = [];
  if (s.filme) {
    const d = lireFilme(F.catalogue, texte), fiches = {}, pret = [...etat.medias].filter(([, m]) => m.fiche);
    pret.forEach(([k, m]) => { fiches[k] = m.fiche; });
    const pb = problemes(F.catalogue, s, d, fiches); etat.scenes = d.scenes || [];
    if (PERSONNE.includes(s.id)) return { notes: pb };
    if (pret.length < s.besoins.medias) return { notes: pb, manque: s.besoins.medias - pret.length };
    if (pb.length) return { notes: pb };
    const couleurs = d.couleurs?.length ? d.couleurs : [], donnees = { style: s.id, ambiance: etat.ambiance, format: etat.format, ips: IPS, scenes: d.scenes.map((x) => ({ ...x })), mots: [], marque: { nom: d.marque || '', couleurs } };
    const f = F.creer(donnees, fiches, async (id, nom) => { const m = etat.medias.get(id), i = m.fiche.photo ? 0 : Number(nom.slice(1, 6)) - 1; return createImageBitmap(m.images[Math.max(0, Math.min(i, m.images.length - 1))]); });
    return { notes, film: { L: f.L, H: f.H, duree: f.duree, dessiner: f.dessiner, moments: f.scenes.map((x) => [x.debut, x.fin - x.debut]), son: { style: s.id, duree: f.duree, fiche: { bpm: f.bpm }, sons: f.sons, scenes: f.scenes.map((x) => ({ modele: x.modele, debut: x.debut, duree: x.fin - x.debut })) } } };
  }
  const { film: d, remarques } = S.recette.lire(texte), images = {};
  etat.medias.forEach((m, k) => { if (m.element) { images[k] = m.element; images[m.nom] = m.element; } });
  d.scenes = d.scenes.filter((x) => x.modele !== 'image' || images[x.fichier] || (remarques.push(`Photo « ${x.fichier} » absente : la déposer ci-dessous.`), false)); etat.scenes = d.scenes;
  if (!d.scenes.length) return { notes: [...remarques, 'Aucune scène. Exemple : « accroche: votre phrase ».'] };
  const donnees = { ...d, style: s.id, ambiance: etat.ambiance || ambiances(s)[0][0], format: etat.format }, f = S.film(donnees, images);
  return { notes: remarques, film: { L: f.L, H: f.H, duree: f.duree, dessiner: async (c, t) => f.dessiner(c, t), moments: f.scenes.map((x) => [x.debut, x.duree]), son: donnees } };
}

let attente = 0;
function rafraichir({ vite = false } = {}) { clearTimeout(attente); attente = setTimeout(() => { arreter(); refaire(); }, vite ? 0 : 350); }
function refaire() {
  const s = etat.style; let r; try { r = composer(); } catch (e) { r = { notes: [e.message] }; }
  etat.film = r.film || null; sonFilm = null; const vue = moment(etat.regard); if (vue != null) etat.t = vue; etat.t = Math.min(etat.t, Math.max(0, (r.film?.duree || 0) - 0.1));
  const [L, H] = S.FORMATS[etat.format], pret = Boolean(r.film); if (ctx.canvas.width !== L || ctx.canvas.height !== H) { ctx.canvas.width = L; ctx.canvas.height = H; }
  $('ecran').style.aspectRatio = `${L} / ${H}`; $('ecran').dataset.format = etat.format; ctx.canvas.hidden = !pret; $('demo').hidden = pret;
  if (!pret) { const v = $('demo'); if (v.dataset.style !== s.id) { v.dataset.style = s.id; v.poster = `galerie/${s.id}.jpg`; v.src = `galerie/${s.id}.mp4`; } if (!calme.matches) v.play().catch(() => {}); } else $('demo').pause();
  $('lire').disabled = $('temps').disabled = !pret; $('exporter').disabled = !pret; $('temps').max = r.film?.duree || 1; montrerTemps();
  const complet = PERSONNE.includes(s.id);
  $('message').textContent = complet ? 'Ce style découpe une personne de son décor : il se fabrique avec l\'application complète. Copiez la demande ci-dessous et donnez-la à votre IA.' : r.manque ? `Exemple du style. Déposez ${r.manque === 1 ? 'encore une vidéo ou photo' : `${r.manque} vidéos ou photos`} pour voir le vôtre.` : '';
  $('notes').replaceChildren(...(r.notes || []).slice(0, 5).map((x) => creer('li', { textContent: x })));
  const v = [...aVerifier(etat.scenes), ...($('texte').value.match(/^\s*contact\s*:\s*(.+)$/im)?.slice(1) || [])]; $('relire').hidden = !v.length; $('faits').replaceChildren(...v.slice(0, 14).map((x) => creer('li', { textContent: x })));
  $('demande').value = demande(); $('fabriquer').dataset.pret = String(pret); garder(); if (pret) peindre();
}
async function peindre() {
  if (!etat.film || etat.occupe) return; etat.occupe = true; const film = etat.film;
  try { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; await film.dessiner(ctx, Math.min(etat.t, film.duree - 0.001)); } catch (e) { $('notes').replaceChildren(creer('li', { textContent: `Dessin impossible : ${e.message}` })); } finally { etat.occupe = false; }
  if (film !== etat.film) peindre();
}
const horloge = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
function montrerTemps() { $('temps').value = etat.t; $('compteur').textContent = etat.film ? `${horloge(etat.t)} / ${horloge(etat.film.duree)}` : ''; }

// ---- scènes à remplir : la même chose que le texte, en plus simple. Le texte reste la référence.
const pile = { marque: '', autres: [], cartes: [] };
const rang = (i) => pile.cartes.slice(0, i).filter((c) => complete(c, etat.style.filme)).length;
/** L'instant où la scène de la carte i est complète à l'écran. */
function moment(i) { if (i == null || !pile.cartes[i] || !complete(pile.cartes[i], etat.style.filme)) return null; const m = etat.film?.moments[rang(i)]; return m ? m[0] + m[1] * 0.78 : null; }
function regarder(i) { if (etat.joue) arreter(); etat.regard = i; const t = moment(i); if (t != null) { etat.t = t; montrerTemps(); peindre(); } }
function relire() { Object.assign(pile, lireCartes($('texte').value, etat.style.filme, F.catalogue)); $('marque').value = pile.marque; empiler(); }
function noter() { etat.modifie = true; $('texte').value = ecrireCartes(pile, etat.style.filme, F.catalogue); rafraichir(); }
function champ(carte, i, [cle, nom, o = {}]) {
  const id = `c${i}-${cle}`, valeur = carte.v[cle] ?? '', e = o.image ? creer('select', { id }) : o.long || o.lignes ? creer('textarea', { id, rows: o.lignes ? Math.max(2, valeur.split('\n').length) : 2 }) : creer('input', { id, type: 'text', autocomplete: 'off' });
  if (o.image) { e.append(creer('option', { value: '', textContent: etat.style.filme ? 'Choix automatique' : 'Choisir une photo' }), ...[...etat.medias.keys()].map((k) => creer('option', { value: k, textContent: k }))); if (valeur && !etat.medias.has(valeur)) e.append(creer('option', { value: valeur, textContent: `${valeur} (à déposer)` })); }
  e.value = valeur; e.addEventListener('focus', () => regarder(i)); e.addEventListener(o.image ? 'change' : 'input', () => { carte.v[cle] = e.value; e.closest('li').classList.toggle('vide', !complete(carte, etat.style.filme)); etat.regard = i; noter(); });
  return creer('p', { className: o.long || o.lignes ? 'plein' : '' }, creer('label', { htmlFor: id, textContent: nom }), e);
}
function empiler(vers) {
  const f = fichesDe(etat.style.filme), n = pile.cartes.length;
  const bouger = (i, de) => { const [c] = pile.cartes.splice(i, 1); if (de) pile.cartes.splice(i + de, 0, c); etat.regard = de ? i + de : null; empiler(de ? `[data-carte="${i + de}"] [data-sens="${de}"]` : `[data-carte="${Math.min(i, n - 2)}"] .oter`); noter(); };
  $('cartes').replaceChildren(...pile.cartes.map((c, i) => {
    const nom = c.brut ? c.modele : f[c.modele][0], b = (textContent, quoi, plus) => creer('button', { type: 'button', textContent, ariaLabel: `${quoi} : ${nom}, scène ${i + 1}`, ...plus });
    const haut = b('↑', 'Monter', { disabled: !i, onclick: () => bouger(i, -1) }), bas = b('↓', 'Descendre', { disabled: i === n - 1, onclick: () => bouger(i, 1) }); haut.dataset.sens = -1; bas.dataset.sens = 1;
    const l = creer('li', { className: complete(c, etat.style.filme) ? '' : 'vide' }, creer('div', { className: 'tete' }, creer('strong', { textContent: `${i + 1}. ${nom}` }), haut, bas, b('Retirer', 'Retirer', { className: 'oter', onclick: () => bouger(i, 0) })),
      ...(c.brut ? [creer('p', { className: 'aide', textContent: `${c.brut.slice(0, 120)} (scène à corriger dans le texte complet)` })] : [creer('div', { className: 'champs' }, ...f[c.modele][1].map((x) => champ(c, i, x))), creer('p', { className: 'aide manque', textContent: 'Scène vide : elle ne sera pas dans la vidéo.' })])); l.dataset.carte = i; return l;
  }));
  $('ajouter').replaceChildren(...Object.entries(f).filter(([k]) => !etat.style.filme || etat.style.modeles.includes(k)).filter(([k]) => k !== 'fin' || !pile.cartes.some((c) => c.modele === 'fin')).filter(([k]) => !(etat.style.filme && k === 'accroche' && n)).map(([k, [nom]]) => creer('button', { type: 'button', textContent: nom, onclick: () => {
    const i = k !== 'fin' && pile.cartes[n - 1]?.modele === 'fin' ? n - 1 : n; pile.cartes.splice(i, 0, { modele: k, v: {}, plus: {} }); empiler(`[data-carte="${i}"] input, [data-carte="${i}"] textarea, [data-carte="${i}"] select`); $('depot').hidden = sansDepot(); } })));
  if (vers) document.querySelector(vers)?.focus();
}
/** Le texte écrit ou collé d'un bloc : un film déjà écrit est repris, un texte ordinaire est réparti en scènes. */
function repartir(brut) {
  if (!brut.trim()) { $('compris').textContent = 'Écrire d\'abord une ou deux phrases.'; $('idee').focus(); return; }
  const r = comprendre(brut, etat.style.filme, F.catalogue); etat.modifie = true; etat.regard = null; etat.t = 0;
  if (r.devine) { Object.assign(pile, r); $('texte').value = ecrireCartes(pile, etat.style.filme, F.catalogue); $('marque').value = pile.marque; empiler(); rafraichir({ vite: true }); }
  else { const texte = absorber(r.texte); choisir(etat.style, { texte }); }
  const n = pile.cartes.filter((c) => complete(c, etat.style.filme)).length; $('compris').textContent = n ? `${n} scène${n > 1 ? 's' : ''} : ${n > 1 ? 'les relire et les corriger' : 'la relire et la corriger'} ci-dessous.${n > 8 ? ' C\'est beaucoup : garder les 7 plus fortes.' : ''}` : 'Rien à répartir : écrire une ou deux phrases.';
  signaler('repartir', { n, devine: Boolean(r.devine) }); if (n) $('compris').scrollIntoView({ block: 'start', behavior: calme.matches ? 'auto' : 'smooth' });
}
const sansDepot = () => PERSONNE.includes(etat.style.id) || (!etat.style.filme && !etat.medias.size && !pile.cartes.some((c) => c.modele === 'image'));

// ---- signal pour la page qui accueille l'atelier : ce qui se passe, jamais le texte ni les images. Rien ne part d'ici.
// Une page peut retenir la fabrication (preventDefault), puis la lancer elle-même avec ATELIER.exporter().
const signaler = (quoi, plus) => document.dispatchEvent(new CustomEvent('atelier', { cancelable: true, detail: { quoi, style: etat.style.id, format: etat.format, ...plus } }));

// ---- lecture
const leSon = () => (sonFilm ??= sonner(etat.film.son, etat.film.duree, { avecMusique: etat.film.son.musique !== false }));
function arreter() { etat.joue = false; try { source?.stop(); } catch { /* déjà arrêtée */ } source = null; $('lire').textContent = 'Lire'; $('lire').setAttribute('aria-pressed', 'false'); }
async function jouer() {
  if (etat.joue) return arreter(); if (!etat.film) return; if (etat.regard != null) { etat.t = etat.film.moments[rang(etat.regard)]?.[0] ?? 0; etat.regard = null; }
  if (etat.t >= etat.film.duree - 0.15) etat.t = 0;
  audio ??= new AudioContext(); await audio.resume(); $('lire').textContent = 'Un instant…'; await new Promise((ok) => setTimeout(ok, 30));
  const film = etat.film, b = leSon(); if (film !== etat.film) return; signaler('lecture');
  etat.joue = true; $('lire').textContent = 'Pause'; $('lire').setAttribute('aria-pressed', 'true'); source = audio.createBufferSource(); source.buffer = b; source.connect(audio.destination); depart = audio.currentTime - etat.t; source.start(0, etat.t);
  const pas = async () => { if (!etat.joue || film !== etat.film) return; etat.t = audio.currentTime - depart; if (etat.t >= film.duree) { etat.t = film.duree - 0.05; arreter(); } montrerTemps(); await peindre(); requestAnimationFrame(pas); }; pas();
}

// ---- enregistrement
let arret = null;
async function exporter() {
  if (arret) { arret.abort(); return; } if (!etat.film || !signaler('fabrication')) return; arreter(); arret = new AbortController(); const film = etat.film, b = $('exporter'), v = $('avance'), debut = performance.now();
  b.textContent = 'Arrêter'; v.hidden = false; $('resultat').hidden = true; $('etat').textContent = 'Préparation du son…'; await new Promise((ok) => setTimeout(ok, 40));
  try {
    const r = await ecrireVideo({ ...film, ips: IPS, son: leSon(), largeur: petites() ? 720 : 1080, arret: arret.signal, suivi: (p) => { v.value = p; const reste = (performance.now() - debut) / 1000 * (1 / p - 1); $('etat').textContent = p < 1 ? `Vidéo fabriquée à ${Math.round(p * 100)} %${p > 0.05 ? `, encore ${reste > 90 ? `${Math.round(reste / 60)} min` : `${Math.max(1, Math.round(reste))} s`}` : ''}. Gardez cette page ouverte.` : 'Dernière étape…'; } });
    const nom = `${plat($('texte').value.match(/^\s*marque\s*:\s*(.+)$/im)?.[1] || 'video').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'video'}-${etat.style.id}.${r.extension}`, url = URL.createObjectURL(r.blob);
    $('video').src = url; const lien = $('telecharger'); lien.href = url; lien.download = nom; lien.onclick = null; $('resultat').hidden = false; $('etat').textContent = `${nom}, ${(r.blob.size / 1e6).toFixed(1).replace('.', ',')} Mo. Regardez la vidéo en entier, avec le son, avant de publier.`;
    const d = await Promise.race([window.claude?.use?.('downloads'), new Promise((ok) => setTimeout(ok, 1500))]); // dans une page hébergée par Claude, l'enregistrement passe par lui
    if (d) lien.onclick = async (e) => { e.preventDefault(); try { await d.save({ filename: nom, data: r.blob }); } catch { $('etat').textContent = 'Enregistrement refusé. Toucher longuement la vidéo pour la garder.'; } };
    signaler('fini', { secondes: Math.round((performance.now() - debut) / 1000), duree: Math.round(film.duree) });
    $('resultat').scrollIntoView({ block: 'nearest', behavior: calme.matches ? 'auto' : 'smooth' });
  } catch (e) { const voulu = e.name === 'AbortError'; $('etat').textContent = voulu ? 'Fabrication arrêtée.' : e.message; signaler(voulu ? 'arret' : 'echec'); } finally { arret = null; b.textContent = 'Fabriquer la vidéo'; v.hidden = true; v.value = 0; }
}

// ---- images de la personne
const cleDe = (nom) => { const b = plat(nom.replace(/\.[^.]+$/, '')).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 24) || 'image'; let k = b, n = 2; while (etat.medias.has(k)) k = `${b}-${n++}`; return k; };
let file = Promise.resolve();
function recevoir(fichiers) {
  signaler('depot', { n: fichiers.length });
  for (const f of fichiers) {
    if (!/^(image|video)\//.test(f.type) && !/\.(mp4|mov|m4v|webm|mkv|jpe?g|png|webp)$/i.test(f.name)) { $('notes').append(creer('li', { textContent: `« ${f.name} » n'est ni une vidéo ni une photo.` })); continue; }
    const k = cleDe(f.name), m = { nom: f.name, fichier: f, avance: 0 }; etat.medias.set(k, m); file = file.then(() => charger(k, m));
  }
  listerMedias();
}
const garde = () => (etat.style.id === 'pulsation-cinema' ? 4 : 6); // secondes gardées par vidéo
async function charger(k, m) {
  if (etat.medias.get(k) !== m) return; const [L, H] = S.FORMATS[etat.format], r = petites() ? 2 / 3 : 1, ton = etat.style.filme ? F.catalogue.etalonnage_par_style[etat.style.id] : 'naturel', cle = `${etat.style.filme}|${ton}|${etat.format}`;
  if (m.cle === cle) return; m.erreur = null;
  try {
    if (etat.style.filme) { m.avance = 0; const x = await preparer(m.fichier, { cadre: [L * r, H * r], ton, duree: garde(), depuis: m.voulu, suivi: (p) => { m.avance = p; const b = document.querySelector(`[data-media="${k}"] progress`); if (b) b.value = p; } }); if (m.vignette) URL.revokeObjectURL(m.vignette); Object.assign(m, x, { cle, vignette: null }); }
    else if (m.fichier.type.startsWith('image/')) { const im = new Image(); im.src = URL.createObjectURL(m.fichier); await im.decode(); Object.assign(m, { element: im, cle }); }
    else m.erreur = 'vidéo inutile dans un style simple';
  } catch (e) { m.erreur = e.message; }
  listerMedias(); empiler(); rafraichir({ vite: true });
}
function listerMedias() {
  $('liste').replaceChildren(...[...etat.medias].map(([k, m]) => {
    const l = creer('li'), oter = creer('button', { type: 'button', textContent: 'Retirer', ariaLabel: `Retirer ${m.nom}`, onclick: () => { etat.medias.delete(k); listerMedias(); empiler(); rafraichir({ vite: true }); } }); l.dataset.media = k;
    if (m.images?.[0]) { const im = creer('img', { alt: '' }); im.src = m.vignette ??= URL.createObjectURL(m.images[Math.floor(m.images.length / 2)]); l.append(im); } else if (m.element) l.append(creer('img', { alt: '', src: m.element.src }));
    l.append(creer('span', { textContent: k }), m.erreur ? creer('em', { textContent: m.erreur }) : m.fiche || m.element ? '' : creer('progress', { max: 1, value: m.avance }), oter);
    if (m.images && m.total > garde() + 0.3) l.append(debutDe(k, m)); return l;
  }));
}
/** Le passage gardé d'une vidéo trop longue : glisser pour le choisir. */
function debutDe(k, m) {
  const max = m.total - garde(), dire = (v) => `Garder de ${horloge(v)} à ${horloge(v + garde())}, sur ${horloge(m.total)}`, nom = creer('label', { htmlFor: `debut-${k}`, textContent: dire(m.depuis) }), r = creer('input', { id: `debut-${k}`, type: 'range', min: 0, max, step: 0.1, value: m.depuis });
  r.addEventListener('input', () => { nom.textContent = dire(Number(r.value)); });
  r.addEventListener('change', () => { m.voulu = Number(r.value); m.cle = null; m.fiche = null; m.images = null; m.avance = 0; listerMedias(); rafraichir({ vite: true }); file = file.then(() => charger(k, m)); });
  return creer('div', { className: 'debut' }, nom, r);
}
const reprendreMedias = () => { etat.medias.forEach((m, k) => { file = file.then(() => charger(k, m)); }); };

// ---- demande à donner à une IA
function demande() {
  const s = etat.style, a = ambiances(s).find(([k]) => k === etat.ambiance) || ambiances(s)[0];
  return `Fabrique ma vidéo avec le projet ${DEPOT}\nCommence par lire le fichier llms.txt de ce dépôt.\n\nStyle que j'ai choisi : ${s.nom} (${s.id}), ambiance ${a[1]}, format ${etat.format}.\n${s.filme ? `Mes vidéos et photos : je te les envoie. ${s.besoins.conseil}\n` : ''}${etat.modifie ? `\nMon texte :\n${$('texte').value.trim()}\n` : '\nDemande-moi le sujet, le message principal et le contact à afficher.\n'}\nS'il te manque une information, pose-moi la question. N'invente aucun prix, date, chiffre, nom, lien ni témoignage.\nMontre-moi l'aperçu avant de rendre la vidéo.`;
}
async function copier(champ, bouton) { const avant = bouton.textContent; try { await navigator.clipboard.writeText($(champ).value ?? $(champ).textContent); bouton.textContent = 'Copié'; } catch { $(champ).select?.(); bouton.textContent = 'Texte sélectionné'; } setTimeout(() => { bouton.textContent = avant; }, 1800); }

// ---- choix
function choisir(s, { texte, defiler } = {}) {
  const ancien = etat.style; etat.style = s; if (ancien !== s) etat.ambiance = null;
  if (texte != null) $('texte').value = texte; else if (!etat.modifie) { if (ancien !== s || !$('texte').value) $('texte').value = absorberExemple(s); }
  else if (ancien.filme !== s.filme) { pile.cartes = convertir(pile.cartes, s.filme); $('texte').value = ecrireCartes(pile, s.filme, F.catalogue); } // le texte écrit suit la personne d'un style à l'autre
  etat.regard = null; relire();
  $('ambiance').replaceChildren(...[...ambiances(s), ...(s.filme ? [] : [['marque', 'Couleurs de ma marque']])].map(([k, n]) => creer('option', { value: k, textContent: n }))); $('ambiance').value = etat.ambiance || ambiances(s)[0][0]; $('format').value = etat.format;
  document.querySelectorAll('.tuile').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.style === s.id)));
  $('nom').textContent = s.nom; $('phrase').textContent = s.phrase; $('conseil').textContent = s.filme ? s.besoins.conseil : 'La photo déposée ici se choisit ensuite dans la scène « Photo ».';
  $('scenes').textContent = `Scènes possibles : ${(s.filme ? s.modeles : Object.keys(S.catalogue.modeles)).join(', ')}.`;
  $('depot').hidden = sansDepot(); $('exporter').hidden = PERSONNE.includes(s.id); reprendreMedias(); rafraichir({ vite: true });
  if (defiler) $('fabriquer').scrollIntoView({ behavior: calme.matches ? 'auto' : 'smooth' });
}
const absorberExemple = (s) => { const g = { style: etat.style, ambiance: etat.ambiance, format: etat.format }, t = absorber(exemple(s)); Object.assign(etat, g); return t; };

function murer() {
  const vus = new IntersectionObserver((l) => l.forEach(({ target: v, isIntersecting: ici }) => { if (ici && !calme.matches) { if (!v.src) v.src = v.dataset.src; v.play().catch(() => {}); } else v.pause(); }), { threshold: 0.35 });
  for (const s of STYLES) {
    const v = creer('video', { muted: true, loop: true, playsInline: true, preload: 'none', poster: `galerie/${s.id}.jpg`, tabIndex: -1 }); v.dataset.src = `galerie/${s.id}.mp4`; v.setAttribute('aria-hidden', 'true');
    const b = creer('button', { type: 'button', className: 'tuile', onclick: () => { choisir(s, { defiler: true }); signaler('style'); } }, v, creer('strong', { textContent: s.nom }), creer('span', { textContent: `Pour ${s.pour.slice(0, 3).join(', ')}.` })); b.dataset.style = s.id; b.setAttribute('aria-pressed', 'false');
    $(s.filme ? 'filmes' : 'simples').append(b); vus.observe(v);
  }
}
const garder = () => { try { localStorage.setItem('atelier', JSON.stringify({ style: etat.style.id, ambiance: etat.ambiance, format: etat.format, texte: etat.modifie ? $('texte').value : null })); } catch { /* navigation privée */ } };

// ---- démarrage
async function ouvrir() {
  murer(); await Promise.all([S.polices(), F.polices()]);
  const lien = location.hash.match(/^#film=(.+)$/s); let depart1 = null; try { depart1 = JSON.parse(localStorage.getItem('atelier')); } catch { /* rien de gardé */ }
  const voulu = STYLES.find((s) => location.hash === `#style=${s.id}`); // lien direct vers un style : le texte déjà écrit pour un autre style est gardé
  if (lien) { let t = ''; try { t = decodeURIComponent(lien[1]); } catch { t = lien[1]; } etat.style = STYLES.find((s) => s.id === 'affiche-suisse'); choisir(etat.style); repartir(t); $('fabriquer').scrollIntoView(); }
  else if (depart1 && STYLES.some((s) => s.id === depart1.style)) { Object.assign(etat, { style: STYLES.find((s) => s.id === depart1.style), ambiance: depart1.ambiance, format: S.FORMATS[depart1.format] ? depart1.format : '9:16', modifie: Boolean(depart1.texte) }); choisir(etat.style, depart1.texte ? { texte: depart1.texte } : {}); }
  else choisir(STYLES.find((s) => s.id === 'affiche-suisse'));
  if (voulu) choisir(voulu, { defiler: true });
  $('texte').addEventListener('input', () => { etat.modifie = true; const t = $('texte').value; if (/^\s*style\s*:\s*\S/im.test(t)) { const a = etat.style, propre = absorber(t); if (etat.style !== a || propre !== t) choisir(etat.style, { texte: propre }); } etat.regard = null; rafraichir(); });
  $('texte').addEventListener('change', () => { const t = $('texte').value; if (t.trim() && comprendre(t, etat.style.filme, F.catalogue).devine) repartir(t); else relire(); });
  $('repartir').addEventListener('click', () => repartir($('idee').value)); $('marque').addEventListener('input', () => { pile.marque = $('marque').value; noter(); });
  $('agrandir').addEventListener('click', (e) => { const grand = $('fabriquer').classList.toggle('grand'); e.currentTarget.setAttribute('aria-pressed', String(grand)); e.currentTarget.textContent = grand ? 'Réduire' : 'Agrandir'; });
  $('ambiance').addEventListener('change', (e) => { etat.ambiance = e.target.value; rafraichir({ vite: true }); });
  $('format').addEventListener('change', (e) => { etat.format = e.target.value; reprendreMedias(); rafraichir({ vite: true }); });
  $('lire').addEventListener('click', jouer); $('exporter').addEventListener('click', exporter); $('temps').addEventListener('input', (e) => { const j = etat.joue; arreter(); etat.regard = null; etat.t = Number(e.target.value); montrerTemps(); peindre(); if (j) jouer(); });
  $('fichiers').addEventListener('change', (e) => { recevoir(e.target.files); e.target.value = ''; });
  for (const n of ['dragover', 'drop', 'dragleave']) $('depot').addEventListener(n, (e) => { e.preventDefault(); $('depot').classList.toggle('dessus', n === 'dragover'); if (n === 'drop') recevoir(e.dataTransfer.files); });
  $('telecharger').addEventListener('click', () => signaler('telecharge'));
  $('copier').addEventListener('click', (e) => { copier('demande', e.currentTarget); signaler('copie'); }); $('effacer').addEventListener('click', () => { etat.modifie = false; $('texte').value = absorberExemple(etat.style); etat.regard = null; relire(); $('compris').textContent = ''; rafraichir({ vite: true }); });
  document.body.dataset.pret = '1';
}
window.ATELIER = { etat, recevoir, choisir: (id) => choisir(STYLES.find((s) => s.id === id)), attendre: () => file, exporter };
ouvrir().catch((e) => { $('message').textContent = `L'atelier n'a pas pu s'ouvrir : ${e.message}`; });
