// Interface de verre : cartes translucides, lumière claire, mots fins et mots lumineux.
import { borne, courbes, lisible, melange, mele, plusClair, prog, signe, TAU, voile, decaler, franc } from './noyau.js';
import { composer, ecrire, regler } from './texte.js';
import { arrondi, curseur, flou, garder, halo, lutin, poser, polygone } from './matieres.js';
import { police } from './polices.js';
import { rect } from './modeles.js';
import { habiller, lettrages } from './base.js';

const gros = police('V Nunito', 900), leger = police('V Nunito', 400, { italique: true }), texte = police('V Nunito', 700);
const tons = (S) => ({ fond: S.pal.fond, encre: S.pal.texte, vif: S.pal.a, doux: melange(S.pal.texte, S.pal.fond, 0.3) });
function lumiere(c, S, t) {
  const { L, H } = S, R = Math.max(L, H), g = S.i * 2.1; c.fillStyle = S.pal.fond; c.fillRect(0, 0, L, H);
  halo(c, L * (0.5 + 0.45 * Math.cos(g + t * 0.2)), H * (0.3 + 0.24 * Math.sin(g + t * 0.17)), R * 0.44, S.pal.b, 0.85); halo(c, L * (0.5 - 0.5 * Math.cos(g * 1.1 + t * 0.15)), H * (0.72 + 0.2 * Math.cos(g + t * 0.14)), R * 0.46, S.pal.c, 0.9); halo(c, L * (0.6 + 0.3 * Math.sin(g + t * 0.1)), H * 0.52, R * 0.3, '#ffffff', 0.7); halo(c, L * 0.15, H * 0.95, R * 0.34, S.pal.a, 0.32);
}
/** Bulles de verre en arrière-plan. */
function goutte(ctx, S, x, y, r) {
  ctx.save(); ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); let g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.05, x, y, r); g.addColorStop(0, 'rgba(255,255,255,.85)'); g.addColorStop(0.35, 'rgba(255,255,255,.22)'); g.addColorStop(0.8, voile(S.pal.b, 0.22)); g.addColorStop(1, voile(S.pal.a, 0.34)); ctx.shadowColor = voile(S.pal.a, 0.3); ctx.shadowBlur = r * 0.4; ctx.shadowOffsetY = r * 0.2; ctx.fillStyle = g; ctx.fill(); ctx.shadowColor = 'transparent'; ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(255,255,255,.8)'; ctx.stroke(); ctx.beginPath(); ctx.ellipse(x - r * 0.36, y - r * 0.46, r * 0.24, r * 0.12, -0.7, 0, TAU); ctx.fillStyle = 'rgba(255,255,255,.9)'; ctx.fill(); ctx.restore();
}
function verre(ctx, S, r, ray, { teinte = null, force = 0.56 } = {}) {
  ctx.save(); ctx.shadowColor = voile(melange(S.pal.a, S.pal.texte, 0.55), 0.24); ctx.shadowBlur = 70 * S.u; ctx.shadowOffsetY = 34 * S.u; arrondi(ctx, r.x, r.y, r.l, r.h, ray); ctx.fillStyle = teinte ? teinte : '#fff'; if (!teinte) ctx.globalAlpha *= 0.42; ctx.fill(); ctx.restore();
  ctx.save(); arrondi(ctx, r.x, r.y, r.l, r.h, ray); ctx.clip(); let g = ctx.createLinearGradient(r.x, r.y, r.x + r.l * 0.4, r.y + r.h); if (teinte) { g.addColorStop(0, voile('#ffffff', 0.34)); g.addColorStop(0.5, voile('#ffffff', 0)); g.addColorStop(1, voile('#000000', 0.06)); } else { g.addColorStop(0, voile('#ffffff', force + 0.32)); g.addColorStop(1, voile('#ffffff', force - 0.14)); } ctx.fillStyle = g; ctx.fillRect(r.x, r.y, r.l, r.h); ctx.restore();
  arrondi(ctx, r.x + 1.5, r.y + 1.5, r.l - 3, r.h - 3, ray); g = ctx.createLinearGradient(r.x, r.y, r.x, r.y + r.h); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(1, 'rgba(255,255,255,.35)'); ctx.strokeStyle = g; ctx.lineWidth = 3 * S.u; ctx.stroke();
}
const H = habiller({
  police: gros, texte, tons, policeFine: police('V Nunito', 500, { italique: true }), espace: 1.1, policeSurtitre: texte, policeCite: police('V Nunito', 500, { italique: true }), inter: -0.03, interligne: 1.04, centrer: true, max: { petit: 54, normal: 98, grand: 168, geant: 380 }, maxChiffre: 470, maxPanneau: 82, rayon: 56, cadre: 18, pastille: 0.72,
  // les mots ordinaires sont fins et penchés, les mots importants gras et lumineux
  mots(ctx, S, b, x, y, a, t, { c, retard = 0, couleur }) {
    ecrire(ctx, b, x, y, a, (k, m, mx, my, taille) => {
      const q = t - retard - m.i * Math.min(0.08, 0.6 / b.mots.length), p = prog(q, 0, 0.6); if (p <= 0) return; k.save(); k.globalAlpha *= p;
      if (m.accent) { const e = prog(q, 0, 0.55, courbes.rebond); poser(k, mx + m.l / 2, my - taille * 0.3, { ech: 0.7 + 0.3 * e }, (o) => { regler(o, gros, taille, -0.03); const g = o.createLinearGradient(-m.l / 2, 0, m.l / 2, 0); g.addColorStop(0, S.pal.a); g.addColorStop(1, S.pal.d); o.shadowColor = voile(S.pal.a, 0.55); o.shadowBlur = taille * 0.42; o.fillStyle = g; o.textAlign = 'center'; o.fillText(m.texte, 0, taille * 0.3); }); } else { regler(k, m.police, taille, b.inter); k.fillStyle = couleur || c.encre; k.textAlign = 'center'; k.fillText(m.texte, mx + m.l / 2, my + (1 - p) * taille * 0.35); }
      k.restore();
    });
  },
  surtitre(ctx, S, b, x, y, a, p, c) { const h = b.taille * 2, l = b.l + h * 1.1; poser(ctx, x + (0.5 - a) * l, y + b.h / 2 - b.taille * 0.1, { ech: 0.8 + 0.2 * p, alpha: p }, (k) => { verre(k, S, rect(-l / 2, -h / 2, l, h), h / 2); k.fillStyle = S.pal.a; k.beginPath(); k.arc(-l / 2 + h * 0.46, 0, h * 0.13, 0, TAU); k.fill(); k.fillStyle = c.encre; ecrire(k, b, h * 0.2, -b.h / 2, 0.5); }); },
  entree: (t, S, i, role) => { const p = prog(t, 0, 0.7, courbes.rebond); return { dy: (1 - p) * 110 * S.u + Math.sin(t * 1.4 + i * 1.3) * 4 * S.u, alpha: prog(t, 0, 0.3), ech: 0.9 + 0.1 * p }; },
  encreCarte: (S, role) => (['bouton', 'nous', 'apres'].includes(role) ? lisible(S.pal.a, ['#FFFFFF', S.pal.texte], 3.4) : S.pal.texte),
  carte(ctx, S, r, { role, appui }) { const ray = role === 'bouton' ? r.h / 2 : Math.min(r.h / 2, 48 * S.u), plein = ['bouton', 'nous', 'apres'].includes(role); verre(ctx, S, r, role === 'photo' ? 56 * S.u : ray, { teinte: plein ? degradeVif(ctx, S, r) : null }); },
  puce(ctx, S, r, { t, numero, texte: n }) { poser(ctx, r.cx, r.cy, { ech: prog(t, 0.2, 0.5, courbes.rebond) }, (k) => { const h = r.h / 2; k.shadowColor = voile(S.pal.a, 0.5); k.shadowBlur = 26 * S.u; k.shadowOffsetY = 8 * S.u; k.beginPath(); k.arc(0, 0, h, 0, TAU); k.fillStyle = degradeVif(k, S, rect(-h, -h, h * 2, h * 2)); k.fill(); k.shadowColor = 'transparent'; k.strokeStyle = k.fillStyle = lisible(S.pal.a, ['#FFFFFF', S.pal.texte], 3.4); if (numero) { regler(k, gros, h * 1.15); k.textAlign = 'center'; k.fillText(n, 0, h * 0.4); k.textAlign = 'left'; } else { k.lineWidth = h * 0.2; k.lineCap = k.lineJoin = 'round'; k.beginPath(); k.moveTo(-h * 0.4, 0); k.lineTo(-h * 0.1, h * 0.3); k.lineTo(h * 0.42, -h * 0.32); k.stroke(); } }); },
  /** Un tampon valide la bonne option. */
  apresPanneau(ctx, S, r, { role, t }) { if (role !== 'apres') return; const p = prog(t, 0.55, 0.26, courbes.entree3); if (p <= 0) return; const R = r.h * 0.2; poser(ctx, r.x + r.l - R * 1.15, r.y + R * 0.5, { ech: 2.4 - 1.4 * p, alpha: p, rot: 12 }, (k) => { k.shadowColor = 'rgba(0,0,0,.2)'; k.shadowBlur = 20 * S.u; k.shadowOffsetY = 8 * S.u; k.beginPath(); for (let i = 0; i < 24; i++) { const a = (i / 24) * TAU, q = i % 2 ? R : R * 1.13; k.lineTo(Math.cos(a) * q, Math.sin(a) * q); } k.closePath(); k.fillStyle = '#fff'; k.fill(); k.shadowColor = 'transparent'; k.strokeStyle = S.pal.a; k.lineWidth = R * 0.2; k.lineCap = k.lineJoin = 'round'; k.beginPath(); k.moveTo(-R * 0.4, 0); k.lineTo(-R * 0.08, R * 0.32); k.lineTo(R * 0.45, -R * 0.34); k.stroke(); }); },
  app: (S) => ({ fond: '#FFFFFF', texte: S.pal.texte, carte: melange('#FFFFFF', S.pal.a, 0.08), a: S.pal.a, b: S.pal.d, surA: lisible(S.pal.a, ['#FFFFFF', S.pal.texte], 3.4), fort: gros, normal: texte }),
  surFin(ctx, S, rb, t) { const a = S.T.suite[1] + 0.2, c = S.T.suite[2] + 0.55, p = prog(t, a, c - a - 0.1, courbes.doux), clic = Math.max(0, 1 - Math.abs(t - c) * 6); if (t < a || !rb.l) return; const x = mele(S.L * 1.05, rb.x + rb.l * 0.84, p), y = mele(S.H * 0.9, rb.y + rb.h * 0.62, p); const o = prog(t, c, 0.6); if (t > c && o < 1) { ctx.strokeStyle = voile(S.pal.a, 1 - o); ctx.lineWidth = 6 * S.u; ctx.beginPath(); ctx.arc(x, y, 90 * S.u * o, 0, TAU); ctx.stroke(); } curseur(ctx, x, y, 74 * S.u, clic, S.pal.texte); },
  nombre(ctx, S, s, x, y, taille, w) { const g = ctx.createLinearGradient(x, 0, x + w, 0); g.addColorStop(0, S.pal.a); g.addColorStop(1, S.pal.d); ctx.shadowColor = voile(S.pal.a, 0.45); ctx.shadowBlur = taille * 0.2; ctx.fillStyle = g; ctx.fillText(s, x, y); },
  sousChiffre(ctx, S, r, t, p, n, tout) { const m = 60 * S.u, q = rect(S.zone.x, tout.y - m, S.zone.l, tout.h + m * 2 + 70 * S.u), k = prog(t, 0, 0.6, courbes.rebond); poser(ctx, q.cx, q.cy, { ech: 0.9 + 0.1 * k, alpha: k }, (c) => { verre(c, S, rect(-q.l / 2, -q.h / 2, q.l, q.h), 64 * S.u); const l = q.l * 0.78, y = q.h / 2 - 62 * S.u; arrondi(c, -l / 2, y, l, 20 * S.u, 10 * S.u); c.fillStyle = voile(S.pal.a, 0.18); c.fill(); arrondi(c, -l / 2, y, Math.max(20 * S.u, l * p), 20 * S.u, 10 * S.u); c.fillStyle = degradeVif(c, S, rect(-l / 2, y, l, 10)); c.fill(); }); },
});
const degradeVif = (ctx, S, r) => { const g = ctx.createLinearGradient(r.x, r.y, r.x + r.l, r.y + r.h); g.addColorStop(0, S.pal.a); g.addColorStop(1, S.pal.d); return g; };
H.trousse.telephone = (S, r, d) => {
  const h = Math.min(r.h, r.l * 2.05), im = H.trousse.ecran(S, h, d, '#FFFFFF'), l = im.width;
  return (ctx, t) => { const p = prog(t, 0, 0.8, courbes.rebond), y = r.y + (1 - p) * S.H * 0.6 + Math.sin(t * 1.2) * 7 * S.u; verre(ctx, S, rect(r.cx - l * 0.66, y + h * 0.1, l * 1.32, h * 0.72), 70 * S.u); ctx.save(); ctx.shadowColor = voile(melange(S.pal.a, S.pal.texte, 0.6), 0.45); ctx.shadowBlur = 80 * S.u; ctx.shadowOffsetY = 40 * S.u; ctx.drawImage(im, r.cx - l / 2, y); ctx.restore(); if (d.bouton) { const a = S.duree * 0.32, c = S.duree * 0.6, q = prog(t, a, c - a, courbes.doux), clic = Math.max(0, 1 - Math.abs(t - c) * 6), o = prog(t, c, 0.6), cx = mele(S.L * 1.05, r.cx + l * 0.2, q), cy = mele(S.H * 0.95, y + h * 0.925, q); if (t > c && o < 1) { ctx.strokeStyle = voile(S.pal.a, 1 - o); ctx.lineWidth = 6 * S.u; ctx.beginPath(); ctx.arc(cx, cy, 100 * S.u * o, 0, TAU); ctx.stroke(); } if (t > a) curseur(ctx, cx, cy, 74 * S.u, clic, S.pal.texte); } };
};
export default {
  id: 'interface-verre',
  ambiances: {
    ciel: { fond: '#E9F2FF', texte: '#12213F', a: '#1F6BFF', b: '#9CC9FF', c: '#D9C8FF', d: '#7A3DF0', vif: '#1F6BFF' },
    peche: { fond: '#FFF1E8', texte: '#3A1A12', a: '#F0431E', b: '#FFC59B', c: '#FFD0DF', d: '#E0246F', vif: '#F0431E' },
    menthe: { fond: '#E9F8F0', texte: '#0C2B22', a: '#0B8F63', b: '#A5EBCB', c: '#D8F3A6', d: '#0A7FA0', vif: '#0B8F63' },
  },
  marque: (m) => ({ a: franc(m.accent, '#FFFFFF', 2.8), d: m.accent2 && !/^#f{6}$/i.test(m.accent2) ? franc(melange(m.accent, m.accent2, 0.7), '#FFFFFF', 2.8) : franc(decaler(m.accent, 30, 1, 0.95), '#FFFFFF', 2.8), b: melange(m.accent, '#ffffff', 0.62), c: melange(m.accent2 || m.accent, '#ffffff', 0.66), fond: melange(m.accent, '#ffffff', 0.92), texte: melange(m.accent, '#10121A', 0.86), vif: m.accent }),
  polices: { titre: gros, texte },
  fond(ctx, S, t) {
    ctx.drawImage(flou(S, (c) => lumiere(c, S, t)), 0, 0, S.L, S.H); const R = Math.min(S.L, S.H), k = S.i % 3, f = (n) => Math.sin(t * 0.9 + n * 2 + S.i) * 16 * S.u;
    const p = [[[0.9, 0.12, 0.11], [0.07, 0.86, 0.15], [0.82, 0.92, 0.06]], [[0.08, 0.1, 0.09], [0.93, 0.84, 0.17], [0.2, 0.95, 0.05]], [[0.94, 0.5, 0.08], [0.1, 0.92, 0.13], [0.5, 0.08, 0.05]]][k]; p.forEach(([x, y, r], n) => goutte(ctx, S, x * S.L, y * S.H + f(n), r * R));
  },
  trousse: H.trousse, scenes: H.scenes,
  transition: { duree: 0.65, dessiner(ctx, avant, apres, p, S) { // fondu dans la lumière : l'une s'approche, l'autre arrive de derrière
    const k = courbes.doux(p), { L, H: h } = S; ctx.save(); ctx.translate(L / 2, h / 2); ctx.scale(1 + k * 0.22, 1 + k * 0.22); ctx.translate(-L / 2, -h / 2); avant(ctx); ctx.restore();
    const b = S.film.tampon(0); b.save(); b.translate(L / 2, h / 2); b.scale(0.9 + 0.1 * k, 0.9 + 0.1 * k); b.translate(-L / 2, -h / 2); apres(b); b.restore(); ctx.globalAlpha = k; ctx.drawImage(b.canvas, 0, 0); ctx.globalAlpha = 1; const g = Math.sin(k * Math.PI) * 0.35; ctx.fillStyle = `rgba(255,255,255,${g})`; ctx.fillRect(0, 0, L, h);
  } },
};
