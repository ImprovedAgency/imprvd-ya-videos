// Collage vivant : une personne filmée passe d'un monde de papier à l'autre, et chaque mot important colle son objet.
import { TAU, borne, courbes, mele, melange, plusClair, plusSombre, prog, signe, voile } from '../styles/noyau.js';
import { arrondi, coller as collerSimple, couvrir, garder, papierDecoupe, poser, poserTuile, tuilePapier } from '../styles/matieres.js';
import { composer, largeurDe, regler } from '../styles/texte.js';
import { instant, peindre, sousTitres, surCouleur } from './commun.js';
import { appareil, bande, billet, calendrier, coller, ecarter, feuilleUnie, fissure, leger, monter, objet, pastille, placer, rayons, texte as polTexte, tirage, titre as polTitre } from './papier.js';
import { morceaux, plaquer, pose, ressort, secousse } from './socle.js';

const CONFETTIS = ['etoile', 'coeur', 'feuille', 'tulipe', 'plus', 'fleur', 'asterisque', 'triangle', 'eclat', 'bulle', 'cloche'];
const MONDE = { accroche: 'rush', texte: 'rush', objets: 'rush', mot: 'rush', action: 'rush', calendrier: 'rush', marque: 'rayons', prix: 'rayons', photos: 'rush', extrait: 'plein', lieu: 'plein', citation: 'rayons', chiffre: 'rayons', fin: 'fin' };
const TRANSITION = 0.55;

/** Prépare tout ce qui peut l'être avant le dessin : mondes, instants, places et bruitages. */
function preparer(film) {
  const { p, L, H, u, zone } = film; let fond = 0, avant = null;
  film.scenes.forEach((S, i) => {
    S.monde = S.decor || MONDE[S.modele] || 'rush'; if (S.monde === 'plein' && !film.fiches[S.media]) S.monde = 'rayons'; if (S.monde === 'rush' && !film.fiches.rush) S.monde = 'rayons';
    if (S.monde === 'rayons' || S.appareil) { S.fond = S.couleur || p.fonds[fond++ % p.fonds.length]; }
    S.el = []; const pose0 = S.debut + (i ? 0.16 : 0.1);
    const ajoute = (e) => { S.el.push(e); if (e.son) film.son(e.t, e.son, e.gain ?? 0.5, borne(((e.x ?? L / 2) / L - 0.5) * 1.2, -0.7, 0.7)); return e; };
    (MODELES[S.modele] || MODELES.texte)(film, S, ajoute, pose0);
    // passage vers cette scène
    if (avant) {
      const a = avant.appareil ? 'appareil' : avant.monde, b = S.monde, seul = avant.fin - avant.debut < 1;
      S.passage = S.transition || (b === 'fin' ? 'couches' : a === 'appareil' ? 'dechirure' : a === 'plein' && b === 'plein' ? 'coupe' : b === 'plein' ? (i % 2 ? 'page' : 'coupe') : a === 'plein' ? 'coupe' : a === 'rush' && b === 'rayons' ? 'monte' : a === 'rayons' && b === 'rush' ? 'glisse' : a === 'rayons' ? 'iris' : 'suite');
      if (seul && S.passage !== 'couches') S.passage = S.passage === 'suite' ? 'suite' : 'coupe';
      const sons = { dechirure: ['dechire', 0.6, -0.34], monte: ['papier_long', 0.55, -0.1], glisse: ['papier_long', 0.5, -0.1], iris: ['papier', 0.5, -0.1], couches: ['souffle', 0.55, -0.5], page: ['papier_long', 0.5, -0.12], coupe: ['clic', 0.35, 0] }[S.passage];
      if (sons) film.son(S.debut + sons[2], sons[0], sons[1]); if (S.passage === 'dechirure') film.son(S.debut + 0.02, 'papier_long', 0.6);
    }
    avant = S;
  });
  film.scenes.forEach((S, i) => { // la personne n'est détourée que là où elle sert
    const N = film.scenes[i + 1]; if (S.monde === 'rayons' && !S.appareil) film.utiliser(S.debut - 0.7, S.fin + 0.7); const e = S.el.filter((x) => x.derriere || ['photo', 'calendrier'].includes(x.genre)); if (S.monde === 'rush' && e.length) film.utiliser(Math.min(...e.map((x) => x.t)), S.fin + (N ? 0.7 : 0)); if (S.monde === 'rush' && film.decouvert) film.utiliser(S.debut - 0.7, S.fin + 0.7);
  });
}

/** Une pile de bandes de papier au-dessus de la tête ; la bande accentuée est la plus grande. */
function pile(film, S, ajoute, { t0, texte = S.texte, bandes = S.bandes, zone = film.zone, taille = 118, ancre = 'haut', sur = S.sur, garde = 0 } = {}) {
  const { p, u } = film, accents = [...String(texte || '').matchAll(/\*([^*]+)\*/g)].map((m) => m[1]);
  let l = bandes?.map((b) => (typeof b === 'string' ? { texte: b } : b)) || morceaux(String(texte || '').replace(/\*/g, ''), accents).map((x) => ({ texte: x }));
  l = l.filter((b) => b.texte).slice(0, 4); if (!l.length) return { fin: t0, bas: zone.haut };
  const vise = accents.join(' ').toLowerCase(), couls = [p.blanc, p.c, p.b, p.f]; let iv = 1;
  l.forEach((b, i) => {
    const brut = b.texte.replace(/\*/g, ''); b.vif = b.texte.includes('*') || (vise && brut.toLowerCase().split(/\s+/).some((m) => m.length > 2 && vise.includes(m.replace(/[?!.,]/g, '')))) || (!vise && l.length > 1 && i === l.length - 1); b.texte = brut;
    b.couleur ||= i === 0 && !b.vif ? p.blanc : b.vif ? p.b : couls[iv++ % 2 ? 1 : 0]; b.encre = surCouleur(p, b.couleur);
    const k = b.vif || l.length < 3 ? 1 : i === 0 ? 1 : 0.76; b.taille = Math.min(taille * u * k, (zone.l * 0.94) / (largeurDe(brut, polTitre, 100, -0.035) / 100 + 0.68));
  });
  const place = zone.bas - zone.haut - garde; let tot = l.reduce((s, b) => s + b.taille * 1.2, 0); if (tot > place) { const k = place / tot; l.forEach((b) => { b.taille *= k; }); tot = place; }
  let y = ancre === 'haut' ? zone.haut + Math.max(0, (place - tot) * 0.18) : ancre === 'bas' ? zone.bas - tot : (zone.haut + zone.bas - tot) / 2, t = t0, bas = y;
  l.forEach((b, i) => {
    const ti = instant(film, S, b.texte, { sur: b.sur || (i === 0 ? sur : null), apres: i ? t + 0.16 : t0, defaut: i ? t + 0.3 : t0 }); t = ti;
    const im = bande(`${S.i}.${i}.${ancre}`, b.texte, { couleur: b.couleur, encre: b.encre, taille: b.taille, max: zone.l * 0.98, u });
    ajoute({ genre: 'bande', t: ti, ecrit: ['prix', 'action'].includes(S.modele) ? '' : b.texte, im, x: zone.cx + (i % 2 ? 1 : -1) * (l.length > 1 ? 0.018 : 0) * zone.l, y: y + b.taille * 0.58, rot: [-2.6, 1.7, -1.9, 2.2][i % 4], depart: [0, 26 * u], son: b.vif ? 'pop' : 'papier', gain: b.vif ? 0.55 : 0.5 });
    y += b.taille * 1.2; bas = y;
  });
  return { fin: t, bas };
}
/** Petites formes de papier autour de la personne. */
function semer(film, S, t0, places, noms = CONFETTIS) {
  const { L, H, u } = film, l = [];
  places.forEach(([x, y, s], i) => { const n = noms[(S.i * 3 + i * 5) % noms.length]; l.push({ genre: 'forme', t: t0 + 0.05 + i * 0.07, nom: n, x: x * L, y: y * H, s: s * u, rot: signe('sm', S.i, i) * 16, depart: [(x < 0.5 ? -1 : 1) * 90 * u, 40 * u] }); });
  return l;
}
const autour = (film) => { const h = film.tete.haut / film.H; return film.large ? [[0.05, 0.16, 90], [0.52, 0.1, 80], [0.94, 0.2, 100], [0.96, 0.62, 90], [0.04, 0.84, 110], [0.5, 0.86, 90]] : [[0.075, h + 0.035, 118], [0.93, h + 0.015, 100], [0.065, h + 0.2, 128], [0.94, h + 0.17, 112], [0.1, h - 0.115, 84], [0.92, h - 0.13, 78]]; };

