// Arrêt héros : l'action se fige, le décor devient une affiche, un nom géant passe derrière la personne, puis tout repart.
import { TAU, borne, bruit1, courbes, graine, lisible, luminance, mele, melange, plusClair, plusSombre, prog, signe, voile } from '../styles/noyau.js';
import { couvrir, garder, grain, lutin, papierDecoupe, poser, toile } from '../styles/matieres.js';
import { composer, largeurDe, regler } from '../styles/texte.js';
import { police } from '../styles/polices.js';
import { peindre, sousTitres } from './commun.js';
import { pose, ressort } from './socle.js';

const gros = police('V Archivo', 900, { etendue: 'extra-condensed' }), large = police('V Archivo', 900, { etendue: 'expanded' }), moyen = police('V Archivo', 800, { etendue: 'semi-condensed' }), main = police('V Craie', 400);
const TEMPS = 60 / 100;

function preparer(film) {
  const { d, scenes } = film, voix = film.mots.length > 0, dispo = Object.keys(film.fiches).filter((k) => k !== 'logo'), figes = dispo.filter((k) => film.fiches[k].detoure), tous = figes.length ? figes : dispo; let t = 0, n = 0; const lu = {};
  scenes.forEach((S, i) => {
    const fin = S.modele === 'fin', id = S.media || (film.fiches.rush && voix ? 'rush' : tous[n++ % tous.length]); S.id = id; const F = film.fiches[id], total = F ? F.n / F.ips : 0;
    if (!voix) { const nb = String(S.titre || S.texte || '').split(/\s+/).length + (S.points?.length || 0) * 2; S.debut = t; S.fin = t + (fin ? 6 : Math.min(8, Math.max(5, Math.ceil(nb * 0.7) + 3))) * TEMPS; t = S.fin; }
    // l'action avance d'une scène à l'autre ; elle se fige sur un temps fort
    const jeu = fin || F?.photo ? 0 : Math.min((S.fin - S.debut) * 0.36, 2 * TEMPS); if (S.arret === undefined) S.arret = Number.isFinite(S.gel) ? S.gel : null; S.gel = S.debut + jeu; // « gel » écrit par la personne : seconde du plan où l'image se fige
    if (id === 'rush' && voix) { S.depuis = S.debut; S.image = S.gel; } else { const a = lu[id] ?? (Number(S.depuis) || 0), v = 1.35; S.vitesse = v; S.image = Math.min(total - 0.04, S.arret ?? (a + jeu * v > total ? 0 : a) + jeu * v); S.depuis = Math.max(0, S.image - jeu * v); lu[id] = S.image + 0.3; }
    if (!fin || S.media) film.utiliser(S.image, S.image, id);
    const g = S.gel; if (jeu) { film.son(S.debut, i ? 'souffle' : 'tambour', 0.45); film.son(g - 0.5, 'aspire', 0.4); }
    film.son(g, 'impact', 0.9); film.son(g + 0.02, 'obturateur', 0.55); film.son(g + 0.16, 'souffle', 0.35); if (!fin) { film.son(g + 0.42, 'tampon', 0.6); (S.points || []).slice(0, 3).forEach((_, k) => film.son(g + 0.7 + k * TEMPS / 2, 'machine', 0.5, 0.3)); } else { film.son(g + 0.7, 'tampon', 0.6); film.son(g + 1.15, 'tampon', 0.6); }
  });
  film.duree = d.duree && voix ? film.duree : Math.max(...scenes.map((s) => s.fin));
}

