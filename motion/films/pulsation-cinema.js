// Pulsation cinéma : plans très courts, gros détails, lumière basse, coupes sur les sons, une seule couleur qui frappe.
import { TAU, borne, courbes, graine, lisible, mele, melange, plusClair, plusSombre, prog, signe, voile } from '../styles/noyau.js';
import { couvrir, garder, grain, poser, toile, vignette } from '../styles/matieres.js';
import { composer, largeurDe, regler } from '../styles/texte.js';
import { police } from '../styles/polices.js';
import { peindre, sousTitres } from './commun.js';
import { ressort } from './socle.js';

const gros = police('V Archivo', 900, { etendue: 'extra-condensed' }), moyen = police('V Archivo', 700, { etendue: 'condensed' }), mono = police('V Plex', 500), sous = police('V Archivo', 800, { etendue: 'semi-condensed' });
const TEMPS = 0.5; // 120 battements par minute
const RYTHMES = [[1, 0.5, 0.5], [0.5, 0.5, 0.25, 0.25, 0.5], [0.25, 0.25, 0.25, 0.25, 1], [1, 1], [0.5, 0.25, 0.25, 0.5, 0.5], [0.25, 0.25, 0.5, 0.25, 0.25, 0.5]];
const ZOOMS = [1.04, 1.7, 1.2, 2.15, 1.45, 1.9], CLICS = ['clic', 'machine', 'obturateur', 'tic', 'metal', 'ciseaux', 'clic', 'machine'];