const MODELES = {
  texte(film, S, ajoute, t0) { pile(film, S, ajoute, { t0 }); (S.objets?.length ? MODELES.objets(film, { ...S, texte: '', bandes: null }, ajoute, t0) : 0); },
  accroche(film, S, ajoute, t0) {
    const r = pile(film, S, ajoute, { t0, taille: 122 }); S.recul = S.appareil ? borne(instant(film, S, S.surAppareil || '', { sur: S.surAppareil, defaut: Math.min(r.fin - 0.35, S.debut + (S.fin - S.debut) * 0.5) }), S.debut + 0.5, S.fin - 0.8) : null;
    if (S.recul) { film.son(S.recul, 'glisse', 0.5); const noms = S.objets?.length ? S.objets : ['cloche', 'coeur', 'bulle', 'triangle', 'coeur', 'bulle'], pl = film.large ? [[0.56, 0.14, 100], [0.94, 0.2, 110], [0.55, 0.52, 120], [0.95, 0.6, 100], [0.57, 0.86, 90], [0.93, 0.88, 96]] : [[0.075, 0.43, 112], [0.93, 0.42, 96], [0.065, 0.6, 124], [0.935, 0.66, 130], [0.075, 0.8, 92], [0.93, 0.85, 116]]; pl.forEach(([x, y, s], i) => ajoute({ genre: 'forme', t: S.recul + 0.24 + i * 0.09, nom: noms[i % noms.length], x: x * film.L, y: y * film.H, s: s * film.u, rot: signe('ap', i) * 18, depart: [(x < 0.5 ? 1 : -1) * 160 * film.u, 0], son: i < 4 ? 'bulle' : null, gain: 0.3 })); }
  },
  marque(film, S, ajoute, t0) {
    const { L, H, u, zone, d } = film, nom = S.titre || d.marque?.nom || S.texte || '', logo = film.fiches.logo, garde = S.texte && S.titre !== S.texte ? 0 : 0;
    const t = instant(film, S, nom, { sur: S.sur, defaut: t0 }); let y = zone.haut;
    if (logo) { const lh = Math.min((zone.bas - zone.haut) * 0.44, zone.l * 0.6 * logo.h / logo.l), ll = lh * logo.l / logo.h; ajoute({ genre: 'logo', t, x: zone.cx, y: y + lh / 2, l: ll, h: lh, son: 'pop' }); y += lh + 24 * u; }
    if (nom && !(logo && logo.l > logo.h * 2.2)) { const mots = nom.split(' '), bl = nom.length > 13 && mots.length > 1 ? morceaux(nom, [], 2) : [nom], r = pile(film, S, ajoute, { t0: t + (logo ? 0.18 : 0), bandes: bl.map((x, i) => ({ texte: x, couleur: i ? film.p.blanc : film.p.encre })), zone: { ...zone, haut: y, bas: S.texte ? mele(y, zone.bas, 0.72) : zone.bas }, taille: logo ? 104 : 158, sur: null }); y = r.bas + 12 * u; }
    if (S.texte && S.texte !== nom) pile(film, S, ajoute, { t0: t + 0.5, texte: S.texte, zone: { ...zone, haut: y }, taille: 74, sur: null });
    semer(film, S, t0 + 0.1, autour(film)).forEach((f, i) => ajoute({ ...f, son: i % 2 ? null : 'bulle', gain: 0.26 }));
  },
  objets(film, S, ajoute, t0) {
    const { L, H, u } = film, h = film.tete.haut / H, noms = (S.objets || []).map((o) => (typeof o === 'string' ? { nom: o } : o)); let bas = null;
    if (S.texte || S.bandes) bas = pile(film, S, ajoute, { t0, zone: { ...film.zone, bas: film.zone.haut + (film.zone.bas - film.zone.haut) * 0.42 }, taille: 104 }).bas;
    const y0 = bas ? bas / H + 0.055 : 0.115, dy = h - y0, pl = film.large ? [[0.1, 0.36, 210], [0.3, 0.52, 250], [0.48, 0.34, 210], [0.14, 0.72, 190], [0.46, 0.72, 200]] : noms.length <= 2 ? [[0.2, y0 + dy * 0.42, 260], [0.8, y0 + dy * 0.36, 270]] : [[0.19, y0 + dy * 0.62, 216], [0.8, y0 + dy * 0.38, 250], [0.1, h + 0.06, 170], [0.92, h + 0.05, 176], [0.48, y0 + dy * 0.2, 190]];
    let t = t0; noms.slice(0, 5).forEach((o, i) => { t = instant(film, S, o.sur || '', { sur: o.sur, apres: i ? t + 0.1 : t0, defaut: i ? t + 0.26 : t0 + 0.1 }); const [x, y, s] = pl[i]; ajoute({ genre: 'forme', t, nom: o.nom, x: x * L, y: y * H, s: s * u, rot: signe('ob', S.i, i) * 10, contour: 6 * u, depart: [(x < 0.5 ? -1 : 1) * 220 * u, 120 * u], son: 'pop', gain: 0.45 }); });
    [[0.52, y0 + 0.02, 74], [0.3, y0 + dy * 0.2, 46], [0.66, y0 + dy * 0.78, 52]].forEach(([x, y, s], i) => ajoute({ genre: 'forme', t: t0 + 0.2 + i * 0.12, nom: 'eclat', x: x * L, y: y * H, s: s * u, rot: 0, depart: [0, 0] }));
  },
  photos(film, S, ajoute, t0) {
    const { L, H, u, zone } = film, l = (S.photos || []).slice(0, 3), n = l.length, hz = zone.bas - zone.haut, base = Math.min(zone.l * (n === 1 ? 0.78 : 0.47), hz * (n === 1 ? 1.15 : 0.78));
    const pl = n === 1 ? [[0, 0.5, -2.5]] : n === 2 ? [[-0.25, 0.44, -5], [0.25, 0.56, 4.5]] : [[-0.255, 0.6, -6], [0.255, 0.54, 5.5], [0, 0.33, -1.5]]; let t = t0;
    l.forEach((f, i) => { t = instant(film, S, f.legende || '', { sur: f.sur, apres: i ? t + 0.18 : t0, defaut: i ? t + 0.42 : t0 + 0.08 }); const [x, y, r] = pl[i]; ajoute({ genre: 'photo', t, media: f.image, legende: f.legende, coul: [film.p.c, film.p.f, film.p.e][i % 3], x: zone.cx + x * zone.l, y: zone.haut + y * hz, l: base * (n === 3 && i === 2 ? 1.06 : 1), h: base * 0.76, rot: r, depart: [x * 900 * u || 0, -340 * u], son: 'clic', gain: 0.4 }); if (f.legende) film.son(t + 0.16, 'papier', 0.35); });
  },
  extrait(film, S, ajoute, t0) { const { H, L, zone } = film; if (S.texte || S.bandes) pile(film, S, ajoute, { t0, zone: { cx: film.large ? L * 0.34 : L * 0.48, l: film.large ? L * 0.6 : L * 0.9, haut: H * (film.large ? 0.5 : 0.56), bas: H * (film.large ? 0.8 : 0.735) }, taille: 128, ancre: 'bas' }); },
  mot(film, S, ajoute, t0) {
    const { L, H, u, zone, p } = film, m = String(S.mot || S.titre || S.texte || '').replace(/\*/g, ''), sur = S.surtitre || (S.mot ? S.texte : ''), t = instant(film, S, m, { sur: S.sur, defaut: t0 + (sur ? 0.3 : 0) });
    let s = 360 * u; const w = largeurDe(m, polTitre, 100, -0.05) / 100, max = film.large ? zone.l * 1.04 : L * 0.93; s = Math.min(s, max / w, (zone.bas - zone.haut) * 0.95);
    const y = film.large ? H * 0.5 : Math.min(film.tete.haut + s * 0.12, Math.max(zone.haut + s * 1.05 + (sur ? 130 * u : 0), film.tete.haut - s * 0.12)), x0 = zone.cx - (w * s) / 2, coul = [p.blanc, p.blanc, p.b, p.blanc, p.c, p.blanc, p.blanc, p.b]; const pas = [...m].map((_, i) => largeurDe([...m].slice(0, i).join('') || ' ', polTitre, s, -0.05) * (i ? 1 : 0)).concat(w * s);
    [...m].forEach((c, i) => { const lw = pas[i + 1] - pas[i], x = x0 + pas[i]; if (c.trim()) ajoute({ genre: 'lettre', derriere: true, t: t + i * 0.055, c, s, x: x + lw / 2, y, coul: coul[(i + S.i) % coul.length], rot: signe('lt', S.i, i) * 5, dy: signe('ly', S.i, i) * s * 0.045, son: i % 2 ? null : 'pop', gain: 0.4 }); });
    if (sur) pile(film, S, ajoute, { t0, texte: sur, zone: { ...zone, bas: y - s * 0.76 - 10 * u, haut: zone.haut }, taille: 92, sur: null, ancre: 'bas' });
    if (S.date) pile(film, S, ajoute, { t0: t + 0.4, bandes: [{ texte: S.date, couleur: p.b }], zone: { ...zone, haut: y + s * 0.02, bas: y + 130 * u }, taille: 84, sur: null });
  },
  lieu(film, S, ajoute, t0) {
    const { L, H, u, p } = film, plein = S.monde === 'plein', t = instant(film, S, S.nom || S.titre || '', { sur: S.sur, defaut: t0 + 0.35 });
    ajoute({ genre: 'epingle', t: t0 + 0.12, x: film.large ? L * 0.32 : plein ? L * 0.7 : film.zone.cx, y: plein ? H * 0.32 : film.zone.haut + 190 * u, s: 300 * u, son: 'coup', gain: 0.5 });
    const z = plein ? { cx: L * 0.5, l: L * 0.92, haut: H * 0.6, bas: H * 0.735 } : { ...film.zone, haut: film.zone.haut + 330 * u };
    pile(film, S, ajoute, { t0: t, bandes: [{ texte: S.nom || S.titre || S.texte }, S.adresse ? { texte: S.adresse, couleur: p.b } : null].filter(Boolean), zone: z, taille: 104, ancre: plein ? 'bas' : 'haut', sur: null });
  },
  calendrier(film, S, ajoute, t0) { const { zone, H } = film, hz = zone.bas - zone.haut, l = Math.min(zone.l * 0.84, hz * 1.5); ajoute({ genre: 'calendrier', t: instant(film, S, S.titre || '', { sur: S.sur, defaut: t0 }), x: zone.cx, y: zone.haut + hz * 0.5, l, h: l * 0.66, titre: S.titre || S.texte, jours: S.jours || [], rot: -2.4, son: 'papier_long' }); (S.jours || []).slice(0, 6).forEach((_, i) => film.son(t0 + 0.45 + i * 0.32, 'feutre', 0.4)); },
  prix(film, S, ajoute, t0) {
    const { zone, u, p } = film, l = (S.billets || []).slice(0, 3), hz = zone.bas - zone.haut, tit = S.texte ? 0.24 : 0, h = Math.min((hz * (1 - tit)) / Math.max(l.length, 1.6) * 0.88, zone.l * 0.31), w = zone.l * 0.97; let t = t0;
    if (S.texte) pile(film, S, ajoute, { t0, zone: { ...zone, bas: zone.haut + hz * tit }, taille: 88 });
    const y0 = zone.haut + hz * tit + h * 0.52;
    l.forEach((b, i) => { t = instant(film, S, b.nom, { sur: b.sur, apres: i ? t + 0.4 : t0, defaut: i ? t + 0.6 : t0 + 0.05 }); const tp = instant(film, S, b.prix, { sur: b.surPrix || b.prix, apres: t + 0.22, defaut: t + 0.35 }); ajoute({ genre: 'billet', t, tp, b, n: i + 1, x: zone.cx, y: y0 + i * h * 1.1, l: w, h, coul: [p.f, p.d, p.c][i % 3], rot: i % 2 ? 1.1 : -1.1, depart: [-900 * u, 0], son: 'papier_long' }); film.son(tp, 'coup', 0.5); t = tp; });
    if (S.badge) { const B = typeof S.badge === 'string' ? { texte: S.badge } : S.badge, tb = instant(film, S, B.texte, { sur: B.sur, apres: t + 0.35, defaut: t + 0.45 }); ajoute({ genre: 'badge', t: tb, B, x: zone.cx + zone.l * 0.36, y: y0 + (l.length - 1) * h * 1.1 + h * 0.52, R: 116 * u, son: 'eclat', gain: 0.55 }); }
    semer(film, S, t0 + 0.15, autour(film).slice(0, 4), ['tulipe', 'fleur', 'feuille', 'eclat', 'plus']).forEach((f) => ajoute(f));
  },
  chiffre(film, S, ajoute, t0) {
    const { zone, u, p } = film, hz = zone.bas - zone.haut; const r = MODELES.mot(film, { ...S, mot: String(S.valeur ?? S.titre ?? ''), surtitre: '', texte: '' }, (e) => ajoute({ ...e, derriere: false, y: zone.haut + hz * 0.56 }), t0);
    if (S.texte) pile(film, S, ajoute, { t0: t0 + 0.4, zone: { ...zone, haut: zone.haut + hz * 0.66 }, taille: 92 }); return r;
  },
  citation(film, S, ajoute, t0) { const r = pile(film, S, ajoute, { t0, taille: 96, zone: { ...film.zone, bas: film.zone.bas - (S.auteur ? 90 * film.u : 0) } }); if (S.auteur) pile(film, S, ajoute, { t0: r.fin + 0.4, bandes: [{ texte: S.auteur, couleur: film.p.b }], zone: { ...film.zone, haut: r.bas + 6 * film.u }, taille: 62, sur: null }); },
  action(film, S, ajoute, t0) {
    const { L, H, u, p } = film; MODELES.mot(film, { ...S, mot: S.mot || S.action || S.titre, texte: '', surtitre: S.surtitre }, ajoute, t0);
    if (S.lien || S.contact) { const t = instant(film, S, S.surLien || S.lien || S.contact, { sur: S.surLien, apres: t0 + 0.6, defaut: t0 + 0.9 }); ajoute({ genre: 'lien', t, texte: S.lien || S.contact, x: L / 2, y: H * (film.large ? 0.78 : 0.7), son: 'pop' }); const tf = instant(film, S, S.surFleches || '', { sur: S.surFleches, apres: t + 0.4, defaut: t + 0.5 }); if (S.fleches !== false && !film.large) ajoute({ genre: 'fleches', t: tf, x: L / 2, y: H * 0.875, son: 'glisse', gain: 0.35 }); }
  },
  fin(film, S, ajoute, t0) {
    const { L, H, u, p, d } = film, logo = film.fiches.logo, nom = S.titre || d.marque?.nom || '', moi = film.fiches.rush?.detoure && film.fiches.rush.sujet ? film.fiches.rush : null, im = film.fiches[S.image || S.media] || moi, t = t0 + 0.55, bas = im || S.objets?.length ? H * (film.large ? 0.98 : 0.67) : H * 0.8; let y = H * (film.large ? 0.12 : 0.075);
    const z = { cx: film.large && im ? L * 0.32 : L / 2, l: film.large ? L * 0.56 : L * 0.88 };
    if (logo) { const lh = Math.min(H * 0.17, z.l * 0.62 * logo.h / logo.l), ll = lh * logo.l / logo.h; ajoute({ genre: 'logo', t, x: z.cx, y: y + lh / 2, l: ll, h: lh, nu: true, son: 'pop' }); y += lh + H * 0.018; }
    if (nom && !(logo && logo.l > logo.h * 2.2)) { const h = H * (logo ? 0.07 : 0.1); ajoute({ genre: 'nom', t: t + 0.12, texte: nom, x: z.cx, y: y + h / 2, l: z.l, h, son: logo ? null : 'pop' }); y += h + H * 0.02; }
    const li = [].concat(S.lignes || (S.texte ? String(S.texte).split(/\s*[|\n]\s*/) : [])).filter(Boolean); let n = t + 0.3;
    if (li.length) { const h = Math.min(H * 0.2, (bas - y) * 0.52), r = pile(film, { ...S, debut: S.debut }, ajoute, { t0: n, bandes: li.slice(0, 3).map((x, i) => ({ texte: x.replace(/\*/g, ''), couleur: (x.includes('*') || (li.length === 1 && !i) || (i === 1 && !li.some((q) => q.includes('*')))) ? p.c : p.blanc })), zone: { ...z, haut: y, bas: y + h }, taille: 112, sur: null }); y = r.bas + H * 0.014; n = r.fin + 0.15; }
    if (S.lieu) { ajoute({ genre: 'ligne', t: n, texte: S.lieu, x: z.cx, y: y + 26 * u, l: z.l }); y += 62 * u; n += 0.12; }
    if (S.contact || S.lien || S.action) { const h = (S.action && (S.contact || S.lien) ? 172 : 128) * u; ajoute({ genre: 'pastilleFin', t: n + 0.1, haut: S.contact || S.lien ? S.action : null, texte: S.contact || S.lien || S.action, x: z.cx, y: y + h / 2 + 8 * u, l: z.l * 0.94, h, son: 'pop' }); y += h + 20 * u; }
    S.imageFin = im ? (im === moi ? 'rush' : S.image || S.media) : null; if (im === moi && moi) { S.pose = Math.max(0.2, S.debut * 0.45); film.utiliser(S.pose, S.pose); } S.tBas = t + 0.25; if (im) film.son(S.tBas, 'papier_long', 0.45);
    const f = film.large ? [[0.05, 0.12, 80], [0.62, 0.1, 70], [0.05, 0.86, 90], [0.6, 0.88, 80]] : [[0.09, 0.075, 74], [0.91, 0.08, 76], [0.09, 0.205, 78], [0.92, 0.215, 72]]; f.forEach(([x, yy, s], i) => ajoute({ genre: 'forme', t: t + 0.2 + i * 0.09, nom: ['etoile', 'fleur', 'tulipe', 'plus'][i], x: x * L, y: yy * H, s: s * u, rot: signe('fi', i) * 14, depart: [0, 0] }));
  },
};

