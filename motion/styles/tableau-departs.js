// Tableau des départs : des volets à lettres qui claquent. Le texte se compose caractère par caractère.
import { borne, courbes, graine, lisible, melange, plusClair, plusSombre, prog, TAU, voile } from './noyau.js';
import { composer, ecrire, regler, typo } from './texte.js';
import { arrondi, couvrir, garder, garderScene, grain, halo, lutin, poser, vignette } from './matieres.js';
import { police } from './polices.js';
import { contenuFin, partager, rect } from './modeles.js';
import { habiller } from './base.js';

const gros = police('V Barlow', 600), ROULEAU = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789', RAPPORT = 1.5, PAS = 0.045;
const tons = (S) => ({ fond: S.pal.fond, encre: S.pal.lettre, vif: S.pal.vif, doux: S.pal.lettre });
function volet(S, ch, l, h, couleur) {
  return garder(`v${S.pal.volet}${ch}${l.toFixed(1)}${couleur}`, () => lutin(l, h, (c) => {
    const m = l * 0.04, r = l * 0.09; let g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, plusClair(S.pal.volet, 0.07)); g.addColorStop(0.49, S.pal.volet); g.addColorStop(0.5, plusSombre(S.pal.volet, 0.2)); g.addColorStop(1, plusClair(S.pal.volet, 0.03)); arrondi(c, m, m, l - m * 2, h - m * 2, r); c.fillStyle = g; c.fill();
    if (ch && ch !== ' ') { let t = h * 0.79; regler(c, gros, t); const w = c.measureText(ch).width; if (w > l * 0.86) { t *= (l * 0.86) / w; regler(c, gros, t); } c.textAlign = 'center'; c.fillStyle = couleur; c.fillText(ch, l / 2, h / 2 + h * 0.79 * 0.35); }
    c.fillStyle = 'rgba(0,0,0,.62)'; c.fillRect(m, h / 2 - Math.max(1, h * 0.011), l - m * 2, Math.max(2, h * 0.022)); c.fillStyle = 'rgba(255,255,255,.1)'; c.fillRect(m, h / 2 + h * 0.012, l - m * 2, Math.max(1, h * 0.007)); c.fillStyle = 'rgba(0,0,0,.5)'; c.fillRect(m, h * 0.44, l * 0.045, h * 0.12); c.fillRect(l - m - l * 0.045, h * 0.44, l * 0.045, h * 0.12);
  }));
}
/** Un volet à l'instant t : il défile puis s'arrête sur sa lettre. */
function claquer(ctx, S, ch, x, y, l, h, t, n, cle, couleur) {
  const k = t / PAS, i = Math.floor(k), f = k - i; if (i >= n) { ctx.drawImage(volet(S, ch, l, h, couleur), x, y); return false; }
  const lettre = (j) => (j < 0 ? ' ' : j >= n ? ch : ROULEAU[Math.floor(graine(`${cle}|${j}`)() * 36)]), a = volet(S, lettre(i - 1), l, h, couleur), b = volet(S, lettre(i), l, h, couleur), m = h / 2; if (t < 0) { ctx.drawImage(volet(S, ' ', l, h, couleur), x, y); return false; }
  ctx.drawImage(b, 0, 0, l, m, x, y, l, m); ctx.drawImage(a, 0, m, l, m, x, y + m, l, m); if (f < 0.5) { const e = Math.cos(f * Math.PI); ctx.drawImage(a, 0, 0, l, m, x, y + m - m * e, l, m * e); ctx.fillStyle = `rgba(0,0,0,${f})`; ctx.fillRect(x, y + m - m * e, l, m * e); } else { const e = -Math.cos(f * Math.PI); ctx.drawImage(b, 0, m, l, m, x, y + m, l, m * e); ctx.fillStyle = `rgba(0,0,0,${1 - f})`; ctx.fillRect(x, y + m, l, m * e); } return true;
}
/** Répartit un texte sur des lignes de `cols` volets. */
function repartir(texte, cols, accents = []) {
  const n = (x) => x.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, ''), acc = new Set(accents.flatMap((a) => String(a).split(/\s+/)).map(n)), lignes = []; let l = [];
  for (const mot of typo(texte).toLocaleUpperCase('fr').split(/ +/).filter(Boolean)) { const seul = false, a = mot.split('\u00a0').map(n).some((x) => acc.has(x)), taille = l.length ? l.length + 1 + mot.length : mot.length; if (l.length && taille > cols && !seul) { lignes.push(l); l = []; } if (l.length) l.push([' ', false]); for (const c of mot) l.push([c === '\u00a0' ? ' ' : c, a]); }
  if (l.length) lignes.push(l); return lignes;
}
const plusLong = (texte) => Math.max(1, ...typo(texte).split(/ +/).map((m) => m.length));
/** Bloc de volets : cherche la plus grande lettre qui tient dans le rectangle. */
function bloc(S, texte, r, { accents, max = 190, min = 26, bas = false, milieu = false, comble = true, couleur } = {}) {
  let choix = null; for (let cols = Math.max(4, plusLong(texte)); cols <= 40; cols++) { const l = Math.min(r.l / cols, max * S.u), h = l * RAPPORT, li = repartir(texte, Math.floor(r.l / l), accents); if (li.length * h * 1.04 <= r.h && li.every((x) => x.length * l <= r.l + 1)) { choix = { l, h, li, cols: Math.floor(r.l / l + 0.01) }; break; } if (l < min * S.u) { choix = { l, h, li, cols }; break; } }
  if (!choix) { const l = r.l / 40; choix = { l, h: l * RAPPORT, li: repartir(texte, 40, accents), cols: 40 }; }
  const { l, h, li, cols } = choix, H = li.length * h * 1.04, y0 = milieu ? r.y + (r.h - H) / 2 : bas ? r.y + r.h - H : r.y, cle = `${S.cle}${texte}`;
  const f = (ctx, t, deja) => { li.forEach((ligne, j) => { const nb = comble ? cols : ligne.length; for (let i = 0; i < nb; i++) { const [ch, a] = ligne[i] || [' ', false], n = 5 + Math.floor(graine(`${cle}n${j},${i}`)() * 7) + Math.floor(i * 0.45) + j * 3; claquer(ctx, S, ch, r.x + i * l, y0 + j * h * 1.04, l, h, deja ? 99 : t, ch === ' ' ? 3 : n, `${cle}${j},${i}`, a ? S.pal.vif : couleur || S.pal.lettre); } }); };
  return Object.assign(f, { y: y0, h: H, l, hl: h, cols, li });
}
const charniere = (t) => { const p = prog(t, 0, 0.5, courbes.rebond); return { echY: p, ech: 1, alpha: borne(p * 3) }; };
const H = habiller({
  police: gros, texte: gros, tons, inter: 0, interligne: 1.05, max: { petit: 60, normal: 100, grand: 160, geant: 300 }, pastille: 0.6, maxPanneau: 100,
  mots(ctx, S, b, x, y, a, t, { c, retard = 0, couleur }) { const n = Math.floor((t - retard) / 0.028); let k = 0; if (n < 0) return; ecrire(ctx, b, x, y, a, (o, m, mx, my) => { let s = ''; for (const ch of m.texte) { s += k < n - 5 ? ch : k < n ? ROULEAU[Math.floor(graine(`${b.taille}${k}${n}`)() * 36)] : ' '; k++; } o.fillStyle = m.accent ? c.vif : couleur || c.encre; o.fillText(s, mx, my); k++; }); },
  entree: charniere, encreCarte: (S, role) => (['nous', 'bouton', 'apres'].includes(role) ? lisible(S.pal.vif, [S.pal.volet, S.pal.lettre, '#FFFFFF']) : S.pal.lettre),
  carte(ctx, S, r, { role }) { const plein = ['nous', 'bouton', 'apres'].includes(role), f = plein ? S.pal.vif : S.pal.volet; ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.5)'; ctx.shadowBlur = 26 * S.u; ctx.shadowOffsetY = 12 * S.u; arrondi(ctx, r.x, r.y, r.l, r.h, 14 * S.u); const g = ctx.createLinearGradient(0, r.y, 0, r.y + r.h); g.addColorStop(0, plusClair(f, 0.08)); g.addColorStop(0.5, f); g.addColorStop(0.505, plusSombre(f, 0.1)); g.addColorStop(1, f); ctx.fillStyle = g; ctx.fill(); ctx.restore(); if (role !== 'photo') { ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.fillRect(r.x, r.cy - 1.5 * S.u, r.l, 3 * S.u); } },
  puce() {}, app: (S) => ({ fond: S.pal.volet, texte: S.pal.lettre, carte: plusClair(S.pal.volet, 0.1), a: S.pal.vif, b: melange(S.pal.vif, S.pal.volet, 0.5), surA: lisible(S.pal.vif, [S.pal.volet, '#FFFFFF']), fort: gros, normal: gros }),
});
/** Voyant qui clignote quand la ligne change. */
const voyant = (ctx, S, x, y, r, t, allume) => { const e = allume ? 1 : Math.floor(t * 6) % 2 ? 1 : 0.15; ctx.save(); if (e > 0.5) { ctx.shadowColor = S.pal.vif; ctx.shadowBlur = r * 2.6; } ctx.fillStyle = melange(S.pal.volet, S.pal.vif, e); ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); ctx.restore(); };
H.trousse.titre = (S, texte, r, o = {}) => { if (o.petit) { const b = bloc(S, texte, r, { max: 58, min: 22, comble: false }); return (c, t) => b(c, t); } const b = bloc(S, texte, r, { accents: o.accents, max: o.grand ? 260 : 118, bas: o.bas, milieu: o.milieu || o.grand }); return (c, t) => b(c, t); };
H.trousse.photo = (S, r, im) => { const n = Math.round(r.l / (118 * S.u)), e = r.l / n, m = Math.round(r.h / (e * 1.1)), h = r.h / m, k = garderScene(S, 'ph', () => lutin(r.l, r.h, (c, L, Ht) => { if (im) couvrir(c, im, 0, 0, L, Ht, 1.02); else { c.fillStyle = S.pal.vif; c.fillRect(0, 0, L, Ht); } })), v = volet(S, ' ', e, h, S.pal.lettre); return (ctx, t0) => { const t = S.i ? t0 : t0 + 9; for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const p = borne((t - 0.1 - (i + j) * 0.045 - graine(`ph${i},${j}`)() * 0.15) / 0.24), x = r.x + i * e, y = r.y + j * h, w = Math.abs(Math.cos(p * Math.PI)), M = e * 0.02; ctx.save(); ctx.translate(x, y + h / 2); ctx.scale(1, Math.max(0.02, w)); if (p < 0.5) ctx.drawImage(v, 0, -h / 2); else { ctx.drawImage(k, i * e, j * h, e, h, M, -h / 2 + M, e - M * 2, h - M * 2); } ctx.restore(); if (p >= 1) { ctx.fillStyle = 'rgba(0,0,0,.42)'; ctx.fillRect(x + M, y + h / 2 - 1.2, e - M * 2, 2.6); } } }; };