/** Place le sujet d'un média : tête et épaules bien visibles, assez de place pour le nom. */
function placer(film, F, i = 0, part = 0.74) {
  const { L, H } = film, c = Math.max(L / F.l, H / F.h), s = F.sujet?.[Math.min(F.sujet.length - 1, i)] || F.sujet?.[0]; if (!s) return { k: c, x: (L - F.l * c) / 2, y: (H - F.h * c) / 2, tete: { haut: H * 0.3, cx: L / 2, bas: H }, c };
  const [haut, cx, , g, d, bas] = s, corps = Math.max(0.2, Math.min(1, bas) - haut) * F.h, larg = Math.max(0.1, d - g) * F.l; let k = Math.min((H * (film.large ? 0.86 : part)) / corps, (L * (film.large ? 0.5 : 0.96)) / larg); k = borne(k, c * 0.72, c * 1.7);
  const vx = film.large ? L * 0.64 : L * 0.5; return { k, x: vx - ((g + d) / 2) * F.l * k, y: H * (bas > 0.96 ? 1.004 : 0.94) - Math.min(1, bas) * F.h * k, tete: { haut: H * (bas > 0.96 ? 1.004 : 0.94) - corps * k, cx: vx - ((g + d) / 2 - cx) * F.l * k, bas: H }, c };
}

/** Trame d'imprimerie de la couleur du décor. */
function trame(film, im, F, cle, encre, fond) {
  const { L, H, u } = film; return garder(`tr|${film.d.style}|${cle}|${encre}|${fond}|${L}`, () => {
    const pas = 15 * u, nx = Math.ceil(L / pas) + 2, ny = Math.ceil(H / pas) + 2, p = toile(nx, ny), x = p.getContext('2d', { willReadFrequently: true }); couvrir(x, im, 0, 0, nx, ny, 1.06); const o = x.getImageData(0, 0, nx, ny).data;
    return lutin(L, H, (c) => { c.fillStyle = fond; c.fillRect(0, 0, L, H); c.fillStyle = encre; c.beginPath(); for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const q = (j * nx + i) * 4, v = 1 - (o[q] * 0.3 + o[q + 1] * 0.59 + o[q + 2] * 0.11) / 255, r = pas * 0.62 * borne(v * 1.15 - 0.12) ** 0.8; if (r > 0.6 * u) { const X = i * pas + (j % 2 ? pas / 2 : 0), Y = j * pas; c.moveTo(X + r, Y); c.arc(X, Y, r, 0, TAU); } } c.fill(); });
  });
}
/** Trait de pinceau sec, large et irrégulier. */
function pinceau(l, h, couleur, g) {
  return garder(`pi${l | 0}${h | 0}${couleur}${g}`, () => lutin(l * 1.2, h * 1.6, (c) => { const r = graine(`pin${g}`); c.translate(l * 0.1, h * 0.3); c.strokeStyle = couleur; c.lineCap = 'round'; for (let i = 0; i < 46; i++) { const y = (i / 45) * h, b = bruit1(`${g}${i}`), a = r() * l * 0.1, z = l * (0.88 + r() * 0.16); c.lineWidth = h / 45 * (1.2 + r() * 1.9); c.globalAlpha = 0.78 + r() * 0.22; c.beginPath(); for (let x = a; x < z; x += l / 26) { if (x > l * 0.72 && r() < 0.06 + (x / l - 0.72) * 0.9) { c.stroke(); c.beginPath(); continue; } c.lineTo(x, y + b(x / l * 3) * h * 0.05 + Math.sin(x / l * 3) * h * 0.05); } c.stroke(); } }));
}
/** Entoure ou souligne à la main, en se traçant. */
function griffe(ctx, pts, k, e, couleur) { const n = Math.max(2, Math.ceil(pts.length * k)); if (k <= 0) return; ctx.save(); ctx.strokeStyle = couleur; ctx.lineCap = ctx.lineJoin = 'round'; for (const [d, a] of [[0, 1], [e * 0.25, 0.75]]) { ctx.globalAlpha = a; ctx.lineWidth = e * (d ? 0.5 : 1); ctx.beginPath(); pts.slice(0, n).forEach(([x, y]) => ctx.lineTo(x + d, y + d * 0.6)); ctx.stroke(); } ctx.restore(); }