// ---- dessin
function element(ctx, film, S, e, t) {
  const { p, u } = film, k = t - e.t; if (k <= 0) return; const cle = `${S.i}${e.x | 0}${e.y | 0}`;
  switch (e.genre) {
    case 'bande': coller(ctx, e.im, e.x, e.y, k, { rot: e.rot, cle, depart: e.depart }); break;
    case 'forme': { const im = objet(e.nom, e.s, { ...p, a: p.b }, e.contour || 0), q = pose(t, cle, 4); coller(ctx, { im }, e.x + pose(t, `${cle}x`, 4) * 3 * u, e.y + Math.sin(t * 1.7 + e.x) * 5 * u, k, { rot: e.rot + q * 2.2, cle, depart: e.depart, o: { f: 2.5, z: 0.4 } }); break; }
    case 'logo': { const im = film.medias.lire('logo', 0, 'f'); if (im) poser(ctx, e.x, e.y, { ech: plaquer(k), rot: pose(t, cle, 5) * 0.3, alpha: borne(k / 0.05) }, (c) => { if (!e.nu) { c.shadowColor = 'rgba(0,0,0,.28)'; c.shadowBlur = 24 * u; c.shadowOffsetY = 10 * u; } c.drawImage(im, -e.l / 2, -e.h / 2, e.l, e.h); }); break; }
    case 'photo': { const im = film.image(e.media, k), arr = 1 - Math.min(1, ressort(k, { f: 2, z: 0.8 })); poser(ctx, e.x + e.depart[0] * arr, e.y + e.depart[1] * arr, { rot: e.rot + arr * 14 + pose(t, cle, 4) * 0.35, ech: mele(0.7, 1, Math.min(1.04, ressort(k, { f: 2.4, z: 0.55 }))), alpha: borne(k / 0.05) }, (c) => tirage(c, im, e.l, e.h, { cle, zoom: 1.04 + k * 0.012 })); if (e.legende) coller(ctx, bande(`${cle}lg`, e.legende, { couleur: e.coul, encre: surCouleur(p, e.coul), taille: 66 * u, max: e.l * 0.96, u }), e.x + (e.rot < 0 ? -0.24 : 0.24) * e.l * (film.scenes[S.i].photos.length === 1 ? 0 : 1), e.y - e.h * 0.47, k - 0.16, { rot: -e.rot * 0.7, cle: `${cle}l` }); break; }
    case 'lettre': { const a = ressort(k, { f: 2.7, z: 0.42 }), y = e.y + e.dy + (1 - a) * e.s * 0.95; poser(ctx, e.x, y, { rot: e.rot * a + pose(t, cle, 5) * 0.8, ech: mele(0.5, 1, Math.min(a, 1.12)), alpha: borne(k / 0.06) }, (c) => { regler(c, polTitre, e.s, 0); c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.shadowColor = 'rgba(0,0,0,.42)'; c.shadowBlur = 26 * u; c.shadowOffsetY = 10 * u; c.fillStyle = e.coul; c.fillText(e.c, 0, 0); c.textAlign = 'left'; }); break; }
    case 'epingle': { const im = objet('epingle', e.s, p, 0), a = prog(k, 0, 0.3, courbes.entree2), r = k > 0.3 ? -Math.abs(Math.sin((k - 0.3) * 8)) * Math.exp(-(k - 0.3) * 6) * 60 * u : 0; ctx.save(); ctx.globalAlpha = 0.35 * a; ctx.fillStyle = '#000'; ctx.beginPath(); ctx.ellipse(e.x, e.y + e.s * 0.5, e.s * 0.2 * a, e.s * 0.06 * a, 0, 0, TAU); ctx.fill(); ctx.restore(); poser(ctx, e.x, e.y + e.s * 0.5 + mele(-700 * u, 0, a) + r, { alpha: borne(k / 0.05), echY: 1 - (k > 0.3 ? Math.exp(-(k - 0.3) * 14) * 0.18 : 0) }, (c) => c.drawImage(im, -im.width / 2, -im.height / 2 - e.s * 0.5)); break; }
    case 'calendrier': { const a = Math.min(1, ressort(k, { f: 2, z: 0.72 })); poser(ctx, e.x, e.y - (1 - ressort(k, { f: 2, z: 0.6 })) * 620 * u, { rot: e.rot - (1 - a) * 10 + pose(t, cle, 5) * 0.3 }, (c) => calendrier(c, e.l, e.h, k, { titre: e.titre, jours: e.jours, couleur: p.c, p })); break; }
    case 'billet': { const im = billet(`${cle}`, e.l, e.h, e.coul, p, e.b.icone, e.n), a = ressort(k, { f: 2.1, z: 0.68 }); poser(ctx, e.x + e.depart[0] * (1 - a), e.y, { rot: e.rot + (1 - Math.min(1, a)) * -5 + secousse(t, e.tp, 7, 0.4) * 1.1 }, (c) => {
      c.drawImage(im, -im.width / 2, -im.height / 2); const x0 = -e.l / 2 + e.h * 1.06, lib = e.l - e.h * 1.06 - e.h * 0.2; regler(c, polTexte, e.h * 0.17, -0.01); c.fillStyle = plusClair(p.encre, 0.12); c.fillText(e.b.nom, x0, -e.h * 0.2, lib);
      const kp = t - e.tp; if (kp > 0) { const unite = e.b.unite || '', tu = e.h * 0.16, wu = unite ? largeurDe(unite, polTexte, tu, 0) + e.h * 0.08 : 0, s = Math.min(e.h * 0.47, ((lib - wu) / largeurDe(e.b.prix, polTitre, 100, -0.045)) * 100), w = largeurDe(e.b.prix, polTitre, s, -0.045), q = plaquer(kp, { f: 3.4, z: 0.45 }); c.save(); c.translate(x0 + w / 2, e.h * 0.2); c.scale(q, q); regler(c, polTitre, s, -0.045); c.fillStyle = p.encre; c.fillText(e.b.prix, -w / 2, s * 0.24); c.restore(); if (unite) { c.save(); c.globalAlpha = prog(kp, 0.12, 0.2); regler(c, polTexte, tu, 0); c.fillStyle = plusSombre(e.coul, 0.08); c.fillText(unite, x0 + w + e.h * 0.09, e.h * 0.2 + s * 0.24); c.restore(); } }
    }); break; }
    case 'badge': { const im = pastille(cle, e.R, p.b, [e.B.texte, e.B.sous].filter(Boolean), p.encre); coller(ctx, { im }, e.x, e.y, k, { rot: -9 + k * 2.2, cle, o: { f: 2.8, z: 0.34 } }); break; }
    case 'lien': { const s = 62 * u, w0 = largeurDe(e.texte, polTexte, s, -0.02), kz = Math.min(1, (film.L * 0.8) / w0), w = w0 * kz + 110 * u, h = 128 * u; poser(ctx, e.x, e.y, { ech: plaquer(k) * (1 + 0.012 * Math.sin(t * 5)), rot: -0.6 }, (c) => { c.shadowColor = 'rgba(0,0,0,.4)'; c.shadowBlur = 26 * u; c.shadowOffsetY = 12 * u; c.fillStyle = '#FFFFFF'; arrondi(c, -w / 2, -h / 2, w, h, h / 2); c.fill(); c.shadowColor = 'transparent'; c.fillStyle = p.c; arrondi(c, -w / 2 + 9 * u, -h / 2 + 9 * u, w - 18 * u, h - 18 * u, h / 2); c.fill(); regler(c, polTexte, s * kz, -0.02); c.textAlign = 'center'; c.fillStyle = surCouleur(p, p.c); c.fillText(e.texte, 0, s * kz * 0.31); c.textAlign = 'left'; }); break; }
    case 'fleches': [[-1, 92, p.blanc, 0.12], [0, 150, p.b, 0], [1, 92, p.blanc, 0.24]].forEach(([x, s, c0, d]) => { const kk = k - d; if (kk <= 0) return; const s1 = s * u, saut = Math.abs(Math.sin((t - e.t - d) * 5.2)) * 26 * u, im = garder(`fl${s1 | 0}${c0}`, () => papierDecoupe([[-0.2, -0.5], [0.2, -0.52], [0.21, 0.04], [0.5, 0.02], [0.01, 0.52], [-0.5, 0.04], [-0.2, 0.03]].map(([a, b]) => [a * s1, b * s1 * 1.15]), c0, { dy: 9, flou: 18, ombre: 0.4, papier: 0.3 })); coller(ctx, { im }, e.x + x * 210 * u, e.y - saut, kk, { rot: x * -3, cle: `${cle}${x}` }); }); break;
    case 'nom': { const g = composer(e.texte, { police: polTitre, largeur: e.l, hauteur: e.h, max: e.h * 0.95, min: 20, lignesMax: e.texte.length > 16 ? 2 : 1, inter: -0.04, interligne: 0.95 }); poser(ctx, e.x, e.y, { ech: plaquer(k), alpha: borne(k / 0.06) }, (c) => { regler(c, polTitre, g.taille, -0.04); c.textAlign = 'center'; g.lignes.forEach((l, i) => { c.fillStyle = i ? melange(p.b, p.encre, 0.15) : p.encre; c.fillText(l.texte ?? l, 0, (i - (g.lignes.length - 1) / 2) * g.taille * 0.95 + g.taille * 0.31); }); c.textAlign = 'left'; }); break; }
    case 'ligne': { const s = Math.min(46 * u, (e.l / largeurDe(e.texte, polTexte, 100, 0)) * 100); ctx.save(); ctx.globalAlpha = prog(k, 0, 0.25); regler(ctx, polTexte, s, 0); ctx.textAlign = 'center'; ctx.fillStyle = p.encre; ctx.fillText(e.texte, e.x, e.y + s * 0.3 + (1 - prog(k, 0, 0.35)) * 24 * u); ctx.restore(); break; }
    case 'pastilleFin': poser(ctx, e.x, e.y, { ech: plaquer(k) * (k > 0.8 ? 1 + 0.014 * Math.sin((k - 0.8) * 4.4) : 1), rot: -0.7 }, (c) => { const w1 = Math.min(1, (e.l * 0.86) / largeurDe(e.texte, polTitre, 76 * u, -0.03)), s = 76 * u * w1, w = Math.max(largeurDe(e.texte, polTitre, s, -0.03) + 120 * u, e.l * 0.62); c.shadowColor = 'rgba(40,30,0,.28)'; c.shadowBlur = 26 * u; c.shadowOffsetY = 12 * u; c.fillStyle = p.b; arrondi(c, -w / 2, -e.h / 2, w, e.h, e.h / 2); c.fill(); c.shadowColor = 'transparent'; c.fillStyle = surCouleur(p, p.b); c.textAlign = 'center'; regler(c, polTitre, s, -0.03); c.fillText(e.texte, 0, s * 0.31 + (e.haut ? 24 * u : 0)); if (e.haut) { regler(c, polTexte, 36 * u, 0); c.fillText(e.haut, 0, -e.h * 0.2); } c.textAlign = 'left'; }); break;
    default: break;
  }
}

