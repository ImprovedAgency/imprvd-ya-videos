// Papier déchiré : un carnet d'atelier. Feuilles déchirées, bandes de papier, trait de feutre, tremblement à 6 images par seconde.
import { borne, cran, courbes, melange, plusSombre, prog, signe, lisible, TAU, graine, franc } from './noyau.js';
import { composer, ecrire, regler, BASE, milliers } from './texte.js';
import { arrondi, autocollant, ciseaux, coller, couvrir, dechirure, ecranApp, feuille, garder, lutin, papierDecoupe, polygone, poserTuile, rondDechire, telephonePlat, tuilePapier, vignette, grain } from './matieres.js';
import { police } from './polices.js';
import { contenuFin, lireNombre, rect } from './modeles.js';

const gras = police('V Jakarta', 800), demi = police('V Jakarta', 700);
const arrivee = (t, d = 0.34) => prog(t, 0, d, courbes.sortie);
const tremble = (S, cle, t, a = 1) => [signe(S.cle, cle, 'x', cran(t)) * 2.2 * a * S.u, signe(S.cle, cle, 'y', cran(t)) * 2.2 * a * S.u, signe(S.cle, cle, 'r', cran(t)) * 0.45 * a];

/** Courbes de niveau, comme une carte : motif très léger des feuilles. */
function relief(l, h, g) {
  return garder(`relief${l | 0}x${h | 0}${g}`, () => lutin(l, h, (c, L, H) => {
    const r = graine(`relief${g}`), n = 5, bosses = Array.from({ length: n * 2 }, () => [r() * L, r() * H, 160 + r() * 300, r() * 2 - 0.7]);
    const pas = 14, nx = Math.ceil(L / pas) + 1, ny = Math.ceil(H / pas) + 1, v = new Float32Array(nx * ny);
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { let s = 0; for (const [x, y, q, f] of bosses) s += f * Math.exp(-((i * pas - x) ** 2 + (j * pas - y) ** 2) / (2 * q * q)); v[j * nx + i] = s * 7; }
    c.strokeStyle = '#fff'; c.lineWidth = 2.4; c.lineCap = 'round'; c.beginPath();
    for (let niveau = -8; niveau < 16; niveau += 0.55) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
      const a = v[j * nx + i] - niveau, b = v[j * nx + i + 1] - niveau, d = v[(j + 1) * nx + i + 1] - niveau, e = v[(j + 1) * nx + i] - niveau, p = [];
      if (a * b < 0) p.push([i + a / (a - b), j]); if (b * d < 0) p.push([i + 1, j + b / (b - d)]); if (e * d < 0) p.push([i + e / (e - d), j + 1]); if (a * e < 0) p.push([i, j + a / (a - e)]);
      for (let k = 0; k + 1 < p.length; k += 2) { c.moveTo(p[k][0] * pas, p[k][1] * pas); c.lineTo(p[k + 1][0] * pas, p[k + 1][1] * pas); }
    }
    c.stroke();
  }));
}
function feuilleMotif(S, l, h, couleur, g, force = 0.13) {
  return garder(`fm${couleur}${l | 0}x${h | 0}${g}`, () => { const f = feuille(l, h, couleur, 0.5), c = f.getContext('2d'); c.globalAlpha = force; c.drawImage(relief(l, h, g), 0, 0); return f; });
}
/** Pied de page : une feuille blanche déchirée, puis une feuille de couleur. */
function pied(S, couleur, g) {
  const h = S.H * (S.large ? 0.2 : 0.23), m = 60;
  return garder(`pied${couleur}${S.L}x${S.H}${g}`, () => lutin(S.L + m * 2, h + 90, (c, L, H) => {
    const bord = (y, k, a) => [...dechirure(0, L, y, `${g}${k}`, a), [L + 20, H + 40], [-20, H + 40]];
    c.save(); c.shadowColor = 'rgba(0,0,0,.42)'; c.shadowBlur = 34; c.shadowOffsetY = -6; c.fillStyle = S.pal.papier; polygone(c, bord(62, 'b', 20)); c.fill(); c.restore();
    c.save(); polygone(c, bord(62, 'b', 20)); c.clip(); poserTuile(c, tuilePapier(), L, H, { mode: 'soft-light', alpha: 0.6 }); c.restore();
    c.save(); c.shadowColor = 'rgba(0,0,0,.35)'; c.shadowBlur = 20; c.shadowOffsetY = -4; polygone(c, bord(122, 'c', 15)); c.fillStyle = couleur; c.fill(); c.restore();
    c.save(); polygone(c, bord(122, 'c', 15)); c.clip(); c.drawImage(feuilleMotif(S, L, H, couleur, `${g}p`, 0.18), 0, 0); c.restore();
  }));
}
/** Bande de papier coupée aux ciseaux, avec une ligne de texte. */
function bande(S, ligne, bloc, couleur, encre, g) {
  const px = bloc.taille * 0.34, hb = bloc.taille * 1.3;
  return papierDecoupe(ciseaux(ligne.l + px * 2, hb, g, 5 * S.u), couleur, { ombre: 0.34, flou: 20 * S.u, dy: 9 * S.u, dessus: (c) => { regler(c, bloc.police, bloc.taille, bloc.inter); c.fillStyle = encre; for (const m of ligne.mots) c.fillText(m.texte, px + m.x, hb * 0.5 + bloc.taille * (BASE - 0.45)); } });
}
/** Trait de feutre tracé à la main entre deux points. */
function feutre(ctx, S, x0, x1, y, p, g, ep = 11) {
  if (p <= 0) return;
  ctx.save(); ctx.strokeStyle = S.pal.feutre; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.globalAlpha *= 0.95;
  const n = 26, fin = Math.max(1, Math.floor(n * p));
  for (let i = 0; i < fin; i++) {
    const X = (k) => x0 + (x1 - x0) * (k / n), Y = (k) => y + Math.sin(k * 0.55 + signe(g, 'p') * 3) * 3.4 * S.u - (k / n) * 7 * S.u;
    ctx.lineWidth = ep * S.u * (0.8 + 0.35 * Math.sin(k0(i, n))); ctx.beginPath(); ctx.moveTo(X(i), Y(i)); ctx.lineTo(X(i + 1), Y(i + 1)); ctx.stroke();
  }
  ctx.restore();
}
const k0 = (i, n) => (i / n) * Math.PI;
/** Cercle de feutre autour d'un élément. */
function cercle(ctx, S, cx, cy, rx, ry, p, ep = 9) {
  if (p <= 0) return;
  ctx.save(); ctx.strokeStyle = S.pal.feutre; ctx.lineWidth = ep * S.u; ctx.lineCap = 'round'; ctx.beginPath();
  for (let i = 0; i <= 70 * p; i++) { const a = -2.2 + (i / 70) * TAU * 1.12, r = 1 + 0.035 * Math.sin(a * 2.3) + i / 70 * 0.05; const X = cx + Math.cos(a) * rx * r, Y = cy + Math.sin(a) * ry * r; i ? ctx.lineTo(X, Y) : ctx.moveTo(X, Y); }
  ctx.stroke(); ctx.restore();
}
function scotch(ctx, S, x, y, rot, l = 150) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot * Math.PI / 180); ctx.fillStyle = 'rgba(248,240,205,.62)'; const h = 44 * S.u, L = l * S.u;
  ctx.beginPath(); ctx.moveTo(-L / 2, -h / 2); ctx.lineTo(L / 2, -h / 2); for (let i = 0; i < 6; i++) ctx.lineTo(L / 2 + (i % 2 ? 0 : 5 * S.u), -h / 2 + h * (i + 0.5) / 6); ctx.lineTo(L / 2, h / 2); ctx.lineTo(-L / 2, h / 2); for (let i = 5; i >= 0; i--) ctx.lineTo(-L / 2 - (i % 2 ? 0 : 5 * S.u), -h / 2 + h * (i + 0.5) / 6); ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.25)'; ctx.fillRect(-L / 2, -h * 0.2, L, h * 0.16); ctx.restore();
}
/** Image déchirée sur les quatre côtés, avec sa tranche blanche. */
function dechiree(S, l, h, g, dessin) {
  const a = 11 * S.u, m = 60, haut = dechirure(0, l, 0, `${g}h`, a, 6), bas = dechirure(0, l, h, `${g}b`, a, 6).reverse();
  const droite = dechirure(0, h, 0, `${g}d`, a, 6).map(([x, y]) => [l + y, x]), gauche = dechirure(0, h, 0, `${g}g`, a, 6).map(([x, y]) => [y, x]).reverse();
  const pts = [...haut, ...droite, ...bas, ...gauche];
  return lutin(l + m * 2, h + m * 2, (c) => {
    c.translate(m, m); c.save(); c.shadowColor = 'rgba(0,0,0,.45)'; c.shadowBlur = 30 * S.u; c.shadowOffsetY = 12 * S.u; c.fillStyle = S.pal.papier; c.lineWidth = 17 * S.u; c.lineJoin = 'round'; c.strokeStyle = S.pal.papier; polygone(c, pts); c.stroke(); c.fill(); c.restore();
    c.save(); polygone(c, pts); c.clip(); dessin(c); c.restore();
  });
}

