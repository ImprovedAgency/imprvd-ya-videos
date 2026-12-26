// Néon de nuit : un mur de briques, des tubes qui s'allument, leur lumière sur le mur et le sol mouillé.
import { borne, bruit1, courbes, graine, lisible, melange, mele, plusClair, plusSombre, prog, signe, TAU, voile, decaler } from './noyau.js';
import { composer, ecrire, regler } from './texte.js';
import { arrondi, couvrir, flou, garder, grain, halo, lutin, poser, polygone, poserTuile, toile, tuileGrain, tuilePapier, vignette } from './matieres.js';
import { police } from './polices.js';
import { rect } from './modeles.js';
import { habiller } from './base.js';

const neon = police('V Neon', 400), texte = police('V Nunito', 800);
const tons = (S) => { const l = [S.pal.a, S.pal.b, S.pal.c], k = S.i % 3; return { fond: S.pal.fond, encre: S.pal.blanc, vif: l[k], autre: l[(k + 1) % 3], doux: l[(k + 1) % 3] }; };
/** Allumage : quelques ratés, puis plein feu. */
function feu(t, g) { if (t <= 0) return 0; const r = graine(`feu${g}`), d = 0.34 + r() * 0.2; if (t < d) { const k = Math.floor(t * 24); return graine(`feu${g}|${k}`)() > 0.52 ? 0.85 : 0.08; } return 0.97 + 0.03 * Math.sin(t * 40 + r() * 6) - (graine(`f${g}|${Math.floor(t * 12)}`)() > 0.985 ? 0.35 : 0); }
const mur = (S) => garder(`mur${S.pal.fond}${S.L}x${S.H}`, () => lutin(S.L, S.H, (c, L, H) => {
  const h = 58 * S.u, l = 168 * S.u, r = graine('briques'); c.fillStyle = plusSombre(S.pal.fond, 0.55); c.fillRect(0, 0, L, H);
  for (let j = 0; j * h < H; j++) for (let i = -1; i * l < L + l; i++) { const x = i * l + (j % 2 ? l / 2 : 0), y = j * h, v = r(); c.fillStyle = melange(S.pal.fond, v > 0.5 ? plusClair(S.pal.fond, 0.16) : plusSombre(S.pal.fond, 0.35), r() * 0.9); arrondi(c, x + 3, y + 3, l - 6 * S.u, h - 6 * S.u, 4); c.fill(); c.fillStyle = 'rgba(255,255,255,.035)'; c.fillRect(x + 5, y + 3, l - 12, 3); c.fillStyle = 'rgba(0,0,0,.25)'; c.fillRect(x + 5, y + h - 9, l - 12, 4); }
  poserTuile(c, tuilePapier(), L, H, { mode: 'overlay', alpha: 0.75 });
}));
/** Texte en tube : halo large, tube coloré, cœur blanc. e : intensité. */
function tube(ctx, S, dessin, couleur, taille, e) {
  if (e <= 0.02) { ctx.save(); ctx.globalAlpha *= 0.5; ctx.strokeStyle = ctx.fillStyle = melange(couleur, S.pal.fond, 0.78); dessin(ctx, 0); ctx.restore(); return; }
  ctx.save(); ctx.globalAlpha *= 0.35 + 0.65 * e; ctx.fillStyle = ctx.strokeStyle = couleur; ctx.shadowColor = couleur; ctx.shadowBlur = taille * 0.75 * e; dessin(ctx, 0); ctx.shadowBlur = taille * 0.24 * e; dessin(ctx, 0); ctx.shadowBlur = taille * 0.07; ctx.fillStyle = ctx.strokeStyle = melange(couleur, '#ffffff', 0.82 * e); dessin(ctx, 1); ctx.restore();
}
/** Contour lumineux : deux couches larges et une fine. */
function cadre(ctx, S, r, ray, couleur, e, ep = 7) { tube(ctx, S, (c, n) => { c.lineWidth = (n ? ep * 0.42 : ep) * S.u; arrondi(c, r.x, r.y, r.l, r.h, ray); c.stroke(); }, couleur, 70 * S.u, e); }
const H = habiller({
  police: neon, texte, tons, policeSurtitre: neon, maxSurtitre: 62, centrer: true, dansRond: true, inter: 0, interligne: 1.06, max: { petit: 62, normal: 116, grand: 200, geant: 420 }, maxChiffre: 440, maxPanneau: 92, policePetit: neon, rayon: 40, cadre: 0, pastille: 0.62, interTexte: 0,
  mots(ctx, S, b, x, y, a, t, { c, retard = 0, couleur, petit }) {
    const uni = !b.mots.some((m) => m.accent);
    ecrire(ctx, b, x, y, a, (k, m, mx, my, taille) => { const q = t - retard - m.i * Math.min(0.16, 0.9 / b.mots.length); if (t - retard < 0 && petit) return; const col = m.accent ? c.vif : petit ? couleur === c.encre || !couleur ? c.autre : couleur : uni && (b.lignes.length > 1 ? m.ligne % 2 : m.i % 2) ? c.vif : c.encre; tube(k, S, (o) => o.fillText(m.texte, mx, my), col === c.encre ? melange(c.encre, c.autre, 0.25) : col, taille * 0.62, feu(q, `${S.cle}${m.texte}${m.i}`)); });
  },
  entree: (t) => ({ alpha: t > 0 ? 1 : 0 }),
  encreCarte: (S) => S.pal.blanc,
  carte(ctx, S, r, { role, i, t }) {
    const l = [S.pal.a, S.pal.b, S.pal.c], c = tons(S), col = role === 'avant' ? melange(S.pal.blanc, S.pal.fond, 0.45) : role === 'apres' || role === 'bouton' || role === 'nous' ? c.vif : role === 'client' ? c.autre : l[(S.i + i) % 3], e = feu(t, `${S.cle}${role}${i}`), ray = role === 'bouton' ? r.h / 2 : 30 * S.u;
    arrondi(ctx, r.x, r.y, r.l, r.h, ray); ctx.fillStyle = voile(plusSombre(S.pal.fond, 0.6), 0.72); ctx.fill(); ctx.save(); ctx.clip(); halo(ctx, r.cx, r.cy, r.l * 0.6, col, 0.16 * e); ctx.restore(); cadre(ctx, S, r, ray, col, role === 'avant' ? Math.min(e, 0.35 + 0.65 * (t < S.duree * 0.3 ? 1 : 0)) : e, role === 'photo' ? 9 : 7);
  },
  puce(ctx, S, r, { i, t, numero, texte: n }) { const col = [S.pal.a, S.pal.b, S.pal.c][(S.i + i) % 3], e = feu(t - 0.1, `${S.cle}p${i}`), h = r.h / 2; if (numero) { regler(ctx, neon, r.h * 1.05); ctx.textAlign = 'center'; tube(ctx, S, (c) => c.fillText(n, r.cx, r.cy + r.h * 0.36), col, 50 * S.u, e); ctx.textAlign = 'left'; } else tube(ctx, S, (c, k) => { c.lineWidth = (k ? 3.4 : 8) * S.u; c.lineCap = c.lineJoin = 'round'; c.beginPath(); for (let j = 0; j <= 10; j++) { const a = -Math.PI / 2 + (j / 10) * TAU, q = j % 2 ? h * 0.42 : h * 0.92; c.lineTo(r.cx + Math.cos(a) * q, r.cy + Math.sin(a) * q); } c.closePath(); c.stroke(); }, col, 40 * S.u, e); },
  nombre(ctx, S, s, x, y, taille, w, t) { ctx.textAlign = 'center'; tube(ctx, S, (c) => c.fillText(s, x + w / 2, y), tons(S).vif, taille * 0.4, feu(t, S.cle)); ctx.textAlign = 'left'; },
  ecartLegende: 190,
  sousChiffre(ctx, S, r, t, p, z) { const R = Math.min(S.zone.l * 0.48, S.zone.h * 0.4, Math.max(z.h * 0.84, z.nombre * 0.6)), c = tons(S); tube(ctx, S, (k, n) => { k.lineWidth = (n ? 4 : 10) * S.u; k.lineCap = 'round'; k.beginPath(); k.arc(z.cx, z.cy + z.h * 0.03, R, -Math.PI / 2, -Math.PI / 2 + TAU * Math.max(0.002, p)); k.stroke(); }, c.autre, 90 * S.u, 1); },
  app: (S) => ({ fond: '#0B0A14', texte: '#FFFFFF', carte: '#1B1930', a: tons(S).vif, b: tons(S).autre, surA: lisible(tons(S).vif, ['#0B0A14', '#FFFFFF'], 4), fort: texte, normal: texte }),
});
H.trousse.telephone = (S, r, d) => { const h = Math.min(r.h, r.l * 2.05), im = H.trousse.ecran(S, h, d, '#05050a'), l = im.width; return (ctx, t) => { const e = feu(t, `${S.cle}tel`), p = prog(t, 0, 0.7), c = tons(S); halo(ctx, r.cx, r.y + h / 2, h * 0.7, c.vif, 0.35 * e); poser(ctx, r.cx, r.y + h / 2 + (1 - p) * 90 * S.u, { alpha: p }, (k) => { k.globalAlpha *= 0.35 + 0.65 * e; k.drawImage(im, -l / 2, -h / 2); k.globalAlpha = p; cadre(k, S, rect(-l / 2 - 16 * S.u, -h / 2 - 16 * S.u, l + 32 * S.u, h + 32 * S.u), l * 0.17, c.vif, e, 10); }); }; };

