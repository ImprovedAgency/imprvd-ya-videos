// Compte à rebours : aplats francs, lettres étroites et énormes, cadran qui se vide, coupes nettes.
import { borne, contraste, courbes, lisible, melange, mele, prog, TAU, voile, decaler } from './noyau.js';
import { composer, ecrire, regler, BASE } from './texte.js';
import { arrondi, coller, poser, polygone } from './matieres.js';
import { police } from './polices.js';
import { justifier, partager, rect } from './modeles.js';
import { habiller } from './base.js';

const gros = police('V Archivo', 900, { etendue: 'extra-condensed' }), texte = police('V Archivo', 800, { etendue: 'condensed' });
function tons(S) {
  const p = S.pal, f = S.modele === 'fin' ? p.b : [p.a, p.noir, p.c, p.b, p.blanc][S.i % 5], encre = lisible(f, [p.noir, p.blanc], 5);
  const reste = [p.b, p.a, p.c, p.blanc, p.noir].filter((x) => x !== f && x !== encre);
  return { fond: f, encre, vif: reste.find((x) => contraste(x, f) > 3) || encre, bloc: reste.find((x) => contraste(x, f) > 1.5) || encre, ombre: melange(f, encre, 0.075) };
}
/** Bloc de lignes justifiées : chaque ligne tape à son tour. */
function mur(S, contenu, r, accents, deja) {
  const c = tons(S), b = justifier(contenu, { police: gros, largeur: r.l, hauteur: r.h, max: S.H * 0.42, inter: -0.02, espace: 1.25, interligne: 0.84, accents }), y0 = r.y + (r.h - b.h) / 2;
  return (ctx, t) => b.lignes.forEach((l, i) => {
    const q = (deja ? 9 : t) - i * 0.15; if (q < 0) return; const e = 1 + 0.3 * (1 - prog(q, 0, 0.2)), acc = l.mots.some((m) => m.accent), tout = l.mots.every((m) => m.accent);
    poser(ctx, r.x + r.l / 2, y0 + l.y + l.h / 2, { ech: e }, (k) => {
      regler(k, gros, l.taille, -0.02); const bas = l.taille * 0.355, larg = l.l;
      if (acc) l.mots.forEach((m) => { if (!m.accent) return; const p = prog(q, 0.1, 0.25); k.fillStyle = c.bloc; k.fillRect(-r.l / 2 + m.x - l.taille * 0.04, -l.h * 0.5, (m.l + l.taille * 0.07) * p, l.h * 0.985); });
      l.mots.forEach((m) => { k.fillStyle = m.accent ? lisible(c.bloc, [S.pal.noir, S.pal.blanc], 4) : c.encre; k.fillText(m.texte, -r.l / 2 + m.x + (larg < r.l * 0.98 ? 0 : 0), bas); });
    });
  });
}
const H = habiller({
  police: gros, texte, tons, espace: 1.3, inter: -0.015, majuscules: true, interligne: 0.9, max: { petit: 66, normal: 170, grand: 300, geant: 600 }, maxPanneau: 130, maxChiffre: 900, tailleRangee: 0.42,
  mots(ctx, S, b, x, y, a, t, { c, retard = 0, couleur, petit }) {
    ecrire(ctx, b, x, y, a, (k, m, mx, my, taille) => { const q = t - retard - m.i * 0.07; if (q < 0) return; poser(k, mx + m.l / 2, my - taille * 0.33, { ech: 1 + 0.25 * (1 - prog(q, 0, 0.18)) }, (o) => { if (m.accent && !petit) { o.fillStyle = c.bloc; o.fillRect(-m.l / 2 - taille * 0.05, -taille * 0.42, m.l + taille * 0.1, taille * 0.86); } o.fillStyle = m.accent && !petit ? lisible(c.bloc, [S.pal.noir, S.pal.blanc], 4) : couleur || c.encre; o.fillText(m.texte, -m.l / 2, taille * 0.33); }); });
  },
  entree: (t, S, i, role) => (role === 'bulle' ? { ech: 1 + 0.18 * (1 - prog(t, 0, 0.18)), alpha: t > 0 ? 1 : 0 } : { dx: (1 - prog(t, 0, 0.28)) * S.L * (i % 2 ? -1 : 1) }),
  encreCarte: (S, role, i) => { const c = tons(S); return lisible(fondCarte(S, role, i, c), [S.pal.noir, S.pal.blanc], 4); },
  carte(ctx, S, r, { role, i }) { const c = tons(S); ctx.fillStyle = fondCarte(S, role, i, c); ctx.fillRect(r.x, r.y, r.l, r.h); if (role === 'client' || role === 'nous') polygone(ctx, role === 'nous' ? [[r.x + r.l, r.y + r.h - 1], [r.x + r.l, r.y + r.h + 34 * S.u], [r.x + r.l - 50 * S.u, r.y + r.h - 1]] : [[r.x, r.y + r.h - 1], [r.x, r.y + r.h + 34 * S.u], [r.x + 50 * S.u, r.y + r.h - 1]]), ctx.fill(); },
  puce(ctx, S, r, { i, texte: n }) { const c = tons(S); regler(ctx, gros, r.h * 1.02, -0.02); ctx.textAlign = 'center'; ctx.fillStyle = lisible(fondCarte(S, 'rangee', i, c), [S.pal.noir, S.pal.blanc], 4); ctx.fillText(n, r.cx, r.cy + r.h * 0.365); ctx.textAlign = 'left'; },
  apresPanneau(ctx, S, r, { role, t, bloc, yBloc }) { if (role !== 'avant') return; const p = prog(t, S.duree * 0.3, 0.22, courbes.doux); ctx.fillStyle = S.pal.b === fondCarte(S, 'avant', 0, tons(S)) ? S.pal.noir : S.pal.b; bloc.lignes.forEach((l) => ctx.fillRect(r.x + r.l * 0.065, yBloc + l.y + bloc.taille * 0.42, (l.l + r.l * 0.03) * p, bloc.taille * 0.13)); },
  app: (S) => ({ fond: S.pal.blanc, texte: S.pal.noir, carte: melange(S.pal.blanc, S.pal.noir, 0.07), a: S.pal.b, b: S.pal.a, surA: lisible(S.pal.b, [S.pal.blanc, S.pal.noir]), fort: gros, normal: texte }),
  cadre: 0, surPhoto: null,
});
function fondCarte(S, role, i, c) { const p = S.pal; if (role === 'avant') return c.fond === p.blanc ? p.noir : p.blanc; if (role === 'apres' || role === 'bouton' || role === 'nous') return c.bloc; if (role === 'client') return c.encre; if (role === 'photo') return c.encre; const l = [c.encre, c.bloc]; return l[i % 2]; }

