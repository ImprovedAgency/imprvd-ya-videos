// Construction d'un film à partir de sa description : palette, calage des scènes sur la voix, sous-titres, personne, transitions.
import { borne, contraste, courbes, lisible, luminance, mele, melange, plusClair, plusSombre, prog, voile } from '../styles/noyau.js';
import { arrondi, couvrir, garder, poser, toile } from '../styles/matieres.js';
import { cle, largeurDe, regler } from '../styles/texte.js';
import { cadrer, groupes, plaquer, prononce, ressort } from './socle.js';

export const FORMATS = { '9:16': [1080, 1920], '4:5': [1080, 1350], '1:1': [1080, 1080], '16:9': [1920, 1080] };

/** Couleurs du film : celles de l'ambiance, puis celles de la marque quand elle en donne. */
export function palette(ambiance, couleurs) {
  const p = { ...ambiance }, l = (couleurs || []).filter(Boolean);
  if (l.length) { // la première couleur de la marque domine, les autres servent d'accents
    const vives = l.filter((c) => luminance(c) < 0.9 && luminance(c) > 0.012), sombre = l.find((c) => luminance(c) <= 0.03);
    vives.slice(0, 4).forEach((c, i) => { p[['c', 'b', 'e', 'f'][i]] = c; });
    if (vives.length === 1) { p.b = p.b2 || p.b; }
    p.encre = sombre || plusSombre(vives[0] || p.encre, 0.82);
    p.fonds = [...vives.slice(0, 3), ...p.fonds].slice(0, 4);
  }
  return p;
}
export const surCouleur = (p, fond) => (contraste(fond, '#FFFFFF') >= 2.25 ? '#FFFFFF' : p.encre);

const PHRASE = (s) => s.sur || s.texte || s.titre || s.mot || s.nom || (s.bandes || []).map((b) => b.texte || b).join(' ');

/** Début et fin de chaque scène : donnés, sinon trouvés dans la voix, sinon répartis. */
export function caler(d, duree) {
  const mots = d.mots || [], sc = d.scenes.map((s, i) => ({ ...s, i })); let cur = -1;
  sc.forEach((s, i) => {
    let a = Number.isFinite(s.debut) ? s.debut : i === 0 ? 0 : null;
    if (a == null && mots.length) { const v = prononce(mots, PHRASE(s), cur + 0.5); if (v != null) a = Math.max(0, v - 0.12); }
    s.debut = a; if (a != null) cur = a;
  });
  const besoin = (s) => Number(s.duree) || borne(1.3 + String(PHRASE(s) || '').length * 0.045 + (s.billets?.length || s.photos?.length || 0) * 0.5, 1.8, 5);
  for (let i = 0; i < sc.length; i++) if (sc[i].debut == null) { // les scènes sans repère se partagent l'intervalle libre
    let j = i; while (j < sc.length && sc[j].debut == null) j++;
    const a = sc[i - 1].debut, b = j < sc.length ? sc[j].debut : Math.max(duree || 0, 0), poids = sc.slice(i - 1, j).map(besoin), tot = poids.reduce((x, y) => x + y, 0), k = b > a ? (b - a) / tot : 1; let t = a;
    for (let n = i; n < j; n++) { t += poids[n - i] * k; sc[n].debut = t; }
    i = j;
  }
  const total = Math.max(duree || 0, sc[sc.length - 1].debut + 0.8) || sc[sc.length - 1].debut + besoin(sc[sc.length - 1]);
  let fini = duree ? total : Math.max(total, sc[sc.length - 1].debut + besoin(sc[sc.length - 1]));
  const der = sc[sc.length - 1]; if (der.modele === 'fin') fini = Math.max(fini, der.debut + 3.6); // le temps de lire la carte de fin, même si la voix est déjà finie
  sc.forEach((s, i) => { s.fin = sc[i + 1]?.debut ?? fini; });
  return { scenes: sc, duree: fini };
}

/** Instant d'un élément : quand il est prononcé dans la scène, sinon à la suite du précédent. */
export function instant(film, S, texte, { sur, apres, defaut, avance = 0.08 } = {}) {
  const v = film.mots.length ? prononce(film.mots, sur || texte, S.debut - 0.05, S.fin - 0.15, sur ? 0.25 : 1.35) : null;
  return Math.min(Math.max(S.debut + 0.04, apres ?? 0, v != null ? v - avance : defaut ?? S.debut + 0.2), Math.max(S.debut + 0.1, S.fin - 0.6));
}

