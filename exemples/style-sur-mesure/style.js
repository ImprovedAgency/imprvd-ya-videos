// Le bordereau : le style écrit pour un coursier à moto. Chaque scène est un feuillet du carnet autocopiant qu'il fait signer
// (blanc, jaune, rose). On tamponne les mots, on entoure au stylo, on coche, puis on arrache le feuillet.
import { courbes, lisible, melange, plusSombre, prog, signe, TAU, voile, mele, borne } from 'imprvd/styles/noyau.js';
import { composer, ecrire, regler, BASE } from 'imprvd/styles/texte.js';
import { garderScene, lutin, poser, poserTuile, tuileGrain, tuilePapier } from 'imprvd/styles/matieres.js';
import { police } from 'imprvd/styles/polices.js';
import { habiller } from 'imprvd/styles/base.js';

const tampon = police('V Archivo', 900, { etendue: 'extra-condensed' }), machine = police('V Plex', 500);
const feuillet = (S) => [S.pal.fond, S.pal.jaune, S.pal.rose][S.i % 3];
const tons = (S) => ({ fond: feuillet(S), encre: S.pal.texte, vif: S.pal.stylo, doux: S.pal.texte, trame: melange(feuillet(S), S.pal.imprime, 0.42) });

/** Un trait de stylo qui se trace : points reliés, légèrement tremblés, montrés jusqu'à p. */
function stylo(ctx, S, pts, p, couleur, large = 9) {
  if (p <= 0) return;
  const n = Math.max(2, Math.ceil(pts.length * borne(p)));
  ctx.save(); ctx.strokeStyle = couleur; ctx.lineWidth = large * S.u; ctx.lineCap = ctx.lineJoin = 'round'; ctx.beginPath();
  pts.slice(0, n).forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke(); ctx.restore();
}
const entourer = (x, y, l, h, g) => Array.from({ length: 54 }, (_, i) => { const a = -2.5 + (i / 53) * TAU * 1.12, k = 1 + signe(g, 'r') * 0.05 + 0.05 * Math.sin(a * 2 + i / 53); return [x + Math.cos(a) * l * k * (1 + i / 900), y + Math.sin(a) * h * k + i * 0.12]; });

/** Le tampon : la ligne entière frappe le papier, l'encre manque par endroits ; les mots importants sont entourés au stylo. */
function tamponner(ctx, S, bloc, x, y, align, t, { c, retard = 0, couleur, petit }) {
  if (petit) { ecrire(ctx, bloc, x, y, align, (k, m, mx, my) => { const p = prog(t, retard + m.i * 0.035, 0.12); if (p <= 0) return; k.save(); k.globalAlpha *= p; k.fillStyle = couleur || c.encre; k.fillText(m.texte, mx, my); k.restore(); }); return; }
  const marge = bloc.taille * 0.4, im = garderScene(S, `t${bloc.lignes[0].texte}${x | 0}`, () => bloc.lignes.map((ligne, j) => lutin(ligne.l + marge * 2, bloc.taille * 1.3, (k, l, h) => {
    regler(k, bloc.police, bloc.taille, bloc.inter); k.fillStyle = couleur || c.encre; k.textBaseline = 'alphabetic'; ligne.mots.forEach((m) => k.fillText(m.texte, marge + m.x, bloc.taille * (BASE + 0.12)));
    k.globalCompositeOperation = 'destination-out'; poserTuile(k, tuileGrain(2, 255), l, h, { mode: 'destination-out', alpha: 0.13, dx: j * 91, dy: j * 57 });
  })));
  bloc.lignes.forEach((ligne, j) => {
    const q = t - retard - j * 0.22; if (q < 0) return;
    const p = prog(q, 0, 0.16, courbes.sortie3), gx = x - ligne.l * align;
    poser(ctx, gx + ligne.l / 2, y + ligne.y + bloc.taille * 0.53, { ech: 1.35 - 0.35 * p, alpha: p, rot: signe(S.cle, j) * 0.9 }, (k) => { k.globalCompositeOperation = 'multiply'; k.drawImage(im[j], -im[j].width / 2, -im[j].height / 2); });
  });
  bloc.lignes.forEach((ligne, j) => {
    const m = ligne.mots.filter((v) => v.accent); if (!m.length) return;
    const gx = x - ligne.l * align, a = m[0].x, b = m[m.length - 1].x + m[m.length - 1].l, fini = retard + bloc.lignes.length * 0.22 + 0.25 + j * 0.3;
    stylo(ctx, S, entourer(gx + (a + b) / 2, y + ligne.y + bloc.taille * 0.5, (b - a) / 2 + bloc.taille * 0.16, bloc.taille * 0.56, S.cle + j), prog(t, fini, 0.5, courbes.doux), c.vif, 10);
  });
}