function fondFin(ctx, film, S, t) {
  const { L, H, u, p } = film; feuilleUnie(ctx, L, H, p.papier);
  if (!S.imageFin) { const im = garder(`cl${p.c}${L}`, () => { const pts = []; for (let x = -60; x <= L + 60; x += 40) pts.push([x, Math.sin(x / L * 5) * 26 * u]); return papierDecoupe([...pts, [L + 60, H * 0.3], [-60, H * 0.3]], p.c, { dy: -8, papier: 0.35 }); }); const a = ressort(t - S.tBas, { f: 1.8, z: 0.8 }); placer(ctx, im, 0, H * (film.large ? 0.9 : 0.88) + (1 - a) * H * 0.2); return; }
  const a = ressort(t - S.tBas, { f: 1.7, z: 0.78 }), F = film.fiches[S.imageFin], large = film.large, zx = large ? L * 0.6 : 0, zl = large ? L * 0.4 : L;
  if (!large) [[plusClair(p.c, 0.05), 0.755, 0.6], [plusSombre(p.c, 0.45), 0.93, 2.4]].forEach(([c, y, d], i) => { const im = garder(`co${c}${L}${i}`, () => { const pts = []; for (let x = -60; x <= L + 60; x += 40) pts.push([x, Math.sin(x / L * 3.2 + d) * 46 * u]); return papierDecoupe([...pts, [L + 60, H * 0.4], [-60, H * 0.4]], c, { dy: -8, papier: 0.35 }); }); const dess = () => placer(ctx, im, 0, H * y + (1 - a) * H * 0.3); if (!i || F.detoure) dess(); else S.devant = dess; });
  if (S.pose != null) { // sans photo donnée, la personne du film signe l'affiche, figée
    const [haut, , , g, d, bas] = F.sujet[Math.min(F.sujet.length - 1, Math.round((S.pose * F.ips / F.n) * (F.sujet.length - 1)))], b = Math.min(1, bas), k = Math.min((H * (large ? 0.78 : 0.36)) / ((b - haut) * F.h), (zl * 0.92) / ((d - g) * F.l)), x = zx + zl / 2 - ((g + d) / 2) * F.l * k, y = H * 1.004 - b * F.h * k + (1 - a) * H * 0.4;
    for (const genre of ['c', 'p']) { const q = film.image('rush', S.pose, genre); if (q) ctx.drawImage(q, x, y, F.l * k, F.h * k); } if (S.devant) S.devant(); return;
  }
  const im = film.image(S.imageFin, t - S.tBas, F.detoure ? 'p' : 'f'), c = F.detoure ? film.image(S.imageFin, t - S.tBas, 'c') : null;
  if (im) { if (F.detoure) { const h0 = large ? H * 0.8 : H * 0.31, k = Math.min((zl * 0.96) / F.l, h0 / F.h), l = F.l * k, h = F.h * k; const x = zx + (zl - l) / 2, y = H * 0.985 - h + (1 - a) * H * 0.35; if (c) ctx.drawImage(c, x, y, l, h); ctx.drawImage(im, x, y, l, h); } else { const l = large ? zl * 0.86 : L * 0.74, h = large ? H * 0.62 : H * 0.235; poser(ctx, zx + zl / 2, (large ? H * 0.5 : H * 0.842) + (1 - a) * H * 0.35, { rot: -2.2 }, (q) => tirage(q, im, l, h, { cle: 'fin', zoom: 1.02 + (t - S.tBas) * 0.008 })); } }
  if (S.devant) S.devant();
}