function preparer(film) {
  const { d, scenes } = film, voix = film.mots.length > 0, clips = Object.keys(film.fiches).filter((k) => k !== 'logo' && k !== 'rush'), h = graine(`pc${d.titre || scenes.length}`), usages = {}; let n = 0, t = 0; if (!clips.length && film.fiches.rush) clips.push('rush');
  film.plans = []; film.textes = [];
  const plan = (S, a, duree, o = {}) => {
    const id = o.media || (S.media && n % 2 === 0 ? S.media : clips[n % clips.length]) || clips[0]; if (!id) return; const F = film.fiches[id], u = (usages[id] = (usages[id] ?? -1) + 1), total = F.n / F.ips, dispo = Math.max(0, total - duree * 1.5);
    const depart = ((u * 0.382 + 0.07) % 1) * dispo, z = F.photo ? ZOOMS[(u * 2) % 6] * 0.9 : ZOOMS[(n + u * 2) % ZOOMS.length], ix = F.interet?.[0] ?? 0.5, iy = F.interet?.[1] ?? 0.45;
    film.plans.push({ i: n, t: a, d: duree, id, depart, z: Math.max(1.03, z), x: borne(ix + signe('pcx', n) * 0.05), y: borne(iy + signe('pcy', n) * 0.05), va: n % 3 === 0 ? 0.05 : n % 3 === 1 ? -0.05 : 0.03, sens: n % 2 ? 1 : -1, fouet: duree >= 0.5 && h() < 0.3, dalle: null, ...o }); n++;
    film.son(a, o.son || CLICS[(n * 3 + (duree < 0.2 ? 1 : 0)) % CLICS.length], duree >= 0.9 ? 0.6 : 0.42, signe('pcp', n) * 0.5);
  };
  const serie = (S, a, b, rythme, o = {}) => { let x = a, k = 0; while (x < b - 0.06) { let q = rythme[k++ % rythme.length] * TEMPS; if (b - x - q < 0.13) q = b - x; plan(S, x, q, k === 1 ? o : {}); x += q; } };
  scenes.forEach((S, i) => {
    const fin = S.modele === 'fin', phrase = String(S.texte || S.titre || S.mot || S.nom || S.valeur || ''), mots = decoupe(phrase), nb = mots.length;
    if (!voix) { const plansAvant = i === 0 ? 3 : fin ? 1 : i % 2 ? 2 : 3, texte = fin ? 7 : S.modele === 'chiffre' ? 4 : Math.max(3, Math.ceil(grouper(mots, 11).length * 1.25 + 1)); S.debut = t; S.brut = plansAvant * TEMPS; S.fin = t + (plansAvant + (phrase || fin || S.contact ? texte : 2)) * TEMPS; if (fin && d.duree) S.fin = Math.max(S.fin, d.duree); t = S.fin; }
    else S.brut = Math.min((S.fin - S.debut) * 0.4, i ? 0.5 : 0.75);
    const a = S.debut + S.brut, genre = fin ? 'fin' : S.modele === 'chiffre' ? 'cadran' : !phrase ? null : S.traitement || ['dalle', 'trouee', 'pile'][i % 3];
    serie(S, S.debut, genre === 'fin' ? a : genre ? a : S.fin, RYTHMES[(i * 2 + 1) % RYTHMES.length], { entree: i === 0 ? 'negatif' : i % 3 === 2 ? 'lavis' : null, son: i === 0 ? 'impact' : 'coup' });
    if (i === 0) film.son(0, 'impact', 0.9); else film.son(S.debut - 0.5, 'aspire', 0.3);
    if (!genre) return;
    if (genre !== 'trouee' && genre !== 'fin') serie(S, a, S.fin, genre === 'cadran' ? [2, 2] : RYTHMES[(i * 2 + 3) % RYTHMES.length], {}); else if (genre === 'trouee') serie(S, a, S.fin, [0.5, 0.5, 0.25, 0.25]); else plan(S, a, S.fin - a, { z: 1.25, son: 'impact' });
    const l = grouper(mots, genre === 'pile' ? 9 : 11), pas = voix ? Math.max(0.12, (S.fin - a) * 0.7 / l.length) : Math.max(TEMPS / 2, Math.min(TEMPS * 1.5, (S.fin - a - TEMPS * (genre === 'pile' ? 1.5 : 0.5)) / l.length));
    const e = { S, genre, t: a, fin: S.fin, lignes: l.map((x, k) => ({ texte: x.toUpperCase(), t: a + Math.round(k * pas / 0.125) * 0.125, vif: new RegExp(`\\*[^*]*${x.split(' ')[0].replace(/[^\p{L}\d]/gu, '')}`, 'iu').test(phrase) })) }; film.textes.push(e);
    if (genre !== 'fin') e.lignes.forEach((x, k) => film.son(x.t, k ? 'tampon' : 'impact', k ? 0.5 : 0.75)); else { film.son(a, 'impact', 0.9); film.son(a + 0.5, 'machine', 0.4); film.son(a + 1, 'machine', 0.4); }
  });
  film.duree = Math.max(...scenes.map((s) => s.fin));
  // la couleur vive balaie un plan sur trois ou quatre
  film.plans.forEach((P, i) => { if ((i % 4 === 1 || i % 7 === 5) && P.d >= 0.24 && !film.textes.some((e) => ['trouee', 'fin'].includes(e.genre) && P.t >= e.t - 0.01 && P.t < e.fin)) { P.dalle = { g: i % 3, s: signe('dl', i) > 0 ? 1 : -1 }; film.son(P.t + 0.02, 'glisse', 0.26); } });
}
const decoupe = (t) => String(t).replace(/\*/g, '').split(/\s+/).filter(Boolean);
/** Regroupe les mots en éclats courts, les petits mots restant avec le suivant. */
function grouper(mots, max) { const g = []; let c = ''; mots.forEach((m, i) => { const e = c ? `${c} ${m}` : m; if (c && e.length > max + (c.length <= 3 ? 3 : 0)) { g.push(c); c = m; } else c = e; const petit = m.length <= 3 && i < mots.length - 1; if (!petit && c.length >= 5) { g.push(c); c = ''; } }); if (c) { if (/^[?!:;.]+$/.test(c) && g.length) g[g.length - 1] += ` ${c}`; else g.push(c); } return g; }