const cadre = (ctx, S, r, couleur, e = 4) => { ctx.strokeStyle = couleur; ctx.lineWidth = e * S.u; ctx.strokeRect(r.x, r.y, r.l, r.h); };
const habit = habiller({
  police: tampon, texte: machine, policePetit: machine, tons, inter: -0.01, interligne: 0.94, majuscules: true, max: { petit: 50, normal: 150, grand: 250, geant: 520 }, maxChiffre: 620, maxPanneau: 104, tailleRangee: 0.3, pastille: 0.62, mots: tamponner,
  entree: (t) => { const p = prog(t, 0, 0.22); return { alpha: p, dy: (1 - p) * 14 }; },
  encreCarte: (S, role) => (role === 'bouton' ? S.pal.vif : S.pal.texte),
  carte(ctx, S, r, { role, t }) {
    const c = tons(S);
    if (role === 'bouton') { ctx.save(); ctx.globalCompositeOperation = 'multiply'; cadre(ctx, S, r, S.pal.vif, 9); cadre(ctx, S, { x: r.x + 14 * S.u, y: r.y + 14 * S.u, l: r.l - 28 * S.u, h: r.h - 28 * S.u }, S.pal.vif, 3); ctx.restore(); return; }
    ctx.fillStyle = voile('#FFFFFF', 0.34); ctx.fillRect(r.x, r.y, r.l, r.h); cadre(ctx, S, r, c.trame);
    if (role === 'nous' || role === 'apres') { ctx.fillStyle = c.trame; ctx.fillRect(r.x, r.y, 16 * S.u, r.h); }
  },
  /** Une case à cocher : le stylo la coche quand la ligne arrive. */
  puce(ctx, S, r, { t }) {
    const c = tons(S), a = r.h * 0.62, x = r.cx - a / 2, y = r.cy - a / 2; cadre(ctx, S, { x, y, l: a, h: a }, c.encre, 4);
    stylo(ctx, S, [[x + a * 0.12, y + a * 0.5], [x + a * 0.26, y + a * 0.66], [x + a * 0.42, y + a * 0.86], [x + a * 0.62, y + a * 0.42], [x + a * 0.86, y - a * 0.02], [x + a * 1.12, y - a * 0.34]], prog(t, 0.3, 0.28, courbes.sortie3), c.vif, 11);
  },
  app: (S) => ({ fond: S.pal.fond, texte: S.pal.texte, carte: melange(S.pal.fond, S.pal.imprime, 0.14), a: S.pal.stylo, b: S.pal.vif, surA: '#FFFFFF', fort: tampon, normal: machine }),
});

/** Le formulaire imprimé : filets, cases vides, trous de reliure. Aucun mot : rien n'est inventé. */
function formulaire(ctx, S) {
  const c = tons(S), { L, H, u } = S; ctx.fillStyle = c.fond; ctx.fillRect(0, 0, L, H);
  poserTuile(ctx, tuilePapier(), L, H, { mode: 'soft-light', alpha: 0.55 }); ctx.strokeStyle = voile(S.pal.imprime, 0.34); ctx.lineWidth = 2 * u;
  const m = 44 * u, bas = H - (S.haut ? 250 : 70) * u;
  ctx.strokeRect(m, m, L - m * 2, bas - m); ctx.beginPath(); for (let y = m + 92 * u; y < bas - 40 * u; y += 92 * u) { ctx.moveTo(m, y); ctx.lineTo(L - m, y); } ctx.stroke();
  if (S.haut) { ctx.strokeRect(m, bas + 26 * u, (L - m * 2) * 0.62, 150 * u); ctx.strokeRect(m + (L - m * 2) * 0.66, bas + 26 * u, (L - m * 2) * 0.34, 150 * u); }
  for (const x of [L * 0.36, L * 0.64]) { ctx.fillStyle = plusSombre(c.fond, 0.72); ctx.beginPath(); ctx.arc(x, 20 * u, 17 * u, 0, TAU); ctx.fill(); }
}