/** Le monde d'une scène à l'instant t, avec ses éléments. */
function monde(ctx, film, S, t, { personne = true } = {}) {
  const { L, H, p } = film, derriere = S.el.filter((e) => e.derriere), devant = S.el.filter((e) => !e.derriere), detoure = film.fiches.rush?.detoure;
  if (S.monde === 'fin') { fondFin(ctx, film, S, t); devant.forEach((e) => element(ctx, film, S, e, t)); return; }
  if (S.monde === 'plein') { const im = film.image(S.media, t - S.debut), F = film.fiches[S.media]; ctx.fillStyle = p.encre; ctx.fillRect(0, 0, L, H); if (im) couvrir(ctx, im, 0, 0, L, H, (F.photo ? 1.05 : 1.02) + (t - S.debut) * 0.022, S.cadrage?.[0] ?? 0.5, S.cadrage?.[1] ?? 0.42); film.bas(ctx, 0.72); devant.forEach((e) => element(ctx, film, S, e, t)); return; }
  if (S.recul && t >= S.recul) { // l'image filmée devient l'écran d'un appareil
    const a = ressort(t - S.recul, { f: 1.35, z: 0.74 }), scene = film.tampon('ecran', (x) => { film.rush(x, t); film.bas(x, 0.5); }), la = film.large ? 0.4 : 0.66, cy = film.large ? H * 0.52 : mele(film.zone.bas, H, 0.47), cx = film.large ? L * 0.75 : L / 2, k = mele(1, la, a), genre = S.appareil === true ? 'tablette' : S.appareil;
    rayons(ctx, L, H, t, S.fond, { cy });
    poser(ctx, mele(L / 2, cx, a), mele(H / 2, cy, a), { rot: -3.2 * a + pose(t, 'app', 5) * 0.12, ech: k }, (c) => appareil(c, genre, L, film.large ? H : H * 0.78, (x, l, h) => x.drawImage(scene, -L / 2, -h / 2 - H * mele(0.0, 0.17, Math.min(1, a)), L, H)));
    devant.forEach((e) => element(ctx, film, S, e, t)); return;
  }
  if (S.monde === 'rayons') { rayons(ctx, L, H, t, S.fond, { cx: film.tete.cx, cy: film.tete.haut + H * 0.1 }); const formes = devant.filter((e) => e.genre === 'forme'); derriere.concat(formes).forEach((e) => element(ctx, film, S, e, t)); if (personne && film.fiches.rush) { film.personne(ctx, t, { contour: 1, ombre: 1 }); film.bas(ctx, 0.62); } devant.filter((e) => e.genre !== 'forme').forEach((e) => element(ctx, film, S, e, t)); return; }
  film.rush(ctx, t);
  const photos = devant.filter((e) => e.genre === 'photo' || e.genre === 'calendrier'), autres = devant.filter((e) => !photos.includes(e));
  if (detoure && derriere.concat(photos).some((e) => t > e.t)) { derriere.concat(photos).forEach((e) => element(ctx, film, S, e, t)); film.personne(ctx, t); } else derriere.concat(photos).forEach((e) => element(ctx, film, S, e, t));
  film.bas(ctx, 0.74); autres.forEach((e) => element(ctx, film, S, e, t));
}