/** Un plan : recadré sur son détail, avec une avancée rapide qui se calme. */
function plan(ctx, film, P, t) {
  const { L, H } = film, k = borne((t - P.t) / P.d), F = film.fiches[P.id], v = P.d > 0.4 ? mele(1.5, 0.75, k) : 1.1, im = film.image(P.id, P.depart + (t - P.t) * v); ctx.fillStyle = '#000'; ctx.fillRect(0, 0, L, H); if (!im) return;
  const z = P.z * (1 + P.va * (P.d > 0.4 ? courbes.sortie3(k) * 1.6 : k)), s = Math.exp(-(t - P.t) * 16) * (P.d >= 0.5 ? 1 : 0.5) * film.u, jx = signe('sx', P.i, Math.floor(t * 30)) * 16 * s, jy = signe('sy', P.i, Math.floor(t * 30)) * 16 * s;
  const bouge = P.fouet ? Math.max(0, 1 - (t - P.t) / 0.1) : 0, dess = (dx) => couvrir(ctx, im, -24 + jx + dx, -24 + jy, L + 48, H + 48, z, P.x, P.y);
  if (bouge > 0) { const n = 7; for (let i = 0; i < n; i++) { ctx.globalAlpha = 1 / (i + 1); dess(P.sens * bouge * L * (0.05 + 0.06 * i)); } ctx.globalAlpha = 1; } else dess(0);
}
/** Lumière basse : noirs profonds, teinte de l'ambiance dans les ombres, bords éteints. */
function lumiere(ctx, film, t) {
  const { L, H, p } = film; ctx.save(); ctx.globalCompositeOperation = 'soft-light'; ctx.globalAlpha = 0.5; const g = ctx.createLinearGradient(0, 0, L, H); g.addColorStop(0, p.ombre1); g.addColorStop(1, p.ombre2); ctx.fillStyle = g; ctx.fillRect(0, 0, L, H); ctx.restore();
  vignette(ctx, L, H, 0.62); grain(ctx, L, H, t, 0.13, 24);
}
/** La dalle de couleur vive qui scanne l'image. */
function dalle(ctx, film, P, t) {
  const { L, H, p } = film, k = borne((t - P.t) / Math.min(P.d, 0.42)), D = P.dalle; if (k >= 1 && P.d > 0.5) return; const e = Math.floor(k * 9) / 9, r = (x, y, l, h, a = 1) => { ctx.save(); ctx.globalAlpha = a; ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = p.vif; ctx.fillRect(x, y, l, h); ctx.globalCompositeOperation = 'screen'; ctx.fillStyle = plusSombre(p.vif, 0.4); ctx.fillRect(x, y, l, h); ctx.globalCompositeOperation = 'color'; ctx.globalAlpha = a * 0.85; ctx.fillStyle = p.vif; ctx.fillRect(x, y, l, h); ctx.restore(); };
  if (D.g === 0) { const h = H * 0.13, y = D.s > 0 ? mele(H * 0.16, H * 0.72, e) : mele(H * 0.72, H * 0.16, e), x = L * (0.18 + 0.2 * Math.abs(signe('dx', P.i))), l = L * mele(0.62, 0.3, e); r(x + D.s * L * 0.07, y - D.s * h * 0.55, l, h, 0.35); r(x, y, l, h); } else if (D.g === 1) { const x = D.s > 0 ? mele(-0.2, 0.62, e) * L : mele(0.72, -0.1, e) * L, l = L * mele(0.16, 0.42, e); r(x - D.s * l * 0.5, 0, l, H, 0.3); r(x, 0, l, H); } else r(0, e < 0.5 ? 0 : H * 0.5, L, H * 0.5);
}