export default {
  id: 'compte-a-rebours',
  ambiances: {
    alerte: { a: '#FFD60A', b: '#FF3B1F', c: '#3D5BFF', noir: '#0D0D0F', blanc: '#FFFFFF', fond: '#FFD60A', texte: '#0D0D0F', vif: '#FF3B1F' },
    acide: { a: '#C9F24B', b: '#7A2BF5', c: '#FF7BC2', noir: '#120B1F', blanc: '#FFFFFF', fond: '#C9F24B', texte: '#120B1F', vif: '#7A2BF5' },
    marine: { a: '#FF8A3D', b: '#0B6E99', c: '#FFD9A8', noir: '#06202E', blanc: '#FFFBF3', fond: '#FF8A3D', texte: '#06202E', vif: '#0B6E99' },
  },
  marque: (m) => ({ a: m.accent2 && !/^#f{6}$/i.test(m.accent2) ? m.accent2 : decaler(m.accent, 45, 1, 1.2), b: m.accent, c: decaler(m.accent, 180, 0.7, 1.1), noir: melange(m.accent, '#0a0a0a', 0.92), blanc: '#FFFFFF', fond: m.accent2 || m.accent, texte: '#0D0D0F', vif: m.accent }),
  polices: { titre: gros, texte },
  preparer(f) { if (f.haut) f.zone = { ...f.zone, y: f.zone.y + 20 * f.u, h: f.zone.h - 20 * f.u }; else f.zone = { ...f.zone, y: f.zone.y + 96 * f.u, h: f.zone.h - 96 * f.u }; },
  camera(ctx, S, t) { const e = 1 + 0.07 * (1 - prog(t, 0, 0.3)) + t * 0.006; ctx.translate(S.L / 2, S.H / 2); ctx.scale(e, e); ctx.translate(-S.L / 2, -S.H / 2); },
  fond(ctx, S, t) {
    const c = tons(S), { L, H } = S; ctx.fillStyle = c.fond; ctx.fillRect(-L * 0.1, -H * 0.1, L * 1.2, H * 1.2);
    // les scènes qui restent à voir, en très grand
    const reste = String(S.n - S.i); regler(ctx, gros, Math.min(H * 1.15, L * 2), -0.04); ctx.textAlign = 'center'; ctx.fillStyle = c.ombre; ctx.fillText(reste, L * (S.large ? 0.8 : 0.6), H * 0.5 + Math.min(H * 1.15, L * 2) * 0.37); ctx.textAlign = 'left';
    if (S.modele === 'chiffre' || S.modele === 'fin') { ctx.save(); ctx.translate(L * 0.5, S.zone.y + S.zone.h * 0.4); ctx.rotate(t * 0.05); ctx.fillStyle = c.ombre; for (let i = 0; i < 18; i++) { ctx.rotate(TAU / 18); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(L * 2, -L * 0.17); ctx.lineTo(L * 2, L * 0.17); ctx.fill(); } ctx.restore(); }
  },
  /** Cadran : le temps qui reste dans la vidéo. */
  surcouche(ctx, f, t, S) {
    if (S.d.transparent) return; const c = tons(S), r = 54 * f.u, x = f.haut ? f.zone.x + r + 4 : f.zone.x + r, y = f.haut ? f.zone.y - r - 18 * f.u : f.zone.y - r - 34 * f.u, k = borne(1 - t / f.duree), s = Math.max(0, Math.ceil(f.duree - t - 1e-6));
    ctx.lineWidth = 15 * f.u; ctx.strokeStyle = voile(c.encre, 0.2); ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.stroke(); ctx.strokeStyle = c.encre; ctx.beginPath(); ctx.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + TAU * k); ctx.stroke();
    const q = (f.duree - t) % 1, bat = 1 + 0.14 * Math.max(0, q - 0.75) * 4; poser(ctx, x, y, { ech: bat }, (o) => { regler(o, gros, r * 1.02, -0.02); o.textAlign = 'center'; o.fillStyle = c.encre; o.fillText(String(s), 0, r * 0.37); });
  },
  trousse: H.trousse,
  scenes: {
    ...H.scenes,
    accroche(S) { const z = S.zone; const s = S.d.surtitre && composer(S.d.surtitre, { police: texte, largeur: z.l, max: 54 * S.u, min: 22 * S.u, lignesMax: 1 }), hs = s ? s.h * 1.7 : 0, M = mur(S, S.d.texte, rect(z.x, z.y + hs, z.l, z.h - hs), S.d.accents, S.i === 0), c = tons(S); return (ctx, t) => { if (s) { ctx.fillStyle = c.encre; ecrire(ctx, s, z.x, z.y + s.h * 0.2); } M(ctx, t); }; },
    liste(S) {
      const { titre, corps } = partager(S, 0.24), c = tons(S), els = S.d.elements || [], n = els.length, bord = S.large ? 0 : S.zone.x, X = corps.x - bord, L = S.large ? corps.l : S.L - 132 * S.u * (S.haut ? 1 : 0), T = titre && H.trousse.titre(S, S.d.titre, titre, { accents: S.d.accents, bas: !S.large, milieu: S.large });
      const blocs = els.map((e) => composer(String(e), { police: gros, largeur: L - bord - corps.h * 0.3, hauteur: corps.h * 0.3, max: 130 * S.u, min: 30 * S.u, interligne: 0.94, inter: -0.01, majuscules: true, lignesMax: 2 }));
      return (ctx, t) => {
        T?.(ctx, t); const poids = els.map((_, i) => { const e = S.T.rang[i], s = S.T.rang[i + 1] ?? S.duree * 0.72; return Math.max(1e-4, prog(t, e, 0.2)) * (1 + 1.5 * prog(t, e, 0.2) * (1 - prog(t, s, 0.3, courbes.doux))); }), tot = Math.max(n, poids.reduce((a, b) => a + b, 0)), H0 = Math.min(corps.h, S.H * 0.13 * n * 1.35); let y = corps.y + (S.large ? (corps.h - H0) / 2 : 0);
        els.forEach((_, i) => { if (t < S.T.rang[i]) return; const h = H0 * poids[i] / tot, fond = i % 2 ? c.bloc : c.encre, enc = lisible(fond, [S.pal.noir, S.pal.blanc], 4), b = blocs[i], k = Math.min(1, h * 0.7 / b.h, h * 0.62 / b.taille); ctx.save(); ctx.beginPath(); ctx.rect(X, y, L, h + 1); ctx.clip(); ctx.fillStyle = fond; ctx.fillRect(X, y, L, h + 1); regler(ctx, gros, h * 1.02, -0.02); ctx.fillStyle = enc; ctx.fillText(String(i + 1), X + bord, y + h * 0.5 + h * 0.365); const xn = X + bord + Math.max(h * 0.55, corps.h * 0.12), kl = Math.min(k, (X + L - xn - 34 * S.u) / b.l); poser(ctx, xn, y + h / 2, { ech: kl }, (o) => { o.fillStyle = enc; ecrire(o, b, 0, -b.h / 2); }); ctx.restore(); y += h; });
      };
    },
    chiffre(S) {
      const z = S.zone, c = tons(S), v = H.compteur(S), b = justifier(v.fin, { police: gros, largeur: z.l, hauteur: z.h * 0.56, max: S.H * 0.6, inter: -0.03, interligne: 0.8, lignesMax: 1 }), l0 = b.lignes[0], suf = S.d.suffixe && composer(S.d.suffixe, { police: gros, largeur: z.l * 0.7, max: 190 * S.u, min: 40 * S.u, lignesMax: 1, majuscules: true }), l = S.d.legende && composer(S.d.legende, { police: gros, largeur: z.l, hauteur: z.h * 0.2, max: 104 * S.u, min: 28 * S.u, interligne: 0.95, majuscules: true });
      const y = z.y + (z.h - l0.h - (suf ? suf.h * (S.large ? 0.9 : 1.3) : 0) - (l ? l.h + 40 * S.u : 0)) * 0.4;
      return (ctx, t) => { const p = v.p(t), bat = 1 + 0.08 * Math.max(0, 1 - Math.abs(t - S.T.compte[1]) * 6); const cx = S.large ? z.x + l0.l / 2 : z.x + z.l / 2, bd = Math.min(z.x + z.l, cx + l0.l / 2 + (S.large ? suf ? suf.l * 0.9 : 0 : z.l)); poser(ctx, cx, y + l0.h / 2, { ech: bat }, (k) => { regler(k, gros, l0.taille, -0.03); k.fillStyle = c.encre; const s = v.a(t); k.textAlign = 'center'; k.fillText(s, 0, l0.taille * 0.355); }); if (suf && p > 0.75) { const e = 1 + 0.4 * (1 - prog(t, S.T.compte[1] * 0.75, 0.2)), h = suf.h * 1.12, w = suf.l + h * 0.4; poser(ctx, bd - w / 2, y + l0.h + h * (S.large ? 0.1 : 0.42), { ech: e, rot: -3 }, (k) => { k.fillStyle = c.bloc; k.fillRect(-w / 2, -h / 2, w, h); regler(k, gros, suf.taille); k.fillStyle = lisible(c.bloc, [S.pal.noir, S.pal.blanc], 4); k.textAlign = 'center'; k.fillText(suf.lignes[0].texte, 0, suf.taille * 0.35); }); } if (l && t > S.T.legende) { ctx.fillStyle = c.encre; const q = prog(t, S.T.legende, 0.25); ecrire(ctx, l, z.x - (1 - q) * S.L, y + l0.h + (suf ? suf.h * (S.large ? 0.9 : 1.3) : 0) + 40 * S.u); } };
    },
  },
  transition: null, // coupe nette
};