function scene(ctx, film, t) {
  const { L, H, u, p } = film, l = film.scenes; let i = l.length - 1; while (i > 0 && t < l[i].debut) i--;
  const S = l[i], N = l[i + 1], k = t - S.debut, T = S.passage, P = l[i - 1];
  // l'autocollant : le contour blanc apparaît juste avant que le décor ne change
  const suivant = N && (N.passage === 'dechirure' ? 0.36 : N.passage === 'monte' ? 0.2 : N.passage === 'couches' ? 0.42 : 0);
  if (N && t > N.debut - suivant && suivant) {
    const q = (t - (N.debut - suivant)) / suivant;
    if (N.passage === 'dechirure') { // la fissure s'ouvre un peu, tient, puis tout s'écarte
      const im = film.tampon('avant', (x) => monde(x, film, S, t)); monde(ctx, film, N, t); ecarter(ctx, im, L, H, fissure(L, H, N.i), 0.2 * courbes.sortie(borne(q * 1.6)), N.i); return;
    }
    if (N.passage === 'monte') { monde(ctx, film, S, t); film.personne(ctx, t, { contour: borne(q * 2) }); return; }
    if (N.passage === 'couches') { monde(ctx, film, S, t); monter(ctx, L, H, q * 0.62, [p.b, p.c, p.papier], N.i); return; }
  }
  if (T === 'dechirure' && k < 0.62) { const im = film.tampon('avant', (x) => monde(x, film, P, t)); monde(ctx, film, S, t); ecarter(ctx, im, L, H, fissure(L, H, S.i), 0.2 + 0.8 * prog(k, 0, 0.62, courbes.entree2), S.i); return; }
  if (T === 'monte' && k < TRANSITION) { // une feuille de couleur monte derrière la personne
    const q = prog(k, 0, TRANSITION, courbes.doux), im = film.tampon('apres', (x) => monde(x, film, S, t, { personne: false })), y = mele(H * 1.03, -H * 0.04, q); monde(ctx, film, P, t);
    ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.45)'; ctx.shadowBlur = 40 * u; ctx.fillStyle = '#FBF9F3'; const bord = (d) => { ctx.beginPath(); ctx.moveTo(-60, H + 90); for (let x = -60; x <= L + 60; x += 30) ctx.lineTo(x, y + d + Math.sin(x / L * 4.2 + S.i) * 26 * u + signe('mn', S.i, x) * 5 * u); ctx.lineTo(L + 60, H + 90); ctx.closePath(); }; bord(-14 * u); ctx.fill(); ctx.restore(); ctx.save(); bord(0); ctx.clip(); ctx.drawImage(im, 0, 0); ctx.restore();
    film.personne(ctx, t, { contour: 1, ombre: 1 }); film.bas(ctx, 0.62); S.el.filter((e) => e.genre !== 'forme' && !e.derriere).forEach((e) => element(ctx, film, S, e, t)); return;
  }
  if (T === 'glisse' && k < TRANSITION) { // le monde de papier glisse vers le haut et découvre l'image filmée
    const q = prog(k, 0, TRANSITION, courbes.doux), im = film.tampon('avant', (x) => monde(x, film, P, t, { personne: false })); monde(ctx, film, S, t); const y = -q * H * 1.05;
    ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.45)'; ctx.shadowBlur = 40 * u; const bord = (d) => { ctx.beginPath(); ctx.moveTo(-60, -90); for (let x = -60; x <= L + 60; x += 30) ctx.lineTo(x, H + y + d + Math.sin(x / L * 4.6 + S.i) * 24 * u + signe('gl', S.i, x) * 5 * u); ctx.lineTo(L + 60, -90); ctx.closePath(); }; ctx.fillStyle = '#FBF9F3'; bord(14 * u); ctx.fill(); ctx.restore(); ctx.save(); bord(0); ctx.clip(); ctx.drawImage(im, 0, y * 0.9); ctx.restore();
    if (S.monde === 'rush') { film.personne(ctx, t, { contour: 1 - q }); film.bas(ctx, 0.74); S.el.filter((e) => !e.derriere).forEach((e) => element(ctx, film, S, e, t)); } return;
  }
  if (T === 'iris' && k < 0.5) { const q = prog(k, 0, 0.5, courbes.doux), im = film.tampon('apres', (x) => monde(x, film, S, t)), R = Math.hypot(L, H) * 0.72 * q; monde(ctx, film, P, t); const cx = film.tete.cx, cy = film.tete.haut + H * 0.12, disque = (r) => { ctx.beginPath(); for (let a = 0; a <= 60; a++) { const g = (a / 60) * TAU; ctx.lineTo(cx + Math.cos(g) * r * (1 + signe('ir', a % 60) * 0.02), cy + Math.sin(g) * r * (1 + signe('is', a % 60) * 0.02)); } ctx.closePath(); }; ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.4)'; ctx.shadowBlur = 40; ctx.fillStyle = '#FBF9F3'; disque(R + 16 * u); ctx.fill(); ctx.restore(); ctx.save(); disque(R); ctx.clip(); ctx.drawImage(im, 0, 0); ctx.restore(); return; }
  if (T === 'page' && k < 0.42) { const q = prog(k, 0, 0.42, courbes.sortie), im = film.tampon('avant', (x) => monde(x, film, P, t)); ctx.save(); ctx.translate(-q * L * 0.3, 0); ctx.drawImage(im, 0, 0); ctx.restore(); ctx.fillStyle = voile('#000000', 0.35 * q); ctx.fillRect(0, 0, L, H); ctx.save(); ctx.translate((1 - q) * L * 1.03, 0); ctx.rotate((1 - q) * 0.05); ctx.shadowColor = 'rgba(0,0,0,.6)'; ctx.shadowBlur = 50; ctx.fillStyle = '#FBF9F3'; ctx.fillRect(-16 * u, -40, L + 80, H + 80); ctx.shadowColor = 'transparent'; const n = film.tampon('apres', (x) => monde(x, film, S, t)); ctx.drawImage(n, 0, 0); ctx.restore(); return; }
  if (T === 'coupe' && k < 0.24) { const z = 1 + 0.07 * (1 - prog(k, 0, 0.24)); ctx.save(); ctx.translate(L / 2, H / 2); ctx.scale(z, z); ctx.translate(-L / 2, -H / 2); monde(ctx, film, S, t); ctx.restore(); return; }
  if (T === 'suite' && k < 0.3 && P && P.monde === 'rush') { // les papiers de la scène précédente s'envolent
    const q = prog(k, 0, 0.3, courbes.entree2); monde(ctx, film, S, t); ctx.save(); ctx.translate(0, -q * H * 0.62); ctx.rotate(-q * 0.05); P.el.filter((e) => !['lien', 'fleches'].includes(e.genre)).forEach((e) => element(ctx, film, P, e, t)); ctx.restore(); if (P.el.some((e) => e.derriere) && film.fiches.rush?.detoure) film.personne(ctx, t); return;
  }
  if (T === 'couches' && k < 0.42) { monde(ctx, film, S, t); monter(ctx, L, H, 0.62 + 0.38 * (k / 0.42), [p.b, p.c, p.papier], S.i); return; }
  monde(ctx, film, S, t);
}

export default {
  id: 'collage-vivant',
  preparer,
  dessiner: (ctx, film, t) => peindre(film, ctx, () => { ctx.save(); scene(ctx, film, t); const S = [...film.scenes].reverse().find((s) => t >= s.debut) || film.scenes[0]; if (S.monde !== 'fin' && !(film.scenes[S.i + 1]?.monde === 'fin' && t > film.scenes[S.i + 1].debut - 0.42)) sousTitres(ctx, film, t, { police: polTitre }); ctx.restore(); }),
};