function tenir(film, texte, larg, haut, pol = gros) { const w = largeurDe(texte, pol, 100, -0.02) / 100; return Math.min(larg / w, haut); }
const TEXTES = {
  /** Texte blanc sur une dalle pleine, un éclat par battement. */
  dalle(ctx, film, e, t) {
    const { L, H, p } = film, i = Math.max(0, e.lignes.findLastIndex((x) => t >= x.t)), x = e.lignes[i], k = t - x.t, s = tenir(film, x.texte, L * 0.84, H * (film.large ? 0.42 : 0.24)), h = s * 0.86, a = prog(k, 0, 0.12, courbes.sortie), cote = i % 2, y = H * (film.large ? 0.5 : 0.46), w = largeurDe(x.texte, gros, s, -0.02) + s * 0.34;
    ctx.save(); ctx.fillStyle = i % 2 ? '#F3F1EC' : p.vif; const l = w * a; ctx.fillRect(cote ? L / 2 + w / 2 - l : L / 2 - w / 2, y - h * 0.62, l, h * 1.24); ctx.beginPath(); ctx.rect(cote ? L / 2 + w / 2 - l : L / 2 - w / 2, y - h * 0.62, l, h * 1.24); ctx.clip(); regler(ctx, gros, s, -0.02); ctx.textAlign = 'center'; ctx.fillStyle = i % 2 ? '#0A0A0B' : lisible(p.vif, ['#FFFFFF', '#0A0A0B'], 2.6); ctx.fillText(x.texte, L / 2 + (1 - a) * (cote ? 1 : -1) * 60 * film.u, y + s * 0.35); ctx.restore();
  },
  /** Noir complet : le film n'existe plus que dans les lettres. */
  trouee(ctx, film, e, t) {
    const { L, H, p } = film, i = Math.max(0, e.lignes.findLastIndex((x) => t >= x.t)), x = e.lignes[i], k = t - x.t, s = tenir(film, x.texte, L * 0.92, H * (film.large ? 0.74 : 0.36)) * (1 + 0.05 * courbes.sortie3(borne(k / 0.9)));
    const m = film.tampon('lettres', (c) => { regler(c, gros, s, -0.02); c.textAlign = 'center'; c.fillStyle = '#fff'; c.fillText(x.texte, L / 2, H / 2 + s * 0.35); c.globalCompositeOperation = 'source-in'; c.filter = 'none'; c.drawImage(film.base, 0, 0); c.globalCompositeOperation = 'source-atop'; c.globalAlpha = 0.45 + 0.55 * Math.exp(-k * 9); c.fillStyle = k < 0.07 ? '#FFFFFF' : x.vif ? p.vif : '#D9D4CA'; c.globalCompositeOperation = 'source-atop'; c.globalAlpha = k < 0.07 ? 1 : x.vif ? 0.5 : 0.2; c.fillRect(0, 0, L, H); });
    ctx.fillStyle = '#050506'; ctx.fillRect(0, 0, L, H); ctx.drawImage(m, 0, 0);
  },
  /** Lignes empilées à gauche, chacune sort d'une fente. */
  pile(ctx, film, e, t) {
    const { L, H, p, u } = film, n = e.lignes.length, larg = L * (film.large ? 0.62 : 0.86), haut = Math.min(H * (film.large ? 0.7 : 0.5) / n, H * 0.2), s = Math.min(haut / 0.84, ...e.lignes.map((x) => tenir(film, x.texte, larg, 1e4))), pas = s * 0.84, x0 = L * (film.large ? 0.07 : 0.075), y0 = H * (film.large ? 0.5 : 0.48) - (pas * n) / 2;
    const g = ctx.createLinearGradient(0, 0, film.large ? L * 0.8 : 0, film.large ? 0 : H); g.addColorStop(0, 'rgba(0,0,0,.62)'); g.addColorStop(film.large ? 1 : 0.5, `rgba(0,0,0,${film.large ? 0 : 0.5})`); if (!film.large) g.addColorStop(1, 'rgba(0,0,0,.2)'); ctx.fillStyle = g; ctx.fillRect(0, 0, L, H);
    e.lignes.forEach((x, i) => { const k = prog(t, x.t, 0.2, courbes.sortie); if (k <= 0) return; ctx.save(); ctx.beginPath(); ctx.rect(0, y0 + i * pas - s * 0.02, L, pas * 1.02); ctx.clip(); regler(ctx, gros, s, -0.02); ctx.fillStyle = x.vif ? p.vif : '#F6F3EC'; ctx.fillText(x.texte, x0, y0 + i * pas + s * 0.77 + (1 - k) * pas); ctx.restore(); });
    const b = prog(t, e.t, 0.3); ctx.fillStyle = p.vif; ctx.fillRect(x0, y0 - 34 * u, 120 * u * b, 10 * u);
  },
  /** Le chiffre monte pendant que la bague d'un objectif tourne. */
  cadran(ctx, film, e, t) {
    const { L, H, p, u } = film, S = e.S, k = prog(t, e.t, Math.max(0.8, (e.fin - e.t) * 0.62), courbes.sortie3), brut = String(S.valeur ?? S.titre ?? ''), v = Number(brut.replace(/[^\d.,]/g, '').replace(',', '.')), compte = Number.isFinite(v) && /\d/.test(brut), val = compte ? `${S.avant || ''}${Math.round(v * k).toLocaleString('fr-FR').replace(/\s/g, '\u202f')}${v % 1 && k >= 1 ? `,${String(v).split('.')[1]}` : ''}${S.unite ? ` ${S.unite}` : ''}` : brut;
    ctx.fillStyle = 'rgba(0,0,0,.5)'; ctx.fillRect(0, 0, L, H); const cx = L / 2, R = L * (film.large ? 0.42 : 0.72), cy = film.large ? H * 1.08 : H * 0.98, rot = -k * 1.5;
    ctx.save(); ctx.fillStyle = 'rgba(8,8,10,.82)'; ctx.beginPath(); ctx.arc(cx, cy, R, 0, TAU); ctx.fill(); ctx.strokeStyle = 'rgba(255,255,255,.16)'; ctx.lineWidth = 2 * u; ctx.stroke(); for (let i = -40; i <= 40; i++) { const a = -Math.PI / 2 + i * 0.05 + rot + 0.75; if (a < -Math.PI || a > 0) continue; const g = i % 5 === 0, r1 = R - 18 * u, r2 = R - (g ? 74 : 46) * u; ctx.strokeStyle = g ? '#F6F3EC' : 'rgba(246,243,236,.5)'; ctx.lineWidth = (g ? 5 : 3) * u; ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1); ctx.lineTo(cx + Math.cos(a) * r2, cy + Math.sin(a) * r2); ctx.stroke(); } ctx.fillStyle = p.vif; ctx.beginPath(); ctx.moveTo(cx, cy - R + 92 * u); ctx.lineTo(cx - 17 * u, cy - R + 126 * u); ctx.lineTo(cx + 17 * u, cy - R + 126 * u); ctx.fill(); ctx.restore();
    const fin = compte ? `${S.avant || ''}${brut.replace(/[^\d\s.,]/g, '').trim()}${S.unite ? ` ${S.unite}` : ''}` : brut, s = tenir(film, fin, L * 0.88, H * (film.large ? 0.5 : 0.27)); regler(ctx, gros, s, -0.02); ctx.textAlign = 'center'; ctx.fillStyle = '#F6F3EC'; const y = H * (film.large ? 0.36 : 0.4); ctx.fillText(val, L / 2, y + s * 0.35);
    const leg = String(S.texte || S.legende || '').replace(/\*/g, ''); if (leg) { const g = composer(leg.toUpperCase(), { police: moyen, largeur: L * 0.8, max: 74 * u, min: 26 * u, lignesMax: 2, inter: 0.02 }), a = prog(t, e.t + 0.25, 0.3); regler(ctx, moyen, g.taille, 0.02); ctx.globalAlpha = a; g.lignes.forEach((l, i) => ctx.fillText(l.texte ?? l, L / 2, y + s * 0.42 + (i + 1) * g.taille * 1.08)); ctx.globalAlpha = 1; } ctx.textAlign = 'left';
  },
  fin(ctx, film, e, t) {
    const { L, H, p, u, d } = film, S = e.S, k = t - e.t, nom = String(S.titre || d.marque?.nom || S.texte || '').toUpperCase(), logo = film.fiches.logo; ctx.fillStyle = `rgba(4,4,5,${mele(0.55, 0.86, prog(k, 0, 0.5))})`; ctx.fillRect(0, 0, L, H);
    const lignes = [S.titre || d.marque?.nom ? String(S.texte || '').replace(/\*/g, '') : '', S.action, S.contact || S.lien].filter(Boolean), s = nom ? tenir(film, nom, L * 0.86, H * (film.large ? 0.34 : 0.2)) : 0; let y = H * (film.large ? 0.44 : 0.44) - (lignes.length * 40 * u);
    if (logo) { const im = film.medias.lire('logo', 0, 'f'), lh = Math.min(H * 0.16, L * 0.4 * logo.h / logo.l), ll = lh * logo.l / logo.h; if (im) { ctx.globalAlpha = prog(k, 0, 0.15); ctx.drawImage(im, L / 2 - ll / 2, y - s * 0.55 - lh - 30 * u, ll, lh); ctx.globalAlpha = 1; } }
    const w = largeurDe(nom, gros, s, -0.02), q = prog(k, 0.04, 0.42, courbes.doux), xb = L / 2 - w / 2 - 30 * u + (w + 60 * u) * q; ctx.save(); ctx.beginPath(); ctx.rect(0, y - s * 0.6, xb, s * 1.3); ctx.clip(); regler(ctx, gros, s, -0.02); ctx.textAlign = 'center'; ctx.fillStyle = '#F6F3EC'; ctx.fillText(nom, L / 2, y + s * 0.35); ctx.restore(); if (q < 1) { ctx.fillStyle = p.vif; ctx.fillRect(xb - 46 * u, y - s * 0.6, 46 * u, s * 1.2); } y += s * 0.5 + 60 * u; ctx.textAlign = 'center';
    lignes.forEach((x, i) => { const a = prog(k, 0.5 + i * 0.5, 0.2, courbes.sortie), der = i === lignes.length - 1 && (S.contact || S.lien || S.action), T = der ? 84 * u : 60 * u, pol = der ? moyen : moyen, tt = Math.min(T, tenir(film, x, L * 0.8, 1e4, pol)); if (a <= 0) return; regler(ctx, pol, tt, 0); if (der) { const wl = largeurDe(x, pol, tt, 0) + 80 * u; ctx.fillStyle = p.vif; ctx.fillRect(L / 2 - (wl / 2) * a, y - 6 * u, wl * a, tt * 1.5); ctx.save(); ctx.beginPath(); ctx.rect(L / 2 - (wl / 2) * a, y - 10 * u, wl * a, tt * 1.6); ctx.clip(); ctx.fillStyle = lisible(p.vif, ['#FFFFFF', '#0A0A0B'], 2.6); ctx.fillText(x, L / 2, y - 6 * u + tt * 1.08); ctx.restore(); y += tt * 1.9; } else { ctx.globalAlpha = a; ctx.fillStyle = '#F6F3EC'; ctx.fillText(x, L / 2, y + tt * 0.8 + (1 - a) * 20 * u); ctx.globalAlpha = 1; y += tt * 1.6; } }); ctx.textAlign = 'left';
  },
};

