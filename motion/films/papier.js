// Objets de papier : bandes, polaroïds, billets, calendrier, pastilles, icônes découpées, rayons, déchirures.
import { TAU, borne, bruit1, contraste, courbes, graine, lisible, melange, mele, plusClair, plusSombre, prog, signe, voile } from '../styles/noyau.js';
import { arrondi, couvrir, garder, lutin, papierDecoupe, polygone, poser, poserTuile, toile, tuilePapier } from '../styles/matieres.js';
import { composer, largeurDe, regler } from '../styles/texte.js';
import { police } from '../styles/polices.js';
import { plaquer, pose, ressort, secousse } from './socle.js';

export const titre = police('V Spartan', 800), texte = police('V Spartan', 700), leger = police('V Spartan', 500);

/** Rectangle coupé à la main : quatre coins qui ne sont pas d'équerre. */
function coupe(l, h, g, force = 1) {
  const r = graine(`cp${g}`), a = h * 0.085 * force, b = Math.min(h * 0.16, 26) * force;
  const p = [[-r() * b, r() * a], [l + r() * b, -r() * a], [l + (r() - 0.3) * b, h + r() * a], [(r() - 0.7) * b, h - r() * a]];
  // une légère cassure sur les grands côtés
  return [p[0], [l * (0.35 + r() * 0.3), mele(p[0][1], p[1][1], 0.5) + (r() - 0.5) * a * 0.6], p[1], p[2], [l * (0.35 + r() * 0.3), mele(p[2][1], p[3][1], 0.5) + (r() - 0.5) * a * 0.6], p[3]];
}

/** Bande de papier avec son texte, prête à coller. Renvoie { im, l, h }. */
export function bande(cle, t, { couleur = '#FFFFFF', encre, taille = 92, max = 940, pol = titre, u = 1, force = 1 } = {}) {
  return garder(`bd|${cle}|${t}|${couleur}|${encre}|${taille.toFixed(1)}|${max | 0}`, () => {
    let s = taille; const inter = -0.035, w = largeurDe(t, pol, s, inter); const px = s * 0.34; if (w + px * 2 > max) s *= max / (w + px * 2);
    const l = largeurDe(t, pol, s, inter) + s * 0.68, h = s * 1.22;
    const im = papierDecoupe(coupe(l, h, `${cle}${t}`, force), couleur, { ombre: 0.3, dx: 3 * u, dy: 11 * u, flou: 20 * u, tranche: 0.5, papier: 0.3, marge: 46 * u, dessus: (c) => { regler(c, pol, s, inter); c.fillStyle = encre || lisible(couleur, ['#141B16', '#FFFFFF']); c.textBaseline = 'alphabetic'; c.fillText(t, s * 0.34, h * 0.5 + s * 0.315); } });
    return { im, l, h };
  });
}

/** Colle une image préparée avec un ressort ; elle respire ensuite image par image. */
export function coller(ctx, B, x, y, t, { rot = 0, cle = '', depart = [0, 0], fige = false, sortie = 1, o = {}, ech = 1 } = {}) {
  if (t <= 0 || sortie <= 0) return;
  const im = B.im || B, k = plaquer(t, o), arr = 1 - Math.min(1, ressort(t, { f: 2.4, z: 0.85 }));
  const q = fige ? 0 : pose(t, cle, 5) * 0.32, r = rot + q + secousse(t, 0, 3.2, 0.5) * 3.2;
  poser(ctx, x + depart[0] * arr, y + depart[1] * arr, { rot: r, ech: k * sortie * ech, alpha: borne(t / 0.05) }, (c) => c.drawImage(im, -im.width / 2, -im.height / 2));
}

/** Dessine une forme découpée en gardant son propre repère : son origine tombe en (x, y). */
export const placer = (ctx, im, x, y) => ctx.drawImage(im, x - im.width / 2 + im.cx, y - im.height / 2 + im.cy);