export default {
  id: 'papier-dechire',
  nom: 'Le bordereau',
  ambiances: { carnet: { fond: '#FAF8F0', jaune: '#F8E27A', rose: '#F6BCC4', texte: '#20242E', stylo: '#1D3FB4', vif: '#C5261B', imprime: '#3E6A66' } },
  marque: (m) => ({ stylo: lisible('#FAF8F0', [m.accent, '#1D3FB4'], 3), vif: lisible('#FAF8F0', [m.accent2 || m.accent, '#C5261B'], 3) }),
  fond(ctx, S) { ctx.drawImage(garderScene(S, 'papier', () => lutin(S.L, S.H, (c) => formulaire(c, S))), 0, 0); },
  trousse: habit.trousse,
  scenes: habit.scenes,
  dessins: {
    /** Le plan griffonné au stylo : les rues, le trajet qui se trace, la moto en tête, le nombre qui monte avec elle. */
    trajet(S) {
      const { zone: z, u } = S, c = tons(S), h = z.h * (S.large ? 1 : 0.5), l = S.large ? z.l * 0.5 : z.l, x0 = S.large ? z.x + z.l * 0.5 : z.x, y0 = z.y + (S.large ? 0 : z.h * 0.5);
      const P = (a, b) => [x0 + a * l, y0 + b * h];
      const rues = [[[0.02, 0.2], [0.98, 0.06]], [[0.0, 0.52], [1, 0.4]], [[0.04, 0.9], [0.98, 0.76]], [[0.2, 0.0], [0.1, 1]], [[0.5, 0.02], [0.44, 0.98]], [[0.86, 0], [0.8, 1]]];
      const angles = [[0.12, 0.84], [0.15, 0.5], [0.465, 0.46], [0.485, 0.14], [0.86, 0.085]], route = angles.slice(1).flatMap((b, i) => Array.from({ length: 22 }, (_, k) => P(mele(angles[i][0], b[0], k / 21) + signe('r', i, k) * 0.003, mele(angles[i][1], b[1], k / 21) + signe('s', i, k) * 0.004)));
      const nombre = Number(S.d.valeur) || 0, large = S.large ? z.l * 0.44 : z.l, bloc = composer(`${nombre} ${S.d.suffixe || ''}`, { police: tampon, largeur: large, max: 430 * u, lignesMax: 1, inter: -0.01 });
      const leg = S.d.legende && composer(S.d.legende, { police: machine, largeur: large, max: 54 * u, min: 26 * u, lignesMax: 2 });
      return (ctx, t) => {
        rues.forEach(([a, b], i) => stylo(ctx, S, Array.from({ length: 16 }, (_, k) => P(mele(a[0], b[0], k / 15), mele(a[1], b[1], k / 15) + signe('q', i, k) * 0.006)), prog(t, i * 0.05, 0.35), voile(S.pal.texte, 0.34), 6));
        const p = prog(t, 0.45, Math.max(1, S.duree * 0.5), courbes.doux), [mx, my] = route[Math.min(route.length - 1, Math.floor(p * (route.length - 1)))];
        stylo(ctx, S, route, p, S.pal.vif, 17);
        for (const [i, a] of [angles[0], angles[4]].entries()) { const [x, y] = P(...a), q = prog(t, i ? 0.45 + S.duree * 0.5 : 0.35, 0.25), r = 34 * u; stylo(ctx, S, [[x - r, y - r], [x + r, y + r]], q, c.vif, 13); stylo(ctx, S, [[x + r, y - r], [x - r, y + r]], q, c.vif, 13); }
        if (p > 0 && p < 1) { ctx.fillStyle = S.pal.vif; ctx.beginPath(); ctx.arc(mx, my, 27 * u, 0, TAU); ctx.fill(); ctx.fillStyle = c.fond; ctx.beginPath(); ctx.arc(mx, my, 10 * u, 0, TAU); ctx.fill(); }
        const vu = Math.round(nombre * p), y = z.y + (S.large ? z.h * 0.2 : z.h * 0.06);
        regler(ctx, tampon, bloc.taille, -0.01); ctx.fillStyle = c.encre; ctx.textBaseline = 'alphabetic'; ctx.globalAlpha = prog(t, 0.2, 0.2); ctx.fillText(`${vu} ${S.d.suffixe || ''}`.trim(), z.x, y + bloc.taille * BASE); ctx.globalAlpha = 1;
        if (leg) tamponner(ctx, S, leg, z.x, y + bloc.h + 14 * u, 0, t, { c, retard: 0.7, petit: true });
      };
    },
  },
  /** On arrache le feuillet : il part vers le haut en pivotant, la souche dentelée reste une seconde. */
  transition: { duree: 0.55, dessiner(ctx, avant, apres, p, S) {
    const { L, H, u } = S, k = courbes.entree2(p); apres(ctx);
    ctx.save(); ctx.translate(L * 0.1, 0); ctx.rotate(-k * 0.2); ctx.translate(-L * 0.1 - k * L * 0.1, -k * H * 1.25);
    ctx.shadowColor = 'rgba(0,0,0,.4)'; ctx.shadowBlur = 60 * u; ctx.shadowOffsetY = 26 * u; ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, L, H); ctx.shadowColor = 'transparent'; ctx.beginPath(); ctx.rect(0, 0, L, H); ctx.clip(); avant(ctx); ctx.restore();
  } },
};