export class Film {
  constructor(d, fiches, medias, ambiance) {
    const [L, H] = FORMATS[d.format] || FORMATS['9:16'];
    Object.assign(this, { d, L, H, u: Math.min(L, H) / 1080, large: L > H * 1.2, ips: d.ips || 30, fiches, medias, mots: d.mots || [], sons: [], tampons: {} });
    this.p = palette(ambiance, d.couleurs || d.marque?.couleurs);
    const r = fiches.rush, { scenes, duree } = caler(d, d.duree || (r && !r.photo ? r.n / r.ips + (d.apresRush || 0) : 0));
    this.scenes = scenes; this.duree = duree; this.sous = groupes(this.mots);
    if (r) { this.cadre = cadrer(this, r, { hautTete: this.large ? 0.2 : H / L < 1.4 ? 0.36 : 0.385 }); if (this.large) this.decaler(); }
    this.tete = this.cadre?.tete || { haut: H * 0.42, cx: L / 2, l: L * 0.2 };
    // zone libre pour les textes : au-dessus de la tête, ou à gauche de la personne en format large
    this.zone = this.large && r ? { cx: L * 0.29, l: L * 0.5, haut: H * 0.1, bas: H * 0.72 } : { cx: L / 2, l: L * 0.9, haut: H * (H / L > 1.5 ? 0.06 : 0.05), bas: this.tete.haut - H * 0.012 };
  }

  /** Format large : la personne se place à droite, sans découvrir le bord du plan. */
  decaler() { const { L } = this, c = this.cadre, r = this.fiches.rush, vise = L * 0.73 - c.tete.cx, s = r.sujet; let dx = vise; if (s && !r.detoure) dx = 0; c.dx = dx; c.tete.cx += dx; c.x += dx; }

  /** Vrai si le plan filmé, une fois placé, laisse un bord du cadre à découvert. */
  get decouvert() { const F = this.fiches.rush, c = this.cadre; return Boolean(F && (c.y > 1 || c.x > 1 || c.x + F.l * c.k < this.L - 1)); }
  /** Note que la personne détourée d'un média sert entre a et b (temps du média). */
  utiliser(a, b, id = 'rush') { if (this.fiches[id]?.detoure) ((this.detourage ||= {})[id] ||= []).push([Math.max(0, a - 0.1), b + 0.1]); }

  son(t, effet, gain = 0.5, pan = 0) { this.sons.push({ t: Math.max(0, t), effet, gain, pan }); }

  tampon(nom, faire) { const c = (this.tampons[nom] ||= toile(this.L, this.H)), x = c.getContext('2d'); x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 1; x.globalCompositeOperation = 'source-over'; x.clearRect(0, 0, this.L, this.H); x.save(); faire(x); x.restore(); return c; }

  /** Position de la personne à l'instant t : une respiration lente, la même dans tous les décors. */
  place(t) {
    const c = this.cadre, z = 1.012 + 0.012 * Math.sin(t * 0.7 - 1.4), ax = c.tete.cx, ay = c.tete.haut + (this.H - c.tete.haut) * 0.9;
    return { k: c.k * z, x: ax + (c.x - ax) * z, y: ay + (c.y - ay) * z };
  }
  /** Le plan filmé. Là où il ne couvre pas le cadre, son propre décor flouté le prolonge. */
  rush(ctx, t) {
    const F = this.fiches.rush, im = this.medias.lire('rush', t, 'f'), P = this.place(t), { L, H } = this; if (!im) return;
    const l = F.l * P.k, h = F.h * P.k, trouG = P.x > 0.5, trouD = P.x + l < L - 0.5, trouH = P.y > 0.5;
    if (!(trouG || trouD || trouH)) { ctx.drawImage(im, P.x, P.y, l, h); return; }
    const plaque = this.medias.lire('rush', 0, 'plaque') || im; couvrir(ctx, plaque, -L * 0.04, -H * 0.04, L * 1.08, H * 1.08);
    const c = this.tampon('bord', (x) => {
      x.drawImage(im, P.x, P.y, l, h); x.globalCompositeOperation = 'destination-in';
      const fondu = (x0, y0, x1, y1) => { const g = x.createLinearGradient(x0, y0, x1, y1); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, '#000'); x.fillStyle = g; x.fillRect(0, 0, L, H); };
      const e = Math.min(l, h) * 0.16; if (trouH) fondu(0, P.y, 0, P.y + e); if (trouG) fondu(P.x, 0, P.x + e, 0); if (trouD) fondu(P.x + l, 0, P.x + l - e, 0);
    });
    ctx.drawImage(c, 0, 0);
    if (F.detoure) this.personne(ctx, t); // la personne reste entière même dans le fondu
  }
  personne(ctx, t, { contour = 0, ombre = 0, dy = 0 } = {}) {
    const F = this.fiches.rush, im = this.medias.lire('rush', t, 'p'), P = this.place(t); if (!im) return;
    const l = F.l * P.k, h = F.h * P.k;
    if (contour > 0) { const c = this.medias.lire('rush', t, 'c'); if (c) { ctx.save(); ctx.globalAlpha = contour; if (ombre) { ctx.shadowColor = `rgba(0,0,0,${0.34 * ombre})`; ctx.shadowBlur = 34 * this.u; ctx.shadowOffsetY = 10 * this.u; } ctx.drawImage(c, P.x, P.y + dy, l, h); ctx.restore(); } }
    ctx.drawImage(im, P.x, P.y + dy, l, h);
  }
  /** Média d'une scène, cadré pour remplir une zone. */
  image(id, t = 0, genre = 'f') { const F = id && this.fiches[id]; if (!F) return null; const T = Math.max(0.04, (F.n - 1) / F.ips), k = t % (2 * T); return this.medias.lire(id, F.photo ? 0 : k <= T ? k : 2 * T - k, genre); } // plan trop court : aller-retour, sans saut

  /** Assombrit le bas pour les sous-titres. */
  bas(ctx, force = 0.8, couleur = this.p.encre) { const { L, H } = this, g = ctx.createLinearGradient(0, H * 0.6, 0, H); g.addColorStop(0, voile(couleur, 0)); g.addColorStop(0.55, voile(couleur, force * 0.45)); g.addColorStop(1, voile(couleur, force)); ctx.fillStyle = g; ctx.fillRect(0, H * 0.6, L, H * 0.4); }
}