/** Fond de papier de couleur avec des rayons qui tournent lentement. */
export function rayons(ctx, L, H, t, couleur, { cx = L / 2, cy = H * 0.4, n = 18, force = 0.17, vitesse = 0.045 } = {}) {
  const R = Math.hypot(L, H) * 1.05, clair = plusClair(couleur, force);
  ctx.fillStyle = couleur; ctx.fillRect(0, 0, L, H);
  const im = garder(`ray${couleur}${n}${force}${R | 0}`, () => lutin(R, R, (c) => { // un quart de tour suffit pas : on garde le disque réduit
    const g = c.createRadialGradient(R / 2, R / 2, R * 0.015, R / 2, R / 2, R / 2); g.addColorStop(0, voile(clair, 0)); g.addColorStop(0.12, clair); g.addColorStop(1, clair); c.fillStyle = g;
    for (let i = 0; i < n; i++) { const a = (i / n) * TAU, e = (TAU / n) * (0.44 + signe('ry', i) * 0.09); c.beginPath(); c.moveTo(R / 2, R / 2); c.lineTo(R / 2 + Math.cos(a) * R, R / 2 + Math.sin(a) * R); c.lineTo(R / 2 + Math.cos(a + e) * R, R / 2 + Math.sin(a + e) * R); c.closePath(); c.fill(); }
  }));
  ctx.save(); ctx.translate(cx, cy); ctx.rotate(t * vitesse * TAU / 4); ctx.imageSmoothingQuality = 'medium'; ctx.drawImage(im, -R, -R, R * 2, R * 2); ctx.restore();
  poserTuile(ctx, tuilePapier(), L, H, { mode: 'soft-light', alpha: 0.5 });
  const v = ctx.createRadialGradient(L / 2, H * 0.42, H * 0.25, L / 2, H * 0.5, H * 0.75); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, voile(plusSombre(couleur, 0.75), 0.34)); ctx.fillStyle = v; ctx.fillRect(0, 0, L, H);
}
export function feuilleUnie(ctx, L, H, couleur) {
  ctx.drawImage(garder(`fu${couleur}${L}x${H}`, () => lutin(L, H, (c) => { c.fillStyle = couleur; c.fillRect(0, 0, L, H); poserTuile(c, tuilePapier(), L, H, { mode: 'multiply', alpha: 0.05 }); poserTuile(c, tuilePapier(), L, H, { mode: 'soft-light', alpha: 0.6 }); })), 0, 0);
}