export default {
  id: 'tableau-departs',
  ambiances: {
    gare: { fond: '#0E0F12', volet: '#212328', lettre: '#F4EFE2', vif: '#FFC21A', texte: '#F4EFE2' },
    aerogare: { fond: '#0B2233', volet: '#14384F', lettre: '#FFFFFF', vif: '#FF8552', texte: '#FFFFFF' },
    creme: { fond: '#D8CFBC', volet: '#F6F0E2', lettre: '#23201A', vif: '#C8371B', texte: '#23201A' },
  },
  marque: (m) => ({ vif: lum(m.accent) < 0.25 ? plusClair(m.accent, 0.35) : m.accent }),
  polices: { titre: gros, texte: gros },
  fond(ctx, S, t) {
    const { L, H: h } = S; ctx.drawImage(garder(`tab${S.pal.fond}${S.pal.volet}${L}x${h}`, () => lutin(L, h, (c) => {
      c.fillStyle = S.pal.fond; c.fillRect(0, 0, L, h); const n = S.large ? 24 : 14, e = L / n, H1 = e * RAPPORT * 1.04, v = volet(S, ' ', e, e * RAPPORT, S.pal.lettre); c.globalAlpha = 0.85; for (let j = 0; j * H1 < h; j++) for (let i = 0; i < n; i++) c.drawImage(v, i * e, j * H1); c.globalAlpha = 1;
      const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, voile(S.pal.fond, 0.3)); g.addColorStop(0.5, voile(S.pal.fond, 0.6)); g.addColorStop(1, voile(S.pal.fond, 0.08)); c.fillStyle = g; c.fillRect(0, 0, L, h); vignette(c, L, h, S.pal.fond === '#D8CFBC' ? 0.12 : 0.36);
    })), 0, 0);
    // quelques volets vides battent dans le bas du tableau, comme une ligne qui va changer
    const n = S.large ? 24 : 14, e = L / n, H1 = e * RAPPORT * 1.04, bas = Math.floor((S.large ? 0.84 : 0.78) * h / H1); ctx.save(); ctx.globalAlpha = 0.9;
    for (let j = bas; j * H1 < h; j++) for (let i = 0; i < n; i++) { const q = ((t + S.i * 0.37) * 0.8 - i * 0.05 - (j - bas) * 0.22) % 1.7, f = q / 0.16; if (f <= 0 || f >= 1) continue; const v = volet(S, ' ', e, e * RAPPORT, S.pal.lettre), y = j * H1, m = e * RAPPORT / 2, k = Math.cos(f * Math.PI); if (k > 0) ctx.drawImage(v, 0, 0, e, m, i * e, y + m - m * k, e, m * k); else ctx.drawImage(v, 0, m, e, m, i * e, y + m, e, -m * k); ctx.fillStyle = voile(plusClair(S.pal.volet, 0.5), 0.12); ctx.fillRect(i * e, y, e, e * RAPPORT); }
    ctx.restore();
  },
  dessus(ctx, S, t) { const g = ctx.createLinearGradient(0, 0, S.L, S.H); g.addColorStop(0, 'rgba(255,255,255,.075)'); g.addColorStop(0.32, 'rgba(255,255,255,.012)'); g.addColorStop(0.33, 'rgba(255,255,255,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, S.L, S.H); grain(ctx, S.L, S.H, t, 0.1, 12); },
  trousse: H.trousse,
  scenes: {
    accroche(S) { const z = S.zone, s = S.d.surtitre && bloc(S, S.d.surtitre, rect(z.x + 50 * S.u, z.y, z.l - 50 * S.u, 100 * S.u), { max: 46, min: 20, comble: false, couleur: S.pal.vif }), hs = s ? s.h + 46 * S.u : 0, b = bloc(S, S.d.texte, rect(z.x, z.y + hs, z.l, z.h - hs), { accents: S.d.accents, max: S.modele === 'mot' ? 330 : 250, min: 40, milieu: true }), dy = s ? b.y - z.y - s.h - 40 * S.u : 0; return (c, t) => { const deja = S.i === 0; if (s) { c.save(); c.translate(0, dy); voyant(c, S, z.x + 18 * S.u, z.y + s.h / 2, 13 * S.u, t, t > 1); s(c, t, deja); c.restore(); } b(c, t - 0.05, deja); }; },
    liste(S) {
      const { titre, corps } = partager(S, 0.24), els = S.d.elements || [], n = els.length, num = S.modele === 'etapes' || true, T = titre && bloc(S, S.d.titre, titre, { accents: S.d.accents, max: 118, bas: !S.large, milieu: S.large }), hr = Math.min(corps.h / n, S.H * (S.large ? 0.2 : 0.135)), hc = hr * 0.84, ln = Math.min(hc / RAPPORT, corps.l * 0.13), y0 = corps.y + (S.large ? (corps.h - hr * n) / 2 : 0);
      const l = els.map((e, i) => { const b = bloc(S, String(e), rect(corps.x + ln * 1.22, y0 + i * hr, corps.l - ln * 1.22, hc), { max: 74, min: 26, milieu: true }); return b; });
      return (c, t) => { T?.(c, t); l.forEach((b, i) => { const q = t - S.T.rang[i], y = y0 + i * hr + (hc - ln * RAPPORT) / 2; claquer(c, S, String(i + 1), corps.x, y, ln, ln * RAPPORT, q, 6 + i, `${S.cle}num${i}`, S.pal.vif); b(c, q); }); };
    },
    chiffre(S) {
      const z = S.zone, v = H.compteur(S), txt = v.fin.replace(/\u00a0/g, ' '), nb = Math.max(2, txt.length), l = Math.min(z.l / nb, 320 * S.u), h = l * RAPPORT, x0 = z.x, u = S.d.suffixe && bloc(S, S.d.suffixe, rect(z.x, 0, z.l, 190 * S.u), { max: 118, min: 40, comble: false, couleur: S.pal.vif }), g = S.d.legende && bloc(S, S.d.legende, rect(z.x, 0, z.l, z.h * 0.26), { max: 66, min: 28 }), tot = h + (u ? u.h + 26 * S.u : 0) + (g ? g.h + 46 * S.u : 0), y = z.y + (z.h - tot) * 0.42;
      return (c, t) => { [...txt].forEach((ch, i) => claquer(c, S, ch, x0 + i * l, y, l, h, t - 0.1, Math.round((S.T.compte[1] - 0.1) / PAS) - (txt.length - 1 - i) * 0 - (txt.length - i - 1) * 4, `${S.cle}c${i}`, S.pal.vif)); if (u) { c.save(); c.translate(0, y + h + 26 * S.u); u(c, t - 0.7); c.restore(); } if (g) { c.save(); c.translate(0, y + h + (u ? u.h + 26 * S.u : 0) + 46 * S.u); g(c, t - S.T.legende); c.restore(); } };
    },
    citation(S) { const z = S.zone, b = bloc(S, `« ${S.d.texte} »`, rect(z.x, z.y + z.h * 0.04, z.l, z.h * 0.7), { accents: S.d.accents, max: 110, milieu: true }), a = S.d.auteur && bloc(S, S.d.auteur, rect(z.x + 50 * S.u, z.y + z.h * 0.8, z.l - 50 * S.u, z.h * 0.1), { max: 48, min: 22, comble: false, couleur: S.pal.vif }); return (c, t) => { b(c, t); if (a) { voyant(c, S, z.x + 18 * S.u, z.y + z.h * 0.8 + a.h / 2, 13 * S.u, t, t > 1.6); a(c, t - 0.9); } }; },
    fin(S) {
      const z = S.zone, f = contenuFin(S), N = f.nom && bloc(S, f.nom, rect(z.x + 50 * S.u, z.y, z.l - 50 * S.u, 90 * S.u), { max: 48, min: 22, comble: false }), b = bloc(S, f.texte, rect(z.x, z.y + z.h * 0.13, z.l, z.h * 0.45), { accents: S.d.accents, max: 170, milieu: true }), A = f.action && bloc(S, f.action, rect(z.x, z.y + z.h * 0.65, z.l, z.h * 0.16), { max: 92, min: 26, couleur: S.pal.vif }), C = f.contact && bloc(S, f.contact, rect(z.x, z.y + z.h * 0.85, z.l, z.h * 0.12), { max: 78, min: 24 });
      return (c, t) => { if (f.logo) { const h = 88 * S.u; c.drawImage(f.logo, z.x, z.y, f.logo.naturalWidth * h / f.logo.naturalHeight, h); } else if (N) { voyant(c, S, z.x + 18 * S.u, z.y + N.h / 2, 13 * S.u, t, t > 1); N(c, t); } b(c, t - 0.1); A?.(c, t - S.T.suite[1]); C?.(c, t - S.T.suite[2]); };
    },
  },
  transition: { duree: 0.5, dessiner(ctx, avant, apres, p, S) { // tout l'écran bascule comme un volet
    const A = S.film.tampon(0), B = S.film.tampon(1), { L, H: h } = S, m = h / 2, k = courbes.doux(p); avant(A); apres(B); ctx.drawImage(B.canvas, 0, 0, L, m, 0, 0, L, m); ctx.drawImage(A.canvas, 0, m, L, m, 0, m, L, m);
    if (k < 0.5) { const e = Math.cos(k * Math.PI); ctx.drawImage(A.canvas, 0, 0, L, m, 0, m - m * e, L, m * e); ctx.fillStyle = `rgba(0,0,0,${k * 1.2})`; ctx.fillRect(0, m - m * e, L, m * e); } else { const e = -Math.cos(k * Math.PI); ctx.drawImage(B.canvas, 0, m, L, m, 0, m, L, m * e); ctx.fillStyle = `rgba(0,0,0,${(1 - k) * 1.2})`; ctx.fillRect(0, m, L, m * e); } ctx.fillStyle = 'rgba(0,0,0,.6)'; ctx.fillRect(0, m - 3, L, 6);
  } },
};
const lum = (c) => { const [r, v, b] = [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) / 255); return 0.3 * r + 0.59 * v + 0.11 * b; };