function titre(S, texte, r, o = {}) {
  const pad = 0.34, bloc = composer(texte, { police: gras, largeur: r.l / (1 + 0.1) , hauteur: r.h * 0.94, max: (o.petit ? 58 : o.geant ? 300 : o.grand ? 158 : 92) * S.u * (S.large && !o.petit ? 1.05 : 1), min: 26 * S.u, interligne: 1.42, inter: -0.025, accents: o.accents });
  while (bloc.l + bloc.taille * pad * 2 > r.l && bloc.taille > 12) { const k = r.l / (bloc.l + bloc.taille * pad * 2) * 0.995; bloc.taille *= k; bloc.l *= k; bloc.h *= k; bloc.lignes.forEach((l) => { l.l *= k; l.y *= k; l.mots.forEach((m) => { m.x *= k; m.l *= k; }); }); }
  const centre = o.centre, surt = o.surtitre && composer(o.surtitre, { police: demi, largeur: r.l * 0.9, max: 44 * S.u, min: 22 * S.u, lignesMax: 1 });
  const hs = surt ? surt.taille * 2 : 0, y0 = o.milieu || o.grand ? r.y + (r.h - bloc.h - hs) / 2 + hs : o.bas ? r.y + r.h - bloc.h * 1.04 : r.y;
  const surVif = !['fin', 'citation', 'comparaison', 'image'].includes(S.modele) && S.i % 2, bandeVive = surVif ? S.pal.fond : S.pal.vif, encreVive = surVif ? lisible(S.pal.fond, ['#FFFFFF', S.pal.encre]) : S.pal.surVif;
  const bandes = bloc.lignes.map((ligne, i) => {
    const vif = ligne.mots.some((m) => m.accent) || (o.accents?.length ? false : o.grand && bloc.lignes.length > 1 && i === bloc.lignes.length - 1);
    const im = bande(S, ligne, bloc, vif ? bandeVive : S.pal.papier, vif ? encreVive : S.pal.encre, `${S.cle}${texte}${i}`);
    const l = ligne.l + bloc.taille * pad * 2, x = centre ? r.x + r.l / 2 : r.x + l / 2 + (o.grand ? borne(signe(S.cle, i) + 0.5, 0, 1) * Math.max(0, r.l - l) * 0.35 : 0);
    return { im, x, y: y0 + ligne.y + bloc.taille * 0.5, rot: signe(S.cle, texte, i) * 1.5, ligne, l };
  });
  const etiquette = surt && bande(S, surt.lignes[0], surt, S.pal.papier, S.pal.encre, `${S.cle}s`);
  const deja = S.i === 0;
  return (ctx, t) => {
    bandes.forEach((b, i) => {
      const p = deja ? prog(t + 0.3, 0, 0.3) : arrivee(t - 0.06 - i * 0.1), [x, y, q] = tremble(S, `b${i}`, t);
      if (p <= 0) return;
      const sens = i % 2 ? 1 : -1;
      coller(ctx, b.im, b.x + x + (1 - p) * sens * S.L * 0.9, b.y + y, { rot: b.rot + q + (1 - p) * 9 * sens });
      const vif = b.ligne.mots.find((m) => m.accent);
      if (vif && !o.petit) feutre(ctx, S, b.x - b.l / 2 + bloc.taille * pad + vif.x, b.x - b.l / 2 + bloc.taille * pad + vif.x + vif.l, b.y + bloc.taille * 0.62, prog(t, 0.45 + i * 0.1, 0.35, courbes.doux), i);
    });
    if (etiquette) { const p = deja ? 1 : arrivee(t); const [x, y, q] = tremble(S, 's', t); coller(ctx, etiquette, (centre ? r.cx : r.x + etiquette.width / 2 - 60) + x - (1 - p) * S.L, y0 - surt.taille * 1.25 + y, { rot: -1.6 + q }); }
  };
}