// ---- icônes découpées dans le papier, dans un carré de côté 100 centré. p : palette { a, b, c, d, e, blanc, encre }
const rond = (c, x, y, r) => { c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); };
const forme = (c, pts) => { polygone(c, pts); c.fill(); };
const chemin = (c, d) => c.fill(new Path2D(d));
const trait = (c, d, e, col) => { c.save(); c.lineWidth = e; c.strokeStyle = col; c.lineCap = c.lineJoin = 'round'; c.stroke(new Path2D(d)); c.restore(); };
export const OBJETS = {
  eclat: (c, p) => { c.fillStyle = p.blanc; chemin(c, 'M0-50C6-14 14-6 50 0C14 6 6 14 0 50C-6 14-14 6-50 0C-14-6-6-14 0-50Z'); },
  etoile: (c, p) => { c.fillStyle = p.b; forme(c, Array.from({ length: 10 }, (_, i) => { const a = -Math.PI / 2 + (i / 10) * TAU, r = i % 2 ? 22 : 50; return [Math.cos(a) * r, Math.sin(a) * r]; })); },
  coeur: (c, p) => { c.fillStyle = p.d; chemin(c, 'M0 44C-62 4-48-42-22-42C-8-42-2-32 0-26C2-32 8-42 22-42C48-42 62 4 0 44Z'); },
  feuille: (c, p) => { c.fillStyle = p.c; chemin(c, 'M-46 46C-52-24-14-50 48-48C50 14 20 48-46 46Z'); trait(c, 'M-34 34L24-26', 4, plusSombre(p.c, 0.22)); },
  tulipe: (c, p) => { c.fillStyle = p.e; chemin(c, 'M0 48C-52 34-50-8-34-46C-14-34-4-16 0 4C4-16 14-34 34-46C50-8 52 34 0 48Z'); },
  fleur: (c, p) => { c.fillStyle = p.f; for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; rond(c, Math.cos(a) * 30, Math.sin(a) * 30, 19); } rond(c, 0, 0, 34); },
  plus: (c, p) => { c.fillStyle = p.f; c.save(); c.rotate(0.16); arrondi(c, -15, -48, 30, 96, 6); c.fill(); arrondi(c, -48, -15, 96, 30, 6); c.fill(); c.restore(); },
  asterisque: (c, p) => { c.fillStyle = p.d; for (let i = 0; i < 3; i++) { c.save(); c.rotate((i / 3) * Math.PI); arrondi(c, -9, -48, 18, 96, 9); c.fill(); c.restore(); } },
  triangle: (c, p) => { c.fillStyle = p.b; chemin(c, 'M-34-44Q-40-48-40-38L-34 36Q-33 48-22 42L42 6Q50 0 42-5Z'); },
  cloche: (c, p) => { c.fillStyle = p.b; rond(c, 0, 36, 11); chemin(c, 'M0-46C26-46 30-20 32 4C33 18 42 20 42 30L-42 30C-42 20-33 18-32 4C-30-20-26-46 0-46Z'); },
  bulle: (c, p) => { c.fillStyle = p.blanc; arrondi(c, -48, -38, 96, 62, 12); c.fill(); chemin(c, 'M-26 18L-30 46L2 20Z'); },
  fusee: (c, p) => { c.save(); c.rotate(0.12); c.fillStyle = p.c; chemin(c, 'M-18 10L-40 34L-32 6Z M18 10L40 34L32 6Z'); c.fillStyle = p.e; chemin(c, 'M-11 26C-14 44-6 52 0 54C6 52 14 44 11 26Z'); c.fillStyle = p.blanc; chemin(c, 'M0-54C20-34 24-4 17 28L-17 28C-24-4-20-34 0-54Z'); c.fillStyle = p.d; chemin(c, 'M0-54C9-45 14-36 17-26L-17-26C-14-36-9-45 0-54Z'); c.fillStyle = p.f; rond(c, 0, -8, 8.5); c.restore(); },
  planete: (c, p) => { c.fillStyle = p.f; rond(c, 0, 0, 33); c.save(); c.beginPath(); c.arc(0, 0, 33, 0, TAU); c.clip(); c.fillStyle = p.c; chemin(c, 'M-40-40L40-40L40-10C16 2-10-14-40-2Z'); c.restore(); trait(c, 'M-32 8C-62 20-52 30-20 23C16 15 52-2 50-14C48-20 40-18 33-12', 8, p.b); },
  ballon: (c, p) => { trait(c, 'M-12 24L-7 38M12 24L7 38', 2.5, p.encre); c.fillStyle = p.b; arrondi(c, -9, 37, 18, 13, 3); c.fill(); c.fillStyle = p.c; chemin(c, 'M0-50C32-50 38-18 26 2C20 14 12 20 10 28L-10 28C-12 20-20 14-26 2C-38-18-32-50 0-50Z'); c.fillStyle = p.blanc; chemin(c, 'M0-50C15-46 16-14 6 28L-6 28C-16-14-15-46 0-50Z'); },
  livre: (c, p) => { c.fillStyle = p.f; chemin(c, 'M-50-30C-32-38-14-36 0-26C14-36 32-38 50-30L50 34C32 27 14 30 0 40C-14 30-32 27-50 34Z'); c.fillStyle = p.blanc; chemin(c, 'M-43-27C-29-32-14-30-3-21L-3 30C-14 22-29 21-43 25Z M43-27C29-32 14-30 3-21L3 30C14 22 29 21 43 25Z'); trait(c, 'M-34-12C-26-14-18-13-12-9M-34 2C-26 0-18 1-12 5M34-12C26-14 18-13 12-9M34 2C26 0 18 1 12 5', 4, melange(p.encre, p.blanc, 0.62)); },
  crayon: (c, p) => { c.save(); c.rotate(0.7); c.fillStyle = p.b; c.fillRect(-13, -36, 26, 62); c.fillStyle = plusSombre(p.b, 0.14); c.fillRect(4, -36, 9, 62); c.fillStyle = p.e; arrondi(c, -13, -52, 26, 18, 6); c.fill(); c.fillStyle = '#F6DDB8'; chemin(c, 'M-13 26L13 26L0 54Z'); c.fillStyle = p.encre; chemin(c, 'M-5 43L5 43L0 54Z'); c.restore(); },
  palette: (c, p) => { c.fillStyle = '#F2D3A2'; chemin(c, 'M2-42C38-42 52-14 46 8C41 26 22 12 14 22C6 33 18 42-2 43C-32 43-50 22-49-2C-48-26-26-42 2-42Z'); [[p.d, -22, -16], [p.f, 4, -26], [p.c, 27, -10], [p.b, -30, 10]].forEach(([k, x, y]) => { c.fillStyle = k; rond(c, x, y, 8.5); }); },
  maison: (c, p) => { c.fillStyle = p.blanc; c.fillRect(-34, -8, 68, 52); c.fillStyle = p.d; chemin(c, 'M0-48L50-4L38 4L0-30L-38 4L-50-4Z'); c.fillStyle = p.f; arrondi(c, -11, 12, 22, 32, 3); c.fill(); },
  cle: (c, p) => { c.save(); c.rotate(-0.6); c.fillStyle = p.b; c.beginPath(); c.arc(-26, 0, 23, 0, TAU); c.arc(-30, 0, 9, 0, TAU, true); c.fill('evenodd'); c.fillRect(-6, -7, 54, 14); c.fillRect(24, 4, 9, 17); c.fillRect(39, 4, 9, 13); c.restore(); },
  panier: (c, p) => { trait(c, 'M-26-8C-24-52 24-52 26-8', 7, p.encre); c.fillStyle = p.b; chemin(c, 'M-48-12L48-12L38 40Q37 46 30 46L-30 46Q-37 46-38 40Z'); trait(c, 'M-18 2L-15 32M0 2L0 32M18 2L15 32', 5, plusSombre(p.b, 0.2)); },
  camion: (c, p) => { c.fillStyle = p.c; arrondi(c, -50, -30, 60, 50, 5); c.fill(); c.fillStyle = p.f; chemin(c, 'M14-16L32-16Q36-16 38-12L48 2L48 20L14 20Z'); c.fillStyle = p.blanc; chemin(c, 'M20-9L31-9L39 3L20 3Z'); c.fillStyle = p.encre; rond(c, -28, 22, 12); rond(c, 30, 22, 12); c.fillStyle = p.blanc; rond(c, -28, 22, 5); rond(c, 30, 22, 5); },
  piece: (c, p) => { c.fillStyle = plusSombre(p.b, 0.16); rond(c, 3, 4, 44); c.fillStyle = p.b; rond(c, 0, 0, 44); c.strokeStyle = plusSombre(p.b, 0.2); c.lineWidth = 5; c.beginPath(); c.arc(0, 0, 33, 0, TAU); c.stroke(); c.fillStyle = plusSombre(p.b, 0.42); regler(c, titre, 46, 0); c.textAlign = 'center'; c.fillText('F', 0, 16); },
  telephone: (c, p) => { c.fillStyle = p.encre; arrondi(c, -27, -50, 54, 100, 11); c.fill(); c.fillStyle = p.f; arrondi(c, -21, -41, 42, 78, 4); c.fill(); c.fillStyle = p.blanc; arrondi(c, -14, -30, 28, 7, 3); c.fill(); arrondi(c, -14, -17, 20, 7, 3); c.fill(); c.fillStyle = p.b; arrondi(c, -14, 18, 28, 12, 5); c.fill(); },
  ampoule: (c, p) => { c.fillStyle = p.b; chemin(c, 'M0-48C30-48 42-14 22 8C16 15 14 20 14 26L-14 26C-14 20-16 15-22 8C-42-14-30-48 0-48Z'); c.fillStyle = p.encre; arrondi(c, -13, 29, 26, 7, 3); c.fill(); arrondi(c, -9, 39, 18, 7, 3); c.fill(); trait(c, 'M-9 4L-5 20M9 4L5 20M-9 4Q0 12 9 4', 4, plusSombre(p.b, 0.26)); },
  horloge: (c, p) => { c.fillStyle = p.f; rond(c, 0, 0, 47); c.fillStyle = p.blanc; rond(c, 0, 0, 37); trait(c, 'M0-22L0 0L16 10', 7, p.encre); },
  tasse: (c, p) => { trait(c, 'M28-8C52-12 50 24 24 20', 8, p.blanc); c.fillStyle = p.blanc; chemin(c, 'M-36-18L32-18C32 16 24 38-2 38C-28 38-36 16-36-18Z'); c.fillStyle = '#6B4226'; c.beginPath(); c.ellipse(-2, -18, 34, 7, 0, 0, TAU); c.fill(); trait(c, 'M-14-32C-20-40-8-44-14-52M8-32C2-40 14-44 8-52', 4.5, p.blanc); },
  couvert: (c, p) => { c.fillStyle = p.blanc; rond(c, 0, 0, 34); c.strokeStyle = melange(p.encre, p.blanc, 0.8); c.lineWidth = 3; c.beginPath(); c.arc(0, 0, 23, 0, TAU); c.stroke(); trait(c, 'M-46-34L-46 40M-52-34L-52-16Q-46-8-40-16L-40-34M46 40L46-34Q56-20 52 4L46 6', 5, p.encre); },
  epingle: (c, p) => { c.fillStyle = p.c; chemin(c, 'M0 50C-12 28-36 10-36-14C-36-36-19-50 0-50C19-50 36-36 36-14C36 10 12 28 0 50Z'); c.fillStyle = p.blanc; rond(c, 0, -14, 14); },
  courbe: (c, p) => { [[-34, 12, p.f], [-10, -4, p.c], [14, -22, p.b]].forEach(([x, y, k]) => { c.fillStyle = k; arrondi(c, x, y, 18, 44 - y, 3); c.fill(); }); trait(c, 'M-40-10L-12-26L6-20L40-48M24-48L41-49L40-32', 6, p.d); },
  coche: (c, p) => { c.fillStyle = p.c; rond(c, 0, 0, 46); trait(c, 'M-20 2L-5 17L22-14', 12, p.blanc); },
  medaille: (c, p) => { c.fillStyle = p.d; chemin(c, 'M-26-50L-6-50L10-6L-10 2Z M26-50L6-50L-10-6L10 2Z'); c.fillStyle = p.b; rond(c, 0, 20, 29); c.fillStyle = plusSombre(p.b, 0.14); rond(c, 0, 20, 20); c.fillStyle = p.blanc; c.save(); c.translate(0, 20); c.scale(0.28, 0.28); OBJETS.etoile(c, { ...p, b: p.blanc }); c.restore(); },
  cadeau: (c, p) => { c.fillStyle = p.d; c.fillRect(-36, -8, 72, 52); c.fillStyle = plusClair(p.d, 0.14); arrondi(c, -42, -24, 84, 20, 4); c.fill(); c.fillStyle = p.b; c.fillRect(-8, -24, 16, 68); chemin(c, 'M0-24C-34-28-30-54-10-46C-4-42 0-34 0-24C0-34 4-42 10-46C30-54 34-28 0-24Z'); },
  micro: (c, p) => { trait(c, 'M-26-4C-26 30 26 30 26-4M0 22L0 42M-16 44L16 44', 7, p.encre); c.fillStyle = p.e; arrondi(c, -16, -50, 32, 58, 16); c.fill(); trait(c, 'M-8-32L8-32M-8-20L8-20', 4, plusClair(p.e, 0.5)); },
  camera: (c, p) => { c.fillStyle = p.encre; arrondi(c, -46, -26, 92, 64, 12); c.fill(); arrondi(c, -16, -38, 32, 18, 6); c.fill(); c.fillStyle = p.blanc; rond(c, 0, 6, 25); c.fillStyle = p.f; rond(c, 0, 6, 18); c.fillStyle = voile('#FFFFFF', 0.7); rond(c, -6, 0, 5); },
  sac: (c, p) => { trait(c, 'M-16-18C-16-50 16-50 16-18', 7, p.encre); c.fillStyle = p.e; chemin(c, 'M-36-22L36-22L42 46L-42 46Z'); },
  soin: (c, p) => { c.fillStyle = p.blanc; arrondi(c, -44, -44, 88, 88, 18); c.fill(); c.fillStyle = p.c; arrondi(c, -11, -30, 22, 60, 5); c.fill(); arrondi(c, -30, -11, 60, 22, 5); c.fill(); },
  outil: (c, p) => { c.save(); c.rotate(0.78); c.fillStyle = p.f; arrondi(c, -8, -14, 16, 64, 7); c.fill(); c.fillStyle = melange(p.encre, p.blanc, 0.45); chemin(c, 'M-22-50L-22-28Q-22-12 0-12Q22-12 22-28L22-50L9-42L9-30L-9-30L-9-42Z'); c.restore(); },
  engrenage: (c, p) => { c.fillStyle = p.f; for (let i = 0; i < 8; i++) { c.save(); c.rotate((i / 8) * TAU); arrondi(c, -10, -49, 20, 24, 4); c.fill(); c.restore(); } rond(c, 0, 0, 36); c.fillStyle = p.blanc; rond(c, 0, 0, 14); },
  musique: (c, p) => { c.fillStyle = p.e; c.save(); c.translate(-22, 30); c.rotate(-0.35); c.beginPath(); c.ellipse(0, 0, 18, 13, 0, 0, TAU); c.fill(); c.restore(); c.save(); c.translate(28, 20); c.rotate(-0.35); c.beginPath(); c.ellipse(0, 0, 18, 13, 0, 0, TAU); c.fill(); c.restore(); chemin(c, 'M-12 28L-12-34L46-48L46 18L38 18L38-24L-4-14L-4 28Z'); },
  avion: (c, p) => { c.fillStyle = p.blanc; chemin(c, 'M50-44L-48-6L-14 8Z'); c.fillStyle = melange(p.f, p.blanc, 0.55); chemin(c, 'M50-44L-14 8L-10 40Z'); c.fillStyle = p.f; chemin(c, 'M50-44L6 18L-10 40L-14 8Z'); },
};
/** Une icône en papier : ombre, tranche et contour blanc facultatif. */
export function objet(nom, taille, p, contour = 0) {
  return garder(`ob|${nom}|${taille | 0}|${Object.values(p).join('')}|${contour}`, () => {
    const m = taille * 0.42, T = taille + m * 2, nu = lutin(T, T, (c) => { c.translate(T / 2, T / 2); c.scale(taille / 100, taille / 100); c.lineJoin = 'round'; (OBJETS[nom] || OBJETS.eclat)(c, p); });
    const x = nu.getContext('2d'); x.setTransform(1, 0, 0, 1, 0, 0); x.globalCompositeOperation = 'source-atop'; poserTuile(x, tuilePapier(), T, T, { mode: 'source-atop', alpha: 0.05 });
    return lutin(T, T, (c) => {
      c.save(); c.shadowColor = 'rgba(10,14,20,.32)'; c.shadowBlur = taille * 0.11; c.shadowOffsetY = taille * 0.07;
      if (contour) { const b = lutin(T, T, (k) => { for (let i = 0; i < 24; i++) { const a = (i / 24) * TAU; k.drawImage(nu, Math.cos(a) * contour, Math.sin(a) * contour); } k.globalCompositeOperation = 'source-in'; k.fillStyle = '#FFFFFF'; k.fillRect(0, 0, T, T); }); c.drawImage(b, 0, 0); c.restore(); c.drawImage(nu, 0, 0); } else { c.drawImage(nu, 0, 0); c.restore(); }
    });
  });
}