function scene(ctx, film, t) {
  const { L, H, p } = film, P = film.plans.findLast((x) => t >= x.t - 1e-4) || film.plans[0], e = film.textes.find((x) => t >= x.t - 1e-4 && t < x.fin - 1e-4), k = P ? t - P.t : 0;
  if (P) plan(ctx, film, P, t); else { ctx.fillStyle = '#050506'; ctx.fillRect(0, 0, L, H); }
  if (e?.genre === 'trouee') { film.base = film.tampon('base', (c) => { c.filter = 'none'; c.drawImage(ctx.canvas, 0, 0); c.globalCompositeOperation = 'soft-light'; c.fillStyle = 'rgba(255,255,255,.5)'; c.fillRect(0, 0, L, H); }); TEXTES.trouee(ctx, film, e, t); grain(ctx, L, H, t, 0.1, 24); return; }
  lumiere(ctx, film, t);
  if (P?.dalle) dalle(ctx, film, P, t);
  if (P?.entree === 'negatif' && k < 0.17) { ctx.save(); ctx.globalCompositeOperation = 'saturation'; ctx.fillStyle = '#808080'; ctx.fillRect(0, 0, L, H); ctx.globalCompositeOperation = 'difference'; ctx.fillStyle = '#FFFFFF'; ctx.fillRect(0, 0, L, H); ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = `rgba(214,208,200,${0.35 + k * 2})`; ctx.fillRect(0, 0, L, H); ctx.restore(); }
  if (P?.entree === 'lavis' && k < 0.1) { ctx.fillStyle = `rgba(240,232,220,${0.75 * (1 - k / 0.1)})`; ctx.fillRect(0, 0, L, H); }
  if (e) TEXTES[e.genre](ctx, film, e, t);
}

export default {
  id: 'pulsation-cinema', preparer,
  dessiner: (ctx, film, t) => peindre(film, ctx, () => { ctx.save(); scene(ctx, film, t); if (!film.textes.some((e) => t >= e.t && t < e.fin)) sousTitres(ctx, film, t, { police: sous, fond: film.p.vif, inter: 0, taille: film.large ? 50 : 58 }); ctx.restore(); }),
};