export default {
  id: 'papier-dechire',
  ambiances: {
    cobalt: { fond: '#1D2F86', vif: '#4F6FE8', surVif: '#FFFFFF', papier: '#F7F4EC', encre: '#141A3C', feutre: '#FFB81C', nuit: '#0B1132', texte: '#FFFFFF' },
    brique: { fond: '#8A2E1B', vif: '#D45F3C', surVif: '#FFFFFF', papier: '#FBF5EA', encre: '#33130B', feutre: '#F6C544', nuit: '#260C06', texte: '#FFFFFF' },
    foret: { fond: '#14513F', vif: '#2F8D69', surVif: '#FFFFFF', papier: '#F6F6EA', encre: '#0D2A20', feutre: '#FF9B42', nuit: '#07211A', texte: '#FFFFFF' },
  },
  marque: (c) => { const a = franc(c.accent, '#F8F5EE', 2.3); return { fond: plusSombre(a, 0.45), vif: a, surVif: lisible(a, [c.sur_accent || '#FFFFFF', '#FFFFFF', '#141414'], 4), papier: '#F8F5EE', encre: melange(a, '#101010', 0.82), feutre: c.accent2 && c.accent2.toUpperCase() !== '#FFFFFF' ? c.accent2 : '#FFB81C', nuit: plusSombre(a, 0.8), texte: '#FFFFFF' }; },
  polices: { titre: gras, texte: demi },

  fond(ctx, S, t) {
    const clair = S.modele === 'fin' || S.modele === 'citation', nuit = S.modele === 'comparaison' || S.modele === 'image';
    const c = clair ? S.pal.papier : nuit ? S.pal.nuit : S.i % 2 ? S.pal.vif : S.pal.fond;
    if (clair) { ctx.drawImage(garder(`fp${c}${S.L}x${S.H}`, () => { const f = feuille(S.L, S.H, c, 0.55), q = f.getContext('2d'); q.globalCompositeOperation = 'multiply'; q.globalAlpha = 0.08; q.filter = 'invert(1)'; q.drawImage(relief(S.L, S.H, 'clair'), 0, 0); return f; }), 0, 0); }
    else ctx.drawImage(feuilleMotif(S, S.L, S.H, c, `f${S.i % 3}`, nuit ? 0.07 : 0.15), 0, 0);
    const p = S.i === 0 ? 1 : arrivee(t - 0.12, 0.45), im = pied(S, clair ? S.pal.vif : c === S.pal.vif ? S.pal.fond : S.pal.vif, S.i % 3), [x, , q] = tremble(S, 'pied', t, 0.8);
    coller(ctx, im, S.L / 2 + x, S.H - im.height / 2 + 34 * S.u + (1 - p) * im.height, { rot: q * 0.6 });
  },
  dessus(ctx, S, t) { vignette(ctx, S.L, S.H, 0.28); grain(ctx, S.L, S.H, t, 0.13, 6); },

  trousse: {
    titre,
    rangee(S, i, r, texte, n, numero) {
      const cote = r.h * 0.94, bloc = composer(texte, { police: gras, largeur: r.l - cote - r.h * 0.5, hauteur: r.h * 0.72, max: r.h * 0.44, min: 18 * S.u, interligne: 1.12, inter: -0.02 });
      const im = papierDecoupe(ciseaux(r.l - cote * 0.62, r.h * 0.9, `${S.cle}r${i}`, 6 * S.u), S.pal.papier, { ombre: 0.34, flou: 20 * S.u, dy: 9 * S.u, dessus: (c, x, y, l, h) => { c.fillStyle = S.pal.encre; ecrire(c, bloc, cote * 0.52, (h - bloc.h) / 2 + bloc.taille * 0.02); } });
      const pastille = papierDecoupe(rondDechire(cote * 0.46, `${S.cle}p${i}`, 5 * S.u, 120), i % 2 ? S.pal.feutre : S.i % 2 ? S.pal.nuit : S.pal.vif, { ombre: 0.3, flou: 14 * S.u, dy: 6 * S.u, tranche: 0.6, dessus: (c) => {
        const enc = i % 2 ? S.pal.encre : '#fff'; c.strokeStyle = c.fillStyle = enc;
        if (numero) { regler(c, gras, cote * 0.5, -0.03); c.textAlign = 'center'; c.fillText(String(i + 1), 0, cote * 0.18); c.textAlign = 'left'; } else { c.lineWidth = cote * 0.09; c.lineCap = c.lineJoin = 'round'; c.beginPath(); c.moveTo(-cote * 0.18, 0); c.lineTo(-cote * 0.05, cote * 0.14); c.lineTo(cote * 0.2, -cote * 0.15); c.stroke(); }
      } });
      return (ctx, t) => { const p = arrivee(t), [x, y, q] = tremble(S, `r${i}`, t); coller(ctx, im, r.x + cote * 0.62 + (r.l - cote * 0.62) / 2 + x + (1 - p) * S.L * 0.8, r.cy + y, { rot: signe(S.cle, 'r', i) * 1 + q + (1 - p) * 8 }); const p2 = prog(t, 0.1, 0.28, courbes.rebond); if (p2 > 0) coller(ctx, pastille, r.x + cote * 0.5 + x, r.cy + y, { ech: p2, rot: q * 2 }); };
    },
    panneau(S, i, r, v) {
      const im = dechiree(S, r.l, r.h, `${S.cle}pa${i}`, (c) => { c.drawImage(feuilleMotif(S, r.l + 40, r.h + 40, i ? S.pal.vif : S.pal.papier, `pn${i}`, i ? 0.2 : 0), -20, -20); });
      const b = composer(v.texte, { police: gras, largeur: r.l * 0.82, hauteur: r.h * (v.titre ? 0.5 : 0.7), max: 78 * S.u, min: 24 * S.u, interligne: 1.12, inter: -0.025 }), enc = i ? S.pal.surVif : S.pal.encre;
      const e = v.titre && composer(v.titre, { police: gras, largeur: r.l * 0.6, max: 46 * S.u, min: 22 * S.u, lignesMax: 1 }), eti = e && bande(S, e.lignes[0], e, i ? S.pal.papier : S.pal.vif, i ? S.pal.encre : S.pal.surVif, `${S.cle}e${i}`);
      return (ctx, t) => { const p = arrivee(t), [x, y, q] = tremble(S, `pa${i}`, t), sens = i ? 1 : -1; const X = r.cx + x + sens * (1 - p) * S.L, Y = r.cy + y, R = sens * 0.9 + q; coller(ctx, im, X, Y, { rot: R + (1 - p) * 8 * sens }); if (p < 0.4) return; ctx.save(); ctx.translate(X, Y); ctx.rotate(R * Math.PI / 180); ctx.fillStyle = enc; ecrire(ctx, b, -r.l * 0.41, -b.h / 2 + (e ? r.h * 0.08 : 0)); if (!i && t > S.duree * 0.45) feutre(ctx, S, -r.l * 0.41, -r.l * 0.41 + b.l, (e ? r.h * 0.08 : 0) + bloc2(b), prog(t, S.duree * 0.45, 0.4, courbes.doux), 3, 9); ctx.restore(); if (eti) coller(ctx, eti, r.x + eti.width / 2 - 30 * S.u + x, r.y + 6 * S.u + y, { rot: -sens * 2.4 + q, ech: prog(t, 0.16, 0.25, courbes.rebond) }); };
    },
    bulle(S, i, r, m, bloc, droite, marge) {
      const pts = ciseaux(r.l, r.h, `${S.cle}bu${i}`, 4 * S.u), k = pts.length, bout = droite ? [r.l - 60 * S.u, r.h] : [60 * S.u, r.h];
      const im = papierDecoupe([...pts.filter(([, y]) => y < r.h * 0.6), ...(droite ? [[r.l, r.h], [r.l + 6, r.h + 30 * S.u], [bout[0], r.h], [0, r.h]] : [[r.l, r.h], [bout[0], r.h], [-6, r.h + 30 * S.u], [0, r.h]]), ...(k ? [] : [])], droite ? (S.i % 2 ? S.pal.fond : S.pal.vif) : S.pal.papier, { ombre: 0.32, flou: 18 * S.u, dy: 9 * S.u, dessus: (c) => { c.fillStyle = droite ? (S.i % 2 ? lisible(S.pal.fond, ['#FFFFFF', S.pal.encre]) : S.pal.surVif) : S.pal.encre; ecrire(c, bloc, marge, (r.h - bloc.h) / 2); if (m.heure) { regler(c, demi, bloc.taille * 0.55); c.globalAlpha = 0.65; c.fillText(m.heure, r.l - marge - c.measureText(m.heure).width, r.h - marge * 0.25); } } });
      return (ctx, t) => { const p = arrivee(t), [x, y, q] = tremble(S, `bu${i}`, t); coller(ctx, im, r.x + im.cx + x + (droite ? 1 : -1) * (1 - p) * S.L * 0.8, r.y + im.cy + y, { rot: q + signe(S.cle, i) }); };
    },
    photo(S, r, im) {
      const p0 = dechiree(S, r.l * 0.96, r.h * 0.96, `${S.cle}ph`, (c) => { if (im) couvrir(c, im, -10, -10, r.l + 20, r.h + 20); else c.drawImage(feuilleMotif(S, r.l + 20, r.h + 20, S.pal.vif, 'ph', 0.3), -10, -10); });
      return (ctx, t) => { const p = S.i ? arrivee(t, 0.4) : 1, [x, y, q] = tremble(S, 'ph', t); coller(ctx, p0, r.cx + x, r.cy + y + (1 - p) * S.H * 0.8, { rot: -1.6 + q * 0.6 + (1 - p) * 7, ech: 1 + Math.min(t, 6) * 0.004 }); if (p > 0.95) { scotch(ctx, S, r.x + r.l * 0.12 + x, r.y + 22 * S.u + y, -34); scotch(ctx, S, r.x + r.l * 0.88 + x, r.y + 12 * S.u + y, 28); } };
    },
    telephone(S, r, d) {
      const h = Math.min(r.h, r.l * 2.05), l = h / 2.05, e = ecranApp(l * 0.92, h * 0.95, d, { fond: S.pal.papier, texte: S.pal.encre, carte: '#FFFFFF', a: S.pal.vif, b: S.pal.fond, surA: S.pal.surVif, fort: gras, normal: demi });
      const st = autocollant(telephonePlat(e, { couleur: S.pal.encre }), h, 13 * S.u, S.pal.papier), rond = papierDecoupe(rondDechire(r.l * 0.52, `${S.cle}t`, 14 * S.u), S.i % 2 ? S.pal.fond : S.pal.vif, { tranche: 0.8 });
      return (ctx, t) => { const p = arrivee(t - 0.1, 0.45), [x, y, q] = tremble(S, 't', t); coller(ctx, rond, r.cx - r.l * 0.06 + x, r.y + h * 0.42 + y, { ech: prog(t, 0, 0.4, courbes.rebond) }); coller(ctx, st, r.cx + x, r.y + h / 2 + y + (1 - p) * S.H, { rot: 4 + q }); };
    },
  },

  scenes: {
    accroche(S) {
      const z = S.zone, im = S.im(S.d.personnage), T = titre(S, S.d.texte, rect(z.x, z.y + (im ? z.h * 0.5 : z.h * 0.06), z.l, z.h * (im ? 0.5 : 0.86)), { grand: true, geant: S.modele === 'mot', accents: S.d.accents, surtitre: S.d.surtitre });
      const R = Math.min(S.L, S.H) * 0.46, c = S.i % 2 ? S.pal.fond : S.pal.vif, rond = papierDecoupe(rondDechire(R, `${S.cle}a`, 20 * S.u, 320), melange(c, S.pal.papier, 0.18), { tranche: 0, dessus: (q, x, y) => { q.globalAlpha = 0.2; q.drawImage(relief(R * 2.1, R * 2.1, 'rond'), x, y); q.globalAlpha = 1; } });
      const bord = papierDecoupe(rondDechire(R + 16 * S.u, `${S.cle}a2`, 20 * S.u, 320), S.pal.papier, { tranche: 0 }), pers = im && autocollant(im, z.h * 0.66, 15 * S.u, S.pal.papier);
      return (ctx, t) => { const p = S.i ? prog(t, 0, 0.45, courbes.rebond) : 1, [x, y, q] = tremble(S, 'a', t), cx = S.large ? S.L * 0.76 : S.L * 0.64, cy = S.large ? S.H * 0.46 : z.y + z.h * 0.42; coller(ctx, bord, cx + x, cy + y, { ech: p, rot: q }); coller(ctx, rond, cx + x, cy + y, { ech: p, rot: q * 1.4 }); if (pers) coller(ctx, pers, cx + x, z.y + z.h * 0.22 + (1 - arrivee(t, 0.5)) * S.H, { rot: q }); T(ctx, t); };
    },
    chiffre(S) {
      const z = S.zone, v = lireNombre(S.d.valeur) || { n: null, avant: String(S.d.valeur), apres: '' }, de = Number(S.d.de) || 0, R = Math.min(z.l, z.h) * 0.52;
      const rond = papierDecoupe(rondDechire(R, `${S.cle}c`, 18 * S.u, 320), S.pal.papier, { tranche: 0 }), texteFin = `${S.d.prefixe || ''}${v.avant}${v.n == null ? '' : milliers(v.n, v.dec)}${v.apres}`;
      const b = composer(texteFin, { police: gras, largeur: R * 1.62, max: R * 0.95, min: 40 * S.u, lignesMax: 1, inter: -0.05 }), suf = S.d.suffixe && composer(S.d.suffixe, { police: gras, largeur: R * 1.1, max: R * 0.26, min: 24 * S.u, lignesMax: 1 });
      const L = S.d.legende && titre(S, S.d.legende, rect(z.x, z.y + z.h * 0.74, z.l, z.h * 0.24), { petit: true, centre: true }), cx = z.x + z.l / 2, cy = z.y + z.h * 0.36;
      return (ctx, t) => {
        const [x, y, q] = tremble(S, 'c', t), p = prog(t, 0, 0.4, courbes.rebond); coller(ctx, rond, cx + x, cy + y, { ech: p, rot: q }); if (p < 0.5) return;
        const k = v.n == null ? 1 : prog(t, S.T.compte[0], S.T.compte[1] - S.T.compte[0], courbes.sortie3), txt = v.n == null ? texteFin : `${S.d.prefixe || ''}${v.avant}${milliers(de + (v.n - de) * k, v.dec)}${v.apres}`;
        ctx.save(); ctx.translate(cx + x, cy + y); ctx.rotate((-3 + q) * Math.PI / 180); regler(ctx, gras, b.taille, -0.05); ctx.textAlign = 'center'; ctx.fillStyle = S.pal.vif; ctx.fillText(txt, 0, b.taille * (suf ? 0.24 : 0.34)); if (suf) { regler(ctx, gras, suf.taille); ctx.fillStyle = S.pal.encre; ctx.fillText(suf.lignes[0].texte, 0, b.taille * 0.24 + suf.taille * 1.25); } ctx.restore();
        cercle(ctx, S, cx + x, cy + y, R * 1.05, R * 1.0, prog(t, S.T.compte[1] * 0.75, 0.6, courbes.doux)); if (L && t > S.T.legende) L(ctx, t - S.T.legende);
      };
    },
    fin(S) {
      const z = S.zone, f = contenuFin(S), T = titre(S, f.texte, rect(z.x, z.y + z.h * 0.16, z.l, z.h * 0.42), { grand: true, accents: S.d.accents, centre: true });
      const A = f.action && composer(f.action, { police: gras, largeur: z.l * 0.8, max: 62 * S.u, min: 24 * S.u, lignesMax: 1 }), bA = A && bande(S, A.lignes[0], A, S.pal.fond, '#FFFFFF', `${S.cle}ac`);
      const C = f.contact && composer(f.contact, { police: gras, largeur: z.l * 0.9, max: 66 * S.u, min: 24 * S.u, lignesMax: 1 }), N = (f.nom || f.logo) && f.nom && composer(f.nom, { police: gras, largeur: z.l * 0.8, max: 62 * S.u, min: 24 * S.u, lignesMax: 1, inter: -0.03 });
      return (ctx, t) => {
        const [x, y, q] = tremble(S, 'f', t), yA = z.y + z.h * 0.7;
        if (f.logo) { const h = z.h * 0.11, l = f.logo.naturalWidth * h / f.logo.naturalHeight; ctx.drawImage(f.logo, z.x + (z.l - l) / 2 + x, z.y + z.h * 0.02 + y, l, h); } else if (N) { ctx.fillStyle = S.pal.vif; ecrire(ctx, N, z.x + z.l / 2 + x, z.y + z.h * 0.04 + y, 0.5); }
        T(ctx, t - 0.1);
        if (bA) { const p = arrivee(t - S.T.suite[1]); if (p > 0) coller(ctx, bA, z.x + z.l / 2 + x, yA + (1 - p) * S.H * 0.4 + y, { rot: -1.4 + q }); }
        if (C) { const p = prog(t, S.T.suite[2], 0.3); if (p > 0) { ctx.globalAlpha = p; ctx.fillStyle = S.pal.encre; ecrire(ctx, C, z.x + z.l / 2, yA + z.h * 0.075, 0.5); ctx.globalAlpha = 1; feutre(ctx, S, z.x + z.l / 2 - C.l / 2, z.x + z.l / 2 + C.l / 2, yA + z.h * 0.075 + C.taille * 1.2, prog(t, S.T.suite[2] + 0.25, 0.45, courbes.doux), 5); } }
      };
    },
  },

  transition: { duree: 0.46, dessiner(ctx, avant, apres, p, S) {
    // une feuille monte : la scène suivante est dessinée dessus
    const { L, H } = S, y = H * (1 - courbes.sortie3(p)) - 30, a = dechirure(-10, L + 10, y, `tr${S.i}`, 24 * S.u), b = a.map(([x, v], i) => [x, v + 26 * S.u + signe('tr', S.i, i >> 1) * 7 * S.u]);
    avant(ctx); ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.5)'; ctx.shadowBlur = 40; polygone(ctx, [...a, [L + 10, H + 60], [-10, H + 60]]); ctx.fillStyle = S.pal.papier; ctx.fill(); ctx.restore();
    ctx.save(); polygone(ctx, [...b, [L + 10, H + 60], [-10, H + 60]]); ctx.clip(); apres(ctx); ctx.restore();
  } },
};
const bloc2 = (b) => b.h / 2 + b.taille * 0.05;