/** Photo tirée sur papier, bord blanc et ruban. im : image ou null (cadre vide). */
export function tirage(ctx, im, l, h, { bord = 0.035, ruban = null, zoom = 1, legende = null, encre = '#1A1A1A', cle = '' } = {}) {
  const b = Math.max(l, h) * bord, bas = legende ? h * 0.2 : b;
  ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.42)'; ctx.shadowBlur = l * 0.05; ctx.shadowOffsetY = l * 0.022; ctx.fillStyle = '#FDFCF8'; ctx.fillRect(-l / 2, -h / 2, l, h); ctx.restore();
  ctx.save(); ctx.beginPath(); ctx.rect(-l / 2 + b, -h / 2 + b, l - b * 2, h - b - bas); ctx.clip(); if (im) couvrir(ctx, im, -l / 2 + b, -h / 2 + b, l - b * 2, h - b - bas, zoom, 0.5, 0.42); else { ctx.fillStyle = '#C9C5BC'; ctx.fillRect(-l / 2, -h / 2, l, h); } ctx.restore();
  ctx.save(); ctx.globalAlpha = 0.5; ctx.strokeStyle = 'rgba(0,0,0,.14)'; ctx.lineWidth = 2; ctx.strokeRect(-l / 2 + b, -h / 2 + b, l - b * 2, h - b - bas); ctx.restore();
  if (legende) { regler(ctx, texte, h * 0.085, -0.02); ctx.fillStyle = encre; ctx.textAlign = 'center'; ctx.fillText(legende, 0, h / 2 - bas * 0.36, l * 0.9); ctx.textAlign = 'left'; }
  if (ruban) { ctx.save(); ctx.translate(signe('rb', cle) * l * 0.12, -h / 2); ctx.rotate(-0.06 + signe('rr', cle) * 0.06); ctx.fillStyle = voile(ruban, 0.82); ctx.fillRect(-l * 0.13, -h * 0.05, l * 0.26, h * 0.1); ctx.restore(); }
}