function jouer(ctx, film, S, t) {
  const { L, H } = film, F = film.fiches[S.id], im = film.image(S.id, S.depuis + (t - S.debut) * (S.vitesse || 1)); ctx.fillStyle = '#000'; ctx.fillRect(0, 0, L, H); if (!im) return; const P = placer(film, F), z = 1 + 0.05 * prog(t, S.debut, Math.max(0.2, S.gel - S.debut), courbes.entree2), k = Math.max(P.c, Math.min(P.k, P.c * 1.12)) * z, x = borne((P.tete.cx - (P.tete.cx - P.x) / P.k * k), L - F.l * k, 0), y = borne(P.y, H - F.h * k, 0);
  const e = t - S.debut, b = S.i && e < 0.12 ? 1 - e / 0.12 : 0; if (b > 0) for (let i = 0; i < 6; i++) { ctx.globalAlpha = 1 / (i + 1); ctx.drawImage(im, x + b * L * (0.1 + i * 0.07), y, F.l * k, F.h * k); } else ctx.drawImage(im, x, y, F.l * k, F.h * k); ctx.globalAlpha = 1;
}

function figer(ctx, film, S, t) {
  const { L, H, u, p } = film, F = film.fiches[S.id], k = t - S.gel, C = p.scenes[S.i % p.scenes.length], P = placer(film, F, Math.round(S.image * F.ips / Math.max(1, F.n) * ((F.sujet?.length || 1) - 1)), String(S.titre || S.nom || S.mot || S.texte || '').includes(' ') ? 0.64 : 0.72), im = film.image(S.id, S.image), entier = F.detoure && (F.sujet?.[0]?.[0] ?? 0) > 0.02, /* tête coupée par le cadre : la photo reste rectangulaire */ pe = entier ? film.image(S.id, S.image, 'p') : null, co = entier ? film.image(S.id, S.image, 'c') : null;
  const a = ressort(k, { f: 2.2, z: 0.55 }), lent = 1 + 0.018 * k; ctx.fillStyle = C.fond; ctx.fillRect(0, 0, L, H);
  if (im) { const T = trame(film, im, F, `${S.i}${S.id}${S.image.toFixed(2)}`, C.encre, C.fond), z = mele(1.12, 1.03, courbes.sortie(borne(k / 0.5))) + k * 0.006; ctx.save(); ctx.globalAlpha = 0.5; ctx.translate(L / 2, H / 2); ctx.scale(z, z); ctx.drawImage(T, -L / 2, -H / 2); ctx.restore(); }
  { const tr = pinceau(L * 1.15, H * (film.large ? 0.36 : 0.2), C.trait, S.i), q = prog(k, 0.1, 0.34, courbes.sortie3), y = film.large ? H * 0.52 : P.tete.haut + H * 0.17; ctx.save(); ctx.translate(L / 2, y); ctx.rotate(-0.09); ctx.beginPath(); ctx.rect(-L, -H, L * 2 * q, H * 2); ctx.clip(); ctx.drawImage(tr, -tr.width / 2, -tr.height / 2); ctx.restore(); }
  const nom = String(S.titre || S.nom || S.mot || S.texte || '').replace(/\*/g, '').toUpperCase(), lignes = (() => { const m = nom.split(' '); if (m.length < 2) return [nom]; let b = [nom], best = 1e9; for (let i = 1; i < m.length; i++) { const x = [m.slice(0, i).join(' '), m.slice(i).join(' ')], c = Math.max(...x.map((q) => q.length)); if (c < best) { best = c; b = x; } } return film.large && nom.length < 9 ? [nom] : b; })();
  // le nom géant, entre le décor et la personne
  const dispo = film.large ? H * 0.82 : Math.max(H * 0.2, P.tete.haut - H * (lignes.length > 1 ? 0.065 : 0.025)), tailles = lignes.map((l) => Math.min((L * (film.large ? 0.92 : 0.9)) / (largeurDe(l, gros, 100, -0.02) / 100), dispo / lignes.length / 0.8)); let y = film.large ? H * 0.5 - tailles.reduce((s, x) => s + x * 0.8, 0) / 2 : H * 0.065 + Math.max(0, dispo - tailles.reduce((s, x) => s + x * 0.8, 0)) * 0.3;
  lignes.forEach((l, i) => { const s = tailles[i], q = ressort(k - 0.08 - i * 0.08, { f: 2.3, z: 0.62 }), dx = (1 - q) * L * (i % 2 ? 0.9 : -0.9) + (i % 2 ? -1 : 1) * k * 7 * u; if (q !== 0) { ctx.save(); ctx.translate(L / 2 + dx, y + s * 0.76); regler(ctx, gros, s, -0.02); ctx.textAlign = 'center'; ctx.fillStyle = C.ombre; ctx.fillText(l, 9 * u, 9 * u); ctx.fillStyle = C.nom; ctx.fillText(l, 0, 0); ctx.restore(); } y += s * 0.8; });
  // la personne : échos de couleur, contour épais, puis elle
  if (pe) { const z = mele(0.96, 1.035, a) * lent, w = F.l * P.k, h = F.h * P.k, ax = P.tete.cx, ay = H, dess = (i, dx, dy) => { ctx.save(); ctx.translate(ax + dx, ay + dy); ctx.scale(z, z); ctx.translate(-ax, -ay); ctx.drawImage(i, P.x, P.y, w, h); ctx.restore(); }; const ec = Math.min(1, ressort(k - 0.05, { f: 2, z: 0.7 }));
    [[C.echo2, -78, 8], [C.echo1, -38, 4]].forEach(([c, dx, dy], i) => { const s = garder(`ec|${S.i}|${S.id}|${S.image.toFixed(2)}|${c}`, () => lutin(Math.round(F.l / 2), Math.round(F.h / 2), (x) => { x.drawImage(pe, 0, 0, F.l / 2, F.h / 2); x.globalCompositeOperation = 'source-in'; x.fillStyle = c; x.fillRect(0, 0, F.l, F.h); })); dess(s, dx * u * ec * (film.large ? 1.4 : 1), dy * u); });
    if (co) for (let i = 0; i < 6; i++) { const g = (i / 6) * TAU; dess(co, Math.cos(g) * 5 * u, Math.sin(g) * 5 * u); } dess(pe, 0, 0); } else if (im) { const l = L * (film.large ? 0.4 : 0.78), h = film.large ? H * 0.74 : H * 0.44; poser(ctx, film.large ? L * 0.68 : L / 2, film.large ? H * 0.52 : H * 0.68, { rot: -3, ech: mele(0.8, 1, a) }, (c) => { c.shadowColor = 'rgba(0,0,0,.4)'; c.shadowBlur = 40 * u; c.fillStyle = '#fff'; c.fillRect(-l / 2 - 14 * u, -h / 2 - 14 * u, l + 28 * u, h + 28 * u); c.shadowColor = 'transparent'; c.beginPath(); c.rect(-l / 2, -h / 2, l, h); c.clip(); couvrir(c, im, -l / 2, -h / 2, l, h, 1.03 + k * 0.01); }); }
  // étiquettes au premier plan
  const role = S.titre || S.nom || S.mot ? String(S.texte || '').replace(/\*/g, '') : '', pts = (S.points || []).slice(0, 3), bx = film.large ? L * 0.06 : L * 0.065; let by = film.large ? H * 0.74 : H * (pts.length ? 0.7 : 0.77);
  if (role) { const q = ressort(k - 0.42, { f: 2.8, z: 0.5 }), s = Math.min(74 * u, (L * (film.large ? 0.42 : 0.78)) / (largeurDe(role, moyen, 100, -0.01) / 100)); if (k > 0.42) poser(ctx, bx, by, { rot: -3.2, ech: mele(0.6, 1, q) }, (c) => { const w = largeurDe(role, moyen, s, -0.01); c.fillStyle = C.plaque; c.shadowColor = 'rgba(0,0,0,.35)'; c.shadowBlur = 24 * u; c.shadowOffsetY = 10 * u; c.fillRect(0, -s * 0.72, w + s * 0.7, s * 1.34); c.shadowColor = 'transparent'; regler(c, moyen, s, -0.01); c.fillStyle = lisible(C.plaque, ['#FFFFFF', '#101010'], 3); c.fillText(role, s * 0.35, s * 0.3); }); by += s * 1.5; }
  pts.forEach((x, i) => { const q = prog(k, 0.7 + i * TEMPS / 2, 0.22, courbes.sortie), s = Math.min(54 * u, (L * (film.large ? 0.4 : 0.8)) / (largeurDe(x, moyen, 100, 0) / 100)); if (q > 0) { ctx.save(); ctx.translate(bx + (1 - q) * -60 * u, by + i * s * 1.5); ctx.rotate(-0.035); ctx.globalAlpha = q; const w = largeurDe(x, moyen, s, 0); ctx.fillStyle = '#FFFFFF'; ctx.fillRect(0, -s * 0.66, (w + s * 0.6) * q, s * 1.26); regler(ctx, moyen, s, 0); ctx.fillStyle = '#101010'; ctx.fillText(x, s * 0.3, s * 0.28); ctx.restore(); } });
  if (!film.large || !pts.length) { const cx = P.tete.cx + (film.large ? 0.13 : 0.27) * L, cy = P.tete.haut + H * 0.05, q = prog(k, 0.5, 0.3, courbes.ligne); [-0.5, 0, 0.5].forEach((d, i) => { const g = -0.75 + d, r0 = 40 * u, r1 = (110 - Math.abs(d) * 30) * u, kk = borne(q * 3 - i); griffe(ctx, [[cx + Math.cos(g) * r0, cy + Math.sin(g) * r0], [cx + Math.cos(g) * r1, cy + Math.sin(g) * r1]], kk > 0 ? 1 : 0, 13 * u, C.nom); }); }
  grain(ctx, L, H, t, 0.12, 12, 'multiply');
}