/** Vrai quand la scène écrit déjà ces mots en grand : inutile de les répéter en sous-titre. */
function dejaEcrit(film, g) {
  if (g.ecrit == null) {
    const m = (g.debut + Math.min(g.fin, g.mots[g.mots.length - 1].e)) / 2, S = [...film.scenes].reverse().find((s) => m >= s.debut) || film.scenes[0];
    if (S.monde === 'fin') return true;
    const dit = new Set((S.el || []).flatMap((e) => String(e.ecrit || '').split(/[\s'’]+/)).map(cle).filter(Boolean)), mots = g.mots.flatMap((x) => x.w.split(/[\s'’]+/)).map(cle).filter(Boolean);
    g.ecrit = mots.filter((x) => dit.has(x)).length >= mots.length * 0.6;
  }
  return g.ecrit;
}

/** Sous-titres : le mot prononcé dans un papier de couleur, le passé en blanc, la suite en gris. */
export function sousTitres(ctx, film, t, { police, y = film.large ? 0.88 : 0.782, taille = film.large ? 58 : 66, fond = film.p.b, encre = null, inter = -0.025 } = {}) {
  const g = film.sous.find((x) => t >= x.debut - 0.04 && t < x.fin); if (!g || dejaEcrit(film, g)) return;
  const u = film.u, s0 = taille * u, texte = g.mots.map((m) => m.w.replace(/[.,;:]$/, '')), esp = s0 * 0.26;
  let s = s0, l = texte.map((m) => largeurDe(m, police, s, inter)), tot = l.reduce((a, b) => a + b, 0) + esp * (l.length - 1) * 1.5;
  if (tot > film.L * 0.86) { const k = (film.L * 0.86) / tot; s *= k; l = l.map((x) => x * k); tot = film.L * 0.86; }
  let x = film.L / 2 - tot / 2; const Y = film.H * y; let actif = 0; g.mots.forEach((m, i) => { if (t >= m.s - 0.04) actif = i; });
  regler(ctx, police, s, inter); ctx.textBaseline = 'alphabetic';
  g.mots.forEach((m, i) => {
    const e = t - m.s + 0.04, w = l[i], cx = x + w / 2;
    if (i === actif) {
      const k = mele(0.86, 1, ressort(e, { f: 3.4, z: 0.5 })), c = lisible(fond, [encre || film.p.encre, '#FFFFFF']);
      ctx.save(); ctx.translate(cx, Y); ctx.rotate((i % 2 ? 1.1 : -1.4) * Math.PI / 180); ctx.scale(k, k);
      ctx.shadowColor = 'rgba(0,0,0,.35)'; ctx.shadowBlur = 14 * u; ctx.shadowOffsetY = 5 * u; ctx.fillStyle = fond; arrondi(ctx, -w / 2 - s * 0.17, -s * 0.62, w + s * 0.34, s * 1.18, s * 0.09); ctx.fill(); ctx.shadowColor = 'transparent';
      ctx.fillStyle = c; ctx.fillText(texte[i], -w / 2, s * 0.29); ctx.restore();
    } else {
      ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.55)'; ctx.shadowBlur = 12 * u; ctx.shadowOffsetY = 3 * u; ctx.fillStyle = i < actif ? '#FFFFFF' : 'rgba(226,228,224,.66)'; ctx.fillText(texte[i], x, Y + s * 0.29); ctx.restore();
    }
    x += w + esp * 1.5;
  });
}

/** Charge et dessine sans jamais montrer une image manquante. */
export async function peindre(film, ctx, dessiner) {
  for (let i = 0; i < 6; i++) { dessiner(); if (!(await film.medias.completer())) return; }
}