/** Billet d'entrée : souche de couleur avec icône, bord dentelé. dessin(ctx, l, h) remplit la partie blanche. */
export function billet(cle, l, h, couleur, p, icone, n = 1) {
  return garder(`bi|${cle}|${l | 0}|${h | 0}|${couleur}|${icone}|${n}`, () => {
    const M = 50, r = h * 0.045, sou = h * 0.94;
    return lutin(l + M * 2, h + M * 2, (c) => {
      const f = new Path2D(), dents = 7, e = h / dents;
      f.moveTo(M, M + 6); f.lineTo(M + sou - r, M); f.arc(M + sou, M, r * 1.5, Math.PI, 0, true); f.lineTo(M + l, M);
      for (let i = 0; i < dents; i++) { f.arc(M + l, M + e * (i + 0.5), e * 0.3, -Math.PI / 2, Math.PI / 2, true); }
      f.lineTo(M + l, M + h); f.lineTo(M + sou + r * 1.5, M + h); f.arc(M + sou, M + h, r * 1.5, 0, Math.PI, true); f.lineTo(M, M + h - 4); f.closePath();
      c.save(); c.shadowColor = 'rgba(0,0,0,.34)'; c.shadowBlur = 26; c.shadowOffsetY = 14; c.fillStyle = '#FFFFFF'; c.fill(f); c.restore();
      c.save(); c.clip(f); c.fillStyle = '#FFFDF8'; c.fillRect(0, 0, l + M * 2, h + M * 2); c.fillStyle = couleur; c.fillRect(0, 0, M + sou, h + M * 2); poserTuile(c, tuilePapier(), l + M * 2, h + M * 2, { mode: 'soft-light', alpha: 0.5 });
      c.strokeStyle = 'rgba(0,0,0,.16)'; c.lineWidth = 3; c.setLineDash([9, 9]); c.beginPath(); c.moveTo(M + sou + 4, M + r * 2); c.lineTo(M + sou + 4, M + h - r * 2); c.stroke(); c.setLineDash([]);
      c.translate(M + sou / 2, M + h / 2); const bon = (x, k) => { c.save(); c.translate(x, 0); c.scale(k, k); c.fillStyle = '#FFFFFF'; rond(c, 0, -h * 0.13, h * 0.19); chemin(c, `M${-h * 0.25} ${h * 0.36}C${-h * 0.25} ${h * 0.02} ${h * 0.25} ${h * 0.02} ${h * 0.25} ${h * 0.36}Z`); c.fillStyle = couleur; rond(c, -h * 0.065, -h * 0.15, h * 0.024); rond(c, h * 0.065, -h * 0.15, h * 0.024); c.strokeStyle = couleur; c.lineWidth = h * 0.022; c.lineCap = 'round'; c.beginPath(); c.arc(0, -h * 0.12, h * 0.075, 0.35, Math.PI - 0.35); c.stroke(); c.restore(); };
      if (icone && OBJETS[icone]) { c.scale(h * 0.0066, h * 0.0066); OBJETS[icone](c, { ...p, a: '#FFFFFF' }); } else if (n >= 2) { bon(-h * 0.2, 0.86); bon(h * 0.2, 0.86); } else bon(0, 1);
      c.restore();
    });
  });
}