/** Toutes les personnes du film, réunies en bas de l'affiche finale. */
function equipe(ctx, film, S, k, C) {
  const { L, H, u } = film, vus = new Map(); film.scenes.slice(0, S.i).forEach((s) => { const F = film.fiches[s.id]; if (F?.detoure && (F.sujet?.[0]?.[0] ?? 0) > 0.02) vus.set(s.id, s); }); const l = [...vus.values()].slice(-4), n = l.length; if (!n) return;
  l.map((s, i) => [s, i]).sort((a, b) => Math.abs(b[1] - (n - 1) / 2) - Math.abs(a[1] - (n - 1) / 2)).forEach(([s, i]) => { const F = film.fiches[s.id], pe = film.image(s.id, s.image, 'p'), co = film.image(s.id, s.image, 'c'); if (!pe) return; const [haut, cx, tl, , , bas] = F.sujet[Math.round(s.image * F.ips / Math.max(1, F.n) * (F.sujet.length - 1))] || F.sujet[0];
    // têtes à la même taille et au même niveau : aucun visage n'en cache un autre ; un corps trop long sort par le bas
    const grand = film.large, tete = Math.min(L * [0.44, 0.36, 0.27, 0.21][n - 1], H * 0.27), ligne = H * ((grand ? 0.5 : 0.565) + 0.018 * Math.abs(i - (n - 1) / 2)), corps = (Math.min(1, bas) - haut) * F.h, a = ressort(k - 0.25 - i * 0.14, { f: 2, z: 0.62 });
    let z = Math.min(tete / Math.max(0.05, tl) / F.l, 2 * Math.max(L / F.l, H / F.h)); z = Math.min(z * 1.35, Math.max(z, (H * 1.005 - ligne) / corps));
    const x = L * [[0.5], [0.28, 0.72], [0.19, 0.5, 0.81], [0.13, 0.38, 0.62, 0.87]][n - 1][i] - cx * F.l * z, y = Math.max(ligne, H * 1.005 - corps * z) - haut * F.h * z + (1 - a) * H * 0.5;
    const o = garder(`eq|${s.id}|${C.echo1}`, () => lutin(Math.round(F.l / 2), Math.round(F.h / 2), (c) => { c.drawImage(pe, 0, 0, F.l / 2, F.h / 2); c.globalCompositeOperation = 'source-in'; c.fillStyle = C.echo1; c.fillRect(0, 0, F.l, F.h); })); ctx.drawImage(o, x - 26 * u, y, F.l * z, F.h * z); if (co) ctx.drawImage(co, x, y, F.l * z, F.h * z); ctx.drawImage(pe, x, y, F.l * z, F.h * z); });
}

