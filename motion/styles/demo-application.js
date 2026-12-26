// Démo d'application : un téléphone en volume, une lumière colorée, des mots qui s'allument.
import { borne, courbes, lisible, melange, mele, plusClair, plusSombre, prog, TAU, voile, decaler } from './noyau.js';
import { composer, ecrire, regler, BASE } from './texte.js';
import { arrondi, flou, garder, grain, halo, lutin, poser, polygone, projeter, surQuad, vignette } from './matieres.js';
import { police } from './polices.js';
import { rect } from './modeles.js';
import { habiller } from './base.js';

const gros = police('V Urbanist', 800), texte = police('V Urbanist', 600), fin = police('V Urbanist', 500, { italique: true });
const tons = (S) => ({ fond: S.pal.fond, encre: S.pal.texte, vif: S.pal.a, doux: melange(S.pal.texte, S.pal.fond, 0.35) });
const degrade = (ctx, S, x0, x1, y0 = 0, y1 = 0) => { const g = ctx.createLinearGradient(x0, y0, x1, y1); g.addColorStop(0, S.pal.a); g.addColorStop(1, S.pal.b); return g; };

/** Sphère de fil : des cercles inclinés, en rotation lente. */
function sphere(ctx, S, cx, cy, r, t, alpha) {
  ctx.save(); ctx.globalAlpha *= alpha; ctx.globalCompositeOperation = 'lighter'; ctx.lineWidth = 1.5 * S.u;
  for (let k = 0; k < 26; k++) {
    ctx.strokeStyle = k % 3 ? voile(S.pal.a, 0.32) : voile(S.pal.b, 0.6); ctx.beginPath();
    for (let i = 0; i <= 64; i++) { const a = (i / 64) * TAU, q = (k / 26) * Math.PI, x = Math.cos(a) * r, y = Math.sin(a) * r * Math.cos(q), z = Math.sin(a) * r * Math.sin(q), [X, Y] = projeter([x, y, z], { rx: 18, ry: t * 14 + 20, rz: 24, cx, cy, foyer: 2600 }); i ? ctx.lineTo(X, Y) : ctx.moveTo(X, Y); }
    ctx.stroke();
  }
  ctx.restore();
}
/** Téléphone en volume : écran projeté, tranche en couches, reflet. */
function telephone3d(ctx, S, im, cx, cy, h, { rx, ry, rz }) {
  const l = im.width * h / im.height, e = l * 0.085, coins = (z) => [[-l / 2, -h / 2, z], [l / 2, -h / 2, z], [l / 2, h / 2, z], [-l / 2, h / 2, z]].map((p) => projeter(p, { rx, ry, rz, cx, cy, foyer: 2300 }));
  const bord = (z, inset = 0) => { const pts = [], r = l * 0.13; [[1, -1, -90], [1, 1, 0], [-1, 1, 90], [-1, -1, 180]].forEach(([sx, sy, a0]) => { for (let i = 0; i <= 7; i++) { const a = (a0 + i * 90 / 7) * Math.PI / 180; pts.push(projeter([sx * (l / 2 - r) + Math.cos(a) * (r - inset), sy * (h / 2 - r) + Math.sin(a) * (r - inset), z], { rx, ry, rz, cx, cy, foyer: 2300 })); } }); return pts; };
  ctx.save(); ctx.shadowColor = voile(S.pal.ombre, 0.7); ctx.shadowBlur = 90 * S.u; ctx.shadowOffsetY = 60 * S.u; ctx.fillStyle = '#0a0a0c'; polygone(ctx, bord(e)); ctx.fill(); ctx.restore();
  const n = 14; for (let i = 0; i <= n; i++) { const k = i / n, v = 0.16 + 0.5 * Math.sin(k * Math.PI) ** 0.6; polygone(ctx, bord(e * (1 - k))); ctx.fillStyle = melange('#101218', '#C9CEDA', v); ctx.fill(); }
  surQuad(ctx, im, coins(-1), 12);
  // reflet qui suit l'inclinaison
  ctx.save(); polygone(ctx, bord(-1, l * 0.03)); ctx.clip(); const q = coins(-1), dx = (ry + 40) / 80; const g = ctx.createLinearGradient(mele(q[0][0], q[1][0], dx - 0.35), q[0][1], mele(q[0][0], q[1][0], dx + 0.35), q[2][1]); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, 'rgba(255,255,255,.13)'); g.addColorStop(0.51, 'rgba(255,255,255,.03)'); g.addColorStop(1, 'rgba(255,255,255,0)'); ctx.fillStyle = g; ctx.fillRect(cx - l * 1.5, cy - h, l * 3, h * 2); ctx.restore();
}
const H = habiller({
  police: gros, texte, tons, policeCite: police('V Urbanist', 700), policeSurtitre: fin, maxSurtitre: 54, inter: -0.035, interligne: 1.0, max: { petit: 54, normal: 104, grand: 176, geant: 380 }, rayon: 44, pastille: 0.7,
  mots(ctx, S, b, x, y, a, t, { c, retard = 0, couleur, petit }) {
    ecrire(ctx, b, x, y, a, (k, m, mx, my, taille) => {
      const q = t - retard - m.i * Math.min(0.09, 0.7 / b.mots.length), p = prog(q, 0, 0.7); if (p <= 0) return;
      k.save(); k.globalAlpha *= p; const dy = (1 - p) * taille * 0.5;
      if (m.accent) { const l = prog(q, 0.25, 0.8, courbes.doux); k.shadowColor = voile(S.pal.a, 0.9 * l); k.shadowBlur = taille * (petit ? 0.3 : 0.55) * l; k.fillStyle = degrade(k, S, mx, mx + m.l); k.fillText(m.texte, mx, my + dy); if (S.pal.sombre) k.fillText(m.texte, mx, my + dy); } else { k.fillStyle = couleur || c.encre; k.fillText(m.texte, mx, my + dy); }
      k.restore();
    });
  },
  entree: (t, S, i, role) => { const p = prog(t, 0, 0.75); return { dy: (1 - p) * 120 * S.u, alpha: borne(p * 1.3), ech: 0.94 + 0.06 * p, rot: (1 - p) * (i % 2 ? 2 : -2) }; },
  encreCarte: (S, role) => (role === 'bouton' || role === 'nous' ? lisible(S.pal.a, ['#FFFFFF', '#0b0b12'], 3.4) : S.pal.texte),
  carte(ctx, S, r, { role }) {
    const ray = role === 'bouton' ? r.h / 2 : 34 * S.u; if (role === 'photo') return;
    ctx.save(); arrondi(ctx, r.x, r.y, r.l, r.h, ray);
    if (role === 'bouton' || role === 'nous') { ctx.shadowColor = voile(S.pal.a, 0.75); ctx.shadowBlur = 60 * S.u; ctx.fillStyle = degrade(ctx, S, r.x, r.x + r.l); ctx.fill(); ctx.restore(); return; }
    ctx.shadowColor = voile(S.pal.ombre, 0.45); ctx.shadowBlur = 50 * S.u; ctx.shadowOffsetY = 24 * S.u; ctx.fillStyle = S.pal.carte; ctx.fill(); ctx.restore();
    arrondi(ctx, r.x + 1, r.y + 1, r.l - 2, r.h - 2, ray); const g = ctx.createLinearGradient(r.x, r.y, r.x + r.l, r.y + r.h), f = role === 'apres' ? 1 : 0.42; g.addColorStop(0, voile(S.pal.a, f)); g.addColorStop(0.5, voile(S.pal.texte, 0.1)); g.addColorStop(1, voile(S.pal.b, f)); ctx.strokeStyle = g; ctx.lineWidth = (role === 'apres' ? 4 : 2.4) * S.u; ctx.stroke();
    if (role === 'apres') { ctx.save(); ctx.clip(); halo(ctx, r.x + r.l * 0.9, r.y + r.h * 0.1, r.l * 0.5, S.pal.a, 0.35); ctx.restore(); }
  },
  puce(ctx, S, r, { i, t, numero, texte: n }) {
    const p = prog(t, 0.15, 0.5, courbes.rebond); poser(ctx, r.cx, r.cy, { ech: p }, (k) => { k.shadowColor = voile(S.pal.a, 0.6); k.shadowBlur = 34 * S.u; arrondi(k, -r.h / 2, -r.h / 2, r.h, r.h, r.h * 0.3); k.fillStyle = degrade(k, S, -r.h / 2, r.h / 2, -r.h / 2, r.h / 2); k.fill(); k.shadowColor = 'transparent'; k.fillStyle = k.strokeStyle = lisible(S.pal.a, ['#FFFFFF', '#0b0b12'], 3.4); if (numero) { regler(k, gros, r.h * 0.58); k.textAlign = 'center'; k.fillText(n, 0, r.h * 0.2); k.textAlign = 'left'; } else { k.lineWidth = r.h * 0.09; k.lineCap = k.lineJoin = 'round'; const q = prog(t, 0.4, 0.35, courbes.doux), A = [-r.h * 0.2, r.h * 0.01], B = [-r.h * 0.05, r.h * 0.15], C = [r.h * 0.21, -r.h * 0.15], m = Math.min(1, q * 2.4), f = borne((q - 0.417) / 0.583); if (q > 0) { k.beginPath(); k.moveTo(...A); k.lineTo(mele(A[0], B[0], m), mele(A[1], B[1], m)); if (f) k.lineTo(mele(B[0], C[0], f), mele(B[1], C[1], f)); k.stroke(); } } });
  },
  apresPanneau(ctx, S, r, { role, t, bloc, yBloc }) { if (role !== 'avant') return; const p = prog(t, S.duree * 0.3, 0.5, courbes.doux); ctx.save(); ctx.globalAlpha *= 0.55 * p; ctx.fillStyle = S.pal.carte; ctx.restore(); ctx.fillStyle = voile(S.pal.texte, 0.75); bloc.lignes.forEach((l) => ctx.fillRect(r.x + r.l * 0.08, yBloc + l.y + bloc.taille * 0.48, l.l * p, 5 * S.u)); },
  app: (S) => ({ fond: S.pal.ecran, texte: S.pal.surEcran, carte: melange(S.pal.ecran, S.pal.surEcran, 0.08), a: S.pal.a, b: S.pal.b, surA: lisible(S.pal.a, ['#FFFFFF', '#0b0b12'], 3.4), fort: gros, normal: texte }),
  ecartLegende: 190, maxChiffre: 440,
  sousChiffre(ctx, S, r, t, p, n) { const cx = n.cx, cy = n.cy + n.h * 0.03, R = Math.min(S.zone.l * 0.48, S.zone.h * 0.4, Math.max(n.h * 0.86, n.nombre * 0.6)); ctx.save(); ctx.lineCap = 'round'; ctx.lineWidth = 16 * S.u; ctx.strokeStyle = voile(S.pal.texte, 0.09); ctx.beginPath(); ctx.arc(cx, cy, R, 0, TAU); ctx.stroke(); ctx.shadowColor = S.pal.a; ctx.shadowBlur = 50 * S.u; ctx.strokeStyle = degrade(ctx, S, cx - R, cx + R, cy - R, cy + R); ctx.beginPath(); ctx.arc(cx, cy, R, -Math.PI / 2, -Math.PI / 2 + TAU * p * 0.999); ctx.stroke(); ctx.restore(); },
  nombre(ctx, S, s, x, y, taille, w) { ctx.shadowColor = voile(S.pal.a, 0.8); ctx.shadowBlur = taille * 0.22; ctx.fillStyle = degrade(ctx, S, x, x + w, y - taille, y); ctx.fillText(s, x, y); },
  centrer: true, dansRond: true,
});
H.trousse.telephone = (S, r, d) => {
  const h = Math.min(r.h * (S.large ? 0.98 : 1.04), r.l * 2.1), im = H.trousse.ecran(S, h, d, '#08090c'), cx = r.cx, cy = r.y + h / 2;
  return (ctx, t) => {
    const p = prog(t, 0.05, 1.2, courbes.sortie), k = prog(t, 0, S.duree, courbes.sinus); halo(ctx, cx, cy, h * 0.75, S.pal.a, 0.4 * p); sphere(ctx, S, cx, cy, h * 0.52, t, 0.9 * p);
    telephone3d(ctx, S, im, cx, cy + (1 - p) * S.H * 0.7, h, { rx: mele(26, 8, p) - k * 5, ry: mele(-62, -27, p) + k * 34, rz: mele(-14, 4, p) - k * 3 });
  };
};
export default {
  id: 'demo-application',
  ambiances: {
    aurore: { fond: '#07060F', texte: '#F6F4FF', a: '#8B6CFF', b: '#FF6FB1', carte: '#15131F', ecran: '#FFFFFF', surEcran: '#12101C', ombre: '#000000', sombre: true, vif: '#8B6CFF' },
    lagon: { fond: '#03110F', texte: '#EEFFFA', a: '#1FE0B3', b: '#3BA7FF', carte: '#0C201D', ecran: '#FFFFFF', surEcran: '#07211C', ombre: '#000000', sombre: true, vif: '#1FE0B3' },
    matin: { fond: '#FBF4EC', texte: '#23150F', a: '#E8480F', b: '#D41E6B', carte: '#FFFFFF', ecran: '#FFFFFF', surEcran: '#23150F', ombre: '#7A3D1E', sombre: false, vif: '#E8480F' },
  },
  marque: (m) => ({ a: m.accent, b: m.accent2 && !/^#f{6}$/i.test(m.accent2) ? m.accent2 : decaler(m.accent, 45, 1, 1.15), fond: melange(m.accent, '#050508', 0.95), carte: melange(m.accent, '#0E0E14', 0.9), vif: m.accent }),
  polices: { titre: gros, texte },
  fond(ctx, S, t) {
    const { L, H: h } = S, R = Math.max(L, h), g = S.i * 1.7, f = S.pal.sombre ? 1 : 0.55;
    ctx.drawImage(flou(S, (c) => { c.fillStyle = S.pal.fond; c.fillRect(0, 0, L, h); halo(c, L * (0.5 + 0.42 * Math.cos(g + t * 0.16)), h * (0.36 + 0.28 * Math.sin(g * 1.3 + t * 0.12)), R * 0.5, S.pal.a, 0.66 * f); halo(c, L * (0.5 - 0.46 * Math.cos(g * 0.8 + t * 0.13)), h * (0.76 + 0.2 * Math.sin(g + t * 0.15)), R * 0.46, S.pal.b, 0.46 * f); halo(c, L * 0.1, h * 0.02, R * 0.3, S.pal.b, 0.2 * f); }), 0, 0, L, h);
    if (S.pal.sombre) vignette(ctx, L, h, 0.34);
    if (!['ecran', 'liste', 'etapes', 'message', 'image', 'chiffre'].includes(S.modele)) sphere(ctx, S, L * (S.large ? 0.82 : 0.86), h * (S.large ? 0.6 : 0.86), Math.min(L, h) * 0.5, t + S.i, S.pal.sombre ? 0.75 : 0.5);
  },
  dessus(ctx, S, t) { grain(ctx, S.L, S.H, t, 0.12, 24, 'overlay'); },
  trousse: H.trousse, scenes: H.scenes,
  transition: { duree: 0.75, dessiner(ctx, avant, apres, p, S) { // un rideau de lumière balaie l'image
    const { L, H: h } = S, k = courbes.doux(p), n = 9, y = (x) => h * (1.25 - k * 1.55) + Math.sin((x / L) * Math.PI) * h * 0.13 * Math.sin(k * Math.PI);
    avant(ctx); ctx.save(); ctx.beginPath(); ctx.moveTo(0, y(0)); for (let i = 1; i <= 24; i++) ctx.lineTo(L * i / 24, y(L * i / 24)); ctx.lineTo(L, h); ctx.lineTo(0, h); ctx.closePath(); ctx.clip(); apres(ctx); ctx.restore();
    ctx.save(); ctx.globalCompositeOperation = S.pal.sombre ? 'lighter' : 'source-over'; for (let j = 0; j < n; j++) { const e = (n - j) * 15 * S.u; ctx.strokeStyle = voile(j < n / 2 ? S.pal.b : S.pal.a, 0.085 * Math.sin(k * Math.PI) ** 0.5); ctx.lineWidth = e; ctx.beginPath(); for (let i = 0; i <= 24; i++) { const x = L * i / 24; i ? ctx.lineTo(x, y(x)) : ctx.moveTo(x, y(x)); } ctx.stroke(); } ctx.strokeStyle = '#fff'; ctx.globalAlpha = Math.sin(k * Math.PI); ctx.lineWidth = 4 * S.u; ctx.beginPath(); for (let i = 0; i <= 24; i++) { const x = L * i / 24; i ? ctx.lineTo(x, y(x)) : ctx.moveTo(x, y(x)); } ctx.stroke(); ctx.restore();
  } },
};