/** Pastille dentée d'un prix ou d'une remise. */
export function pastille(cle, R, couleur, lignes, encre) {
  return garder(`ps|${cle}|${R | 0}|${couleur}|${lignes.join('|')}`, () => {
    const pts = Array.from({ length: 48 }, (_, i) => { const a = (i / 48) * TAU, r = R * (1 + Math.cos(i * Math.PI / 2 * 1.0) * 0.0 + (i % 4 < 2 ? 0.035 : -0.035)); return [Math.cos(a) * r, Math.sin(a) * r]; });
    const e = encre || lisible(couleur, ['#141B16', '#FFFFFF']);
    return papierDecoupe(pts, couleur, { ombre: 0.36, dy: 12, flou: 22, papier: 0.35, dessus: (c) => { c.textAlign = 'center'; c.fillStyle = e; const g = composer(lignes[0], { police: titre, largeur: R * 1.62, max: R * 0.62, min: 14, lignesMax: 1, inter: -0.04 }); regler(c, titre, g.taille, -0.04); c.fillText(lignes[0], 0, lignes[1] ? g.taille * 0.18 : g.taille * 0.32); if (lignes[1]) { const q = composer(lignes[1], { police: texte, largeur: R * 1.3, max: R * 0.27, min: 12, lignesMax: 1 }); regler(c, texte, q.taille, 0); c.fillText(lignes[1], 0, g.taille * 0.18 + q.taille * 1.15); } } });
  });
}