function affiche(ctx, film, S, t) {
  const { L, H, u, p, d } = film, k = t - S.gel, C = p.scenes[S.i % p.scenes.length], F = film.fiches[S.id]; if (S.media && F?.detoure) { figer(ctx, film, { ...S, titre: S.titre || d.marque?.nom, texte: '' }, t); } else { ctx.fillStyle = C.fond; ctx.fillRect(0, 0, L, H); const im = F && film.image(S.id, S.image); if (im) { ctx.globalAlpha = 0.28; ctx.drawImage(trame(film, im, F, `fin${S.id}`, C.encre, C.fond), 0, 0); ctx.globalAlpha = 1; } const nom = String(S.titre || d.marque?.nom || S.texte || '').toUpperCase(), g = composer(nom, { police: gros, largeur: L * 0.9, hauteur: H * (film.large ? 0.36 : 0.3), max: H * 0.3, min: 60 * u, lignesMax: 3, inter: -0.02, interligne: 0.82 }); const n = g.lignes.length; g.lignes.forEach((l, i) => { const q = ressort(k - i * 0.1, { f: 2.3, z: 0.6 }); ctx.save(); ctx.translate(L / 2 + (1 - q) * L * (i % 2 ? 0.8 : -0.8), H * (film.large ? 0.24 : 0.2) + (i - (n - 1) / 2) * g.taille * 0.82 + g.taille * 0.35); regler(ctx, gros, g.taille, -0.02); ctx.textAlign = 'center'; ctx.fillStyle = C.ombre; ctx.fillText(l.texte ?? l, 9 * u, 9 * u); ctx.fillStyle = C.nom; ctx.fillText(l.texte ?? l, 0, 0); ctx.restore(); }); equipe(ctx, film, S, k, C); grain(ctx, L, H, t, 0.12, 12, 'multiply'); }
  const l = [S.titre || d.marque?.nom ? String(S.texte || '').replace(/\*/g, '') : '', S.action, S.contact || S.lien].filter(Boolean); let y = H * (S.media && F?.detoure ? 0.68 : film.large ? 0.5 : 0.4);
  l.forEach((x, i) => { const q = ressort(k - 0.7 - i * 0.42, { f: 2.8, z: 0.5 }), der = i === l.length - 1, s = Math.min((der ? 84 : 62) * u, (L * 0.8) / (largeurDe(x, moyen, 100, 0) / 100)); if (k > 0.7 + i * 0.42) poser(ctx, L / 2, y, { rot: i % 2 ? 1.6 : -2.2, ech: mele(0.6, 1, q) }, (c) => { const w = largeurDe(x, moyen, s, 0) + s * 0.8; c.fillStyle = der ? C.plaque : '#FFFFFF'; c.shadowColor = 'rgba(0,0,0,.35)'; c.shadowBlur = 26 * u; c.shadowOffsetY = 10 * u; c.fillRect(-w / 2, -s * 0.7, w, s * 1.4); c.shadowColor = 'transparent'; regler(c, moyen, s, 0); c.textAlign = 'center'; c.fillStyle = der ? lisible(C.plaque, ['#FFFFFF', '#101010'], 3) : '#101010'; c.fillText(x, 0, s * 0.3); c.textAlign = 'left'; }); y += s * 1.72; });
}

function scene(ctx, film, t) {
  const { L, H } = film, S = film.scenes.findLast((s) => t >= s.debut - 1e-4) || film.scenes[0], k = t - S.gel;
  if (t < S.gel) { jouer(ctx, film, S, t); film.bas(ctx, 0.55, '#000000'); } else if (S.modele === 'fin') affiche(ctx, film, S, t); else figer(ctx, film, S, t);
  if (k >= 0 && k < 0.1) { ctx.fillStyle = `rgba(255,255,255,${0.9 * (1 - k / 0.1)})`; ctx.fillRect(0, 0, L, H); }
}
export default { id: 'arret-heros', preparer, dessiner: (ctx, film, t) => peindre(film, ctx, () => { ctx.save(); scene(ctx, film, t); const S = film.scenes.findLast((s) => t >= s.debut); if (S && t < S.gel) sousTitres(ctx, film, t, { police: moyen, inter: 0, fond: film.p.vif }); ctx.restore(); }) };