export default {
  id: 'neon-nuit',
  ambiances: {
    boulevard: { fond: '#241B3A', blanc: '#FFF6FB', a: '#FF3EA5', b: '#29E3FF', c: '#FFD23F', texte: '#FFF6FB', vif: '#FF3EA5' },
    ambre: { fond: '#2B1712', blanc: '#FFF8EC', a: '#FF7A1A', b: '#FFC83D', c: '#FF4D5E', texte: '#FFF8EC', vif: '#FF7A1A' },
    jungle: { fond: '#0F2A26', blanc: '#F1FFF8', a: '#3DFF9E', b: '#F9FF4A', c: '#4AD8FF', texte: '#F1FFF8', vif: '#3DFF9E' },
  },
  marque: (m) => ({ a: vifNeon(m.accent), b: vifNeon(m.accent2 && !/^#f{6}$/i.test(m.accent2) ? m.accent2 : decaler(m.accent, 150)), c: vifNeon(decaler(m.accent, 60)), fond: melange(decaler(m.accent, 0, 0.6, 0.6), '#14101f', 0.78), vif: m.accent }),
  polices: { titre: neon, texte },
  fond(ctx, S, t) {
    const { L, H: h } = S, c = tons(S), sol = h * (S.large ? 0.86 : 0.82), e = S.i ? feu(t - 0.05, `${S.cle}m`) : 1, R = Math.max(L, h); ctx.drawImage(mur(S), 0, 0);
    ctx.save(); ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = '#5d5670'; ctx.fillRect(0, 0, L, h); ctx.restore();
    ctx.save(); ctx.globalCompositeOperation = 'color-dodge'; halo(ctx, L * 0.42, h * 0.36, R * 0.48, c.vif, 0.42 * e); halo(ctx, L * 0.75, h * 0.6, R * 0.36, c.autre, 0.3 * e); ctx.restore(); halo(ctx, L * 0.5, h * 0.4, R * 0.5, c.vif, 0.13 * e);
    // sol mouillé : les couleurs s'y étirent
    const g = ctx.createLinearGradient(0, sol, 0, h); g.addColorStop(0, plusSombre(S.pal.fond, 0.82)); g.addColorStop(1, plusSombre(S.pal.fond, 0.6)); ctx.fillStyle = g; ctx.fillRect(0, sol, L, h - sol); ctx.save(); ctx.beginPath(); ctx.rect(0, sol, L, h - sol); ctx.clip(); ctx.globalCompositeOperation = 'lighter'; const n = bruit1('sol'); for (let i = 0; i < 46; i++) { const y = sol + ((i + 0.5) / 46) * (h - sol), k = i / 46, w = L * (0.1 + 0.35 * n(i * 0.7 + t * 0.9)), dx = (n(i * 1.3 - t * 0.7) - 0.5) * 130 * S.u; [[c.vif, 0.34], [c.autre, 0.7], [c.encre, 0.52]].forEach(([col, px], j) => { ctx.fillStyle = voile(col, (j === 2 ? 0.09 : 0.3) * (1 - k * 0.7) * e); ctx.beginPath(); ctx.ellipse(L * px + dx * (1 + k), y, w * (0.5 + k * 0.6), 3.2 * S.u, 0, 0, TAU); ctx.fill(); }); } ctx.restore(); ctx.fillStyle = 'rgba(0,0,0,.55)'; ctx.fillRect(0, sol - 5 * S.u, L, 9 * S.u); vignette(ctx, L, h, 0.6, '#05030c');
  },
  dessus(ctx, S, t) { grain(ctx, S.L, S.H, t, 0.2, 24); },
  trousse: H.trousse, scenes: H.scenes,
  transition: { duree: 0.42, dessiner(ctx, avant, apres, p, S) { // coupure de courant
    if (p < 0.5) { avant(ctx); const k = Math.floor(p * 12) % 2 ? 0.92 : 0.45; ctx.fillStyle = `rgba(4,3,10,${k})`; ctx.fillRect(0, 0, S.L, S.H); } else { apres(ctx); ctx.fillStyle = `rgba(4,3,10,${(1 - p) * 1.7})`; ctx.fillRect(0, 0, S.L, S.H); }
  } },
};
const vifNeon = (c) => { let x = decaler(c, 0, 1.4, 1); for (let i = 0; i < 6 && lum(x) < 0.32; i++) x = plusClair(x, 0.16); return x; };
const lum = (c) => { const [r, v, b] = [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) / 255); return 0.3 * r + 0.59 * v + 0.11 * b; };