/** Feuille de calendrier ; les jours entourés se tracent au feutre. */
export function calendrier(ctx, l, h, t, { titre: nom, jours = [], couleur, p, colonnes = 7, rangs = 4 }) {
  const tete = h * 0.24; ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.4)'; ctx.shadowBlur = 40; ctx.shadowOffsetY = 18; ctx.fillStyle = '#FFFDF8'; ctx.fillRect(-l / 2, -h / 2, l, h); ctx.restore();
  ctx.fillStyle = couleur; ctx.fillRect(-l / 2, -h / 2, l, tete); regler(ctx, titre, tete * 0.62, -0.03); ctx.textAlign = 'center'; ctx.fillStyle = lisible(couleur, ['#FFFFFF', p.encre], 2.4); ctx.fillText(nom, 0, -h / 2 + tete * 0.7, l * 0.9); ctx.textAlign = 'left';
  ctx.fillStyle = '#EFEBE1'; [-0.3, 0.3].forEach((k) => { ctx.save(); ctx.fillStyle = plusSombre(couleur, 0.35); rond(ctx, l * k, -h / 2 + 4, tete * 0.13); ctx.restore(); });
  const m = l * 0.06, cl = (l - m * 2) / colonnes, ch = (h - tete - m * 1.3) / rangs, c0 = [-l / 2 + m, -h / 2 + tete + m * 0.7];
  for (let i = 0; i < colonnes * rangs; i++) { const x = c0[0] + (i % colonnes) * cl, y = c0[1] + Math.floor(i / colonnes) * ch, vu = jours.includes(i + 1); ctx.fillStyle = vu ? melange(couleur, '#FFFFFF', 0.62) : '#ECE8DE'; arrondi(ctx, x + cl * 0.12, y + ch * 0.14, cl * 0.76, ch * 0.72, 5); ctx.fill(); }
  jours.forEach((j, n) => { const i = j - 1, k = prog(t, 0.45 + n * 0.32, 0.34, courbes.doux); if (k <= 0) return; const x = c0[0] + ((i % colonnes) + 0.5) * cl, y = c0[1] + (Math.floor(i / colonnes) + 0.5) * ch, r = Math.min(cl, ch) * 0.6; ctx.save(); ctx.strokeStyle = p.d; ctx.lineWidth = l * 0.011; ctx.lineCap = 'round'; ctx.beginPath(); for (let a = 0; a <= 40 * k; a++) { const q = -2.2 + (a / 40) * TAU * 1.12, rr = r * (1 + (a / 40) * 0.08); ctx.lineTo(x + Math.cos(q) * rr * 1.08, y + Math.sin(q) * rr); } ctx.stroke(); ctx.restore(); });
}

/** Tablette, téléphone ou écran d'ordinateur autour d'un contenu ; le dessin est centré en (0, 0). */
export function appareil(ctx, genre, l, h, contenu) {
  const b = genre === 'telephone' ? l * 0.035 : l * 0.045, r = genre === 'telephone' ? l * 0.13 : l * 0.055, haut = genre === 'ordinateur' ? b * 1.1 : genre === 'telephone' ? b : b * 1.7, bas = genre === 'ordinateur' ? b * 1.1 : genre === 'telephone' ? b : b * 2.1;
  ctx.save(); ctx.shadowColor = 'rgba(4,6,20,.55)'; ctx.shadowBlur = l * 0.09; ctx.shadowOffsetY = l * 0.045; ctx.fillStyle = '#12141C'; arrondi(ctx, -l / 2 - b, -h / 2 - haut, l + b * 2, h + haut + bas, r + b * 0.6); ctx.fill(); ctx.restore();
  ctx.strokeStyle = 'rgba(255,255,255,.16)'; ctx.lineWidth = 3; arrondi(ctx, -l / 2 - b + 3, -h / 2 - haut + 3, l + b * 2 - 6, h + haut + bas - 6, r + b * 0.5); ctx.stroke();
  ctx.save(); arrondi(ctx, -l / 2, -h / 2, l, h, genre === 'telephone' ? r * 0.8 : r * 0.35); ctx.clip(); contenu(ctx, l, h); const g = ctx.createLinearGradient(-l / 2, -h / 2, l * 0.2, h * 0.3); g.addColorStop(0, 'rgba(255,255,255,.16)'); g.addColorStop(0.42, 'rgba(255,255,255,.05)'); g.addColorStop(0.43, 'rgba(255,255,255,0)'); ctx.fillStyle = g; ctx.fillRect(-l / 2, -h / 2, l, h); ctx.restore();
  if (genre === 'telephone') { ctx.fillStyle = '#0B0C10'; arrondi(ctx, -l * 0.14, -h / 2 + l * 0.03, l * 0.28, l * 0.075, l * 0.04); ctx.fill(); }
  else if (genre === 'tablette') { ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, h / 2 + bas * 0.5, b * 0.42, 0, TAU); ctx.stroke(); ctx.fillStyle = '#2B2F3C'; rond(ctx, 0, -h / 2 - haut * 0.5, b * 0.14); }
  else { ctx.fillStyle = '#C9CCD3'; ctx.beginPath(); ctx.moveTo(-l * 0.62, h / 2 + bas); ctx.lineTo(l * 0.62, h / 2 + bas); ctx.lineTo(l * 0.6, h / 2 + bas + l * 0.035); ctx.lineTo(-l * 0.6, h / 2 + bas + l * 0.035); ctx.closePath(); ctx.fill(); }
}

/** Ligne de fissure du haut au bas de l'écran. */
export function fissure(L, H, g, x0 = 0.6, x1 = 0.34) {
  const h = graine(`fis${g}`), pts = []; const n = 15; let s = 1;
  for (let i = 0; i <= n; i++) { const k = i / n; s = -s; pts.push([L * mele(x0, x1, k) + s * L * (0.025 + h() * 0.05) * (i && i < n ? 1 : 0.4), H * borne(k + (i && i < n ? (h() - 0.5) * 0.035 : 0)) + (i === 0 ? -20 : i === n ? 20 : 0)]); }
  return pts;
}
/** Déchire l'image `im` le long de la fissure ; k de 0 (intacte) à 1 (écartée hors du cadre). */
export function ecarter(ctx, im, L, H, pts, k, g) {
  if (k <= 0) { ctx.drawImage(im, 0, 0, L, H); return; }
  const ouvrir = k < 0.2 ? (k / 0.2) * 0.045 : 0.045 + ((k - 0.2) / 0.8) ** 2.4 * 1.02, d = L * ouvrir, br = bruit1(`${g}b`);
  [[-1, 0], [1, 1]].forEach(([s, cote]) => {
    const bord = pts.map(([x, y], i) => [x - s * (9 + Math.abs(br(i * 2.7 + cote * 9)) * 26), y]); // la tranche blanche dépasse du papier imprimé
    const contour = (p) => { ctx.beginPath(); ctx.moveTo(cote ? L + 60 : -60, -60); p.forEach(([x, y]) => ctx.lineTo(x, y)); ctx.lineTo(cote ? L + 60 : -60, H + 60); ctx.closePath(); };
    ctx.save(); ctx.translate(s * d + (cote ? L : 0), H * 0.55); ctx.rotate(s * ouvrir * 0.16); ctx.translate(-(cote ? L : 0), -H * 0.55 + ouvrir * H * 0.06);
    ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.5)'; ctx.shadowBlur = 34; ctx.shadowOffsetX = -s * 6; ctx.shadowOffsetY = 10; ctx.fillStyle = '#FBF9F3'; contour(bord); ctx.fill(); ctx.restore();
    contour(pts); ctx.clip(); ctx.drawImage(im, 0, 0, L, H); ctx.restore();
  });
}

/** Feuilles de couleur qui montent l'une après l'autre, bord coupé en vague. k de 0 à 1. */
export function monter(ctx, L, H, k, couleurs, g = '') {
  couleurs.forEach((c, i) => {
    const e = 0.16, p = courbes.doux(borne((k - i * e) / (1 - (couleurs.length - 1) * e))); if (p <= 0) return;
    const im = garder(`mt${c}${L}x${H}${g}${i}`, () => { const b = bruit1(`mt${g}${i}`), pts = []; for (let x = -80; x <= L + 80; x += 40) pts.push([x, (b(x / L * 1.7) * 0.5 + Math.sin(x / L * 4 + i * 2) * 0.35) * H * 0.028 - (x / L) * H * 0.018 * (i % 2 ? -1 : 1)]); return papierDecoupe([...pts, [L + 80, H * 1.12], [-80, H * 1.12]], c, { ombre: 0.4, dy: -10, flou: 34, papier: 0.35, tranche: 0.4 }); });
    placer(ctx, im, 0, mele(H * 1.06, -H * 0.05, p));
  });
}
