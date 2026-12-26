// Habillage commun : met en place titres, rangées, panneaux, bulles, photo, téléphone, compteur et fin.
// Un style fournit ses couleurs (tons), son lettrage (mots) et sa matière (carte) ; il remplace ce qu'il veut.
import { borne, courbes, prog } from './noyau.js';
import { composer, ecrire, milliers, regler, BASE } from './texte.js';
import { arrondi, couvrir, ecranApp, garderScene, poser, telephonePlat } from './matieres.js';
import { contenuFin, lireNombre, rect } from './modeles.js';

// ---- façons de faire arriver un texte. (ctx, S, bloc, x, y, align, t, { c, deja, retard })
export const lettrages = {
  /** Les mots montent de derrière une ligne. */
  masque(ctx, S, bloc, x, y, align, t, { c, retard = 0, couleur }) {
    ecrire(ctx, bloc, x, y, align, (k, m, mx, my, taille) => {
      const p = prog(t, retard + m.i * Math.min(0.07, 0.6 / bloc.mots.length), 0.55); if (p <= 0) return;
      k.save(); k.beginPath(); k.rect(mx - taille * 0.3, my - taille * 1.02, m.l + taille * 0.6, taille * 1.32); k.clip(); k.fillStyle = m.accent ? c.vif : couleur || c.encre; k.fillText(m.texte, mx, my + (1 - p) * taille * 1.25); k.restore();
    });
  },
  /** Les mots tombent d'un coup, au rythme. */
  coup(ctx, S, bloc, x, y, align, t, { c, retard = 0, couleur }) {
    ecrire(ctx, bloc, x, y, align, (k, m, mx, my, taille) => {
      const q = t - retard - m.i * Math.min(0.11, 0.7 / bloc.mots.length); if (q < 0) return;
      const e = 1 + 0.22 * (1 - prog(q, 0, 0.22)); poser(k, mx + m.l / 2, my - taille * 0.32, { ech: e }, (o) => { o.fillStyle = m.accent ? c.vif : couleur || c.encre; o.fillText(m.texte, -m.l / 2, taille * 0.32); });
    });
  },
  /** Fondu et glissé vers le haut. */
  fondu(ctx, S, bloc, x, y, align, t, { c, retard = 0, couleur }) {
    ecrire(ctx, bloc, x, y, align, (k, m, mx, my, taille) => {
      const p = prog(t, retard + m.i * Math.min(0.08, 0.6 / bloc.mots.length), 0.6); if (p <= 0) return;
      k.save(); k.globalAlpha *= p; k.fillStyle = m.accent ? c.vif : couleur || c.encre; k.fillText(m.texte, mx, my + (1 - p) * taille * 0.45); k.restore();
    });
  },
};
// ---- façons de faire arriver un objet
export const entrees = {
  monte: (t, S) => { const p = prog(t, 0, 0.6); return { dy: (1 - p) * 90 * S.u, alpha: borne(p * 1.4) }; },
  glisse: (t, S, i) => { const p = prog(t, 0, 0.55); return { dx: (1 - p) * S.L * (i % 2 ? -1 : 1) }; },
  saute: (t) => { const p = prog(t, 0, 0.42, courbes.rebond); return { ech: p, alpha: borne(p * 2) }; },
};

export function habiller(o) {
  const O = { max: { petit: 58, normal: 92, grand: 150, geant: 320 }, interligne: 1.04, inter: -0.03, majuscules: false, mots: lettrages.masque, entree: entrees.monte, ...o };
  O.texte ||= O.police;
  const deplacer = (ctx, S, r, t, i, role, faire) => { const e = O.entree(t, S, i, role); poser(ctx, r.cx + (e.dx || 0), r.cy + (e.dy || 0), { ech: e.ech ?? 1, echY: e.echY ?? e.ech ?? 1, rot: e.rot || 0, alpha: e.alpha ?? 1 }, (k) => faire(k, rect(-r.l / 2, -r.h / 2, r.l, r.h))); };
  const txt = (ctx, S, bloc, x, y, align, couleur) => { ctx.fillStyle = couleur; ecrire(ctx, bloc, x, y, align); };

  const T = {
    titre(S, texte, r, p = {}) {
      const c = O.tons(S), a = p.centre ? 0.5 : O.centrer ? 0.5 : 0, maj = O.majuscules && !p.petit && !p.cite;
      const pol = p.petit ? O.policePetit || O.texte : p.cite ? O.policeCite || O.police : O.police;
      const s = p.surtitre && composer(p.surtitre, { police: O.policeSurtitre || O.texte, largeur: r.l * 0.9, max: (O.maxSurtitre || 44) * S.u, min: 20 * S.u, lignesMax: 2, interligne: 1.15 }), hs = s ? s.h + s.taille * 0.9 : 0;
      const b = composer(texte, { police: pol, largeur: r.l * (O.retrait || 1), hauteur: r.h - hs, max: O.max[p.petit ? 'petit' : p.geant ? 'geant' : p.grand ? 'grand' : 'normal'] * S.u * (p.cite ? 1.05 : 1), min: 24 * S.u, interligne: p.petit ? 1.16 : p.cite ? O.interligne * 1.06 : O.interligne, inter: p.petit ? 0 : O.inter, espace: p.petit ? 1 : O.espace, majuscules: maj, accents: p.accents, policeFine: p.petit || p.cite ? null : O.policeFine });
      const y = p.milieu || p.grand ? r.y + hs + (r.h - hs - b.h) / 2 : p.bas ? r.y + r.h - b.h : r.y + hs, x = r.x + r.l * a;
      const deja = S.i === 0 && p.grand; // la première image d'une vidéo est aussi sa couverture : son texte est déjà là
      const f = (ctx, t) => {
        if (s) { const q = deja ? 1 : prog(t, 0, 0.4); if (O.surtitre) O.surtitre(ctx, S, s, x, y - s.h - s.taille * 0.75, a, q, c); else { ctx.save(); ctx.globalAlpha *= q; txt(ctx, S, s, x, y - s.h - s.taille * 0.75, a, c.doux || c.encre); ctx.restore(); } }
        O.mots(ctx, S, b, x, y, a, deja ? t + 9 : t, { c, retard: s ? 0.12 : 0, petit: p.petit, grand: p.grand, geant: p.geant, cite: p.cite, zone: r });
      };
      return Object.assign(f, { bloc: b, x, y, a });
    },
    rangee(S, i, r, texte, n, numero) {
      const c = O.tons(S), pt = r.h * (O.pastille ?? 0.9), b = composer(texte, { police: O.texte, largeur: r.l - pt - r.h * 0.42, hauteur: r.h * 0.74, max: r.h * (O.tailleRangee || 0.36) * (S.haut ? 1 : 1.28), min: 17 * S.u, interligne: 1.14, inter: O.interTexte || 0 });
      return (ctx, t) => deplacer(ctx, S, r, t, i, 'rangee', (k, q) => { O.carte(k, S, q, { role: 'rangee', i, t, n }); O.puce(k, S, rect(q.x + r.h * 0.05, q.y + (r.h - pt) / 2, pt, pt), { i, t, numero, texte: String(i + 1) }); txt(k, S, b, q.x + pt + r.h * 0.2, q.cy - b.h / 2, 0, O.encreCarte(S, 'rangee', i)); });
    },
    panneau(S, i, r, v) {
      const e = v.titre && composer(v.titre, { police: O.policeSurtitre || O.texte, largeur: r.l * 0.8, max: 46 * S.u, min: 20 * S.u, lignesMax: 1 }), b = composer(v.texte, { police: O.police, largeur: r.l * 0.84, hauteur: r.h * (e ? 0.56 : 0.76), max: (O.maxPanneau || 80) * S.u, min: 22 * S.u, interligne: O.interligne * 1.03, inter: O.inter, espace: O.espace, majuscules: O.majuscules });
      return (ctx, t) => deplacer(ctx, S, r, t, i, 'panneau', (k, q) => { const role = i ? 'apres' : 'avant', enc = O.encreCarte(S, role, i); O.carte(k, S, q, { role, i, t, n: 2 }); if (e) { k.save(); k.globalAlpha *= 0.8; txt(k, S, e, q.x + r.l * 0.08, q.y + r.h * 0.11, 0, enc); k.restore(); } txt(k, S, b, q.x + r.l * 0.08, e ? q.y + r.h * 0.33 + (r.h * 0.58 - b.h) / 2 : q.cy - b.h / 2, 0, enc); O.apresPanneau?.(k, S, q, { role, i, t, bloc: b, yBloc: e ? q.y + r.h * 0.33 + (r.h * 0.58 - b.h) / 2 : q.cy - b.h / 2 }); });
    },
    policeBulle: O.texte,
    bulle(S, i, r, m, bloc, droite, marge) {
      return (ctx, t) => deplacer(ctx, S, r, t, droite ? 0 : 1, 'bulle', (k, q) => { const role = droite ? 'nous' : 'client', enc = O.encreCarte(S, role, i); O.carte(k, S, q, { role, i, t, n: 1 }); txt(k, S, bloc, q.x + marge, q.cy - bloc.h / 2 - (m.heure ? bloc.taille * 0.12 : 0), 0, enc); if (m.heure) { k.save(); k.globalAlpha *= 0.65; regler(k, O.texte, bloc.taille * 0.52); k.fillStyle = enc; k.fillText(m.heure, q.x + r.l - marge * 0.8 - k.measureText(m.heure).width, q.y + r.h - marge * 0.32); k.restore(); } });
    },
    photo(S, r, im) {
      return (ctx, t) => deplacer(ctx, S, r, S.i ? t : t + 9, 0, 'photo', (k, q) => { O.carte(k, S, q, { role: 'photo', i: 0, t, n: 1 }); const b = (O.cadre ?? 0) * S.u, ray = Math.max(0, (O.rayon || 0) * S.u - b); k.save(); arrondi(k, q.x + b, q.y + b, r.l - b * 2, r.h - b * 2, ray); k.clip(); if (im) couvrir(k, im, q.x + b, q.y + b, r.l - b * 2, r.h - b * 2, 1.03 + t * 0.012); else { k.fillStyle = O.tons(S).vif; k.fillRect(q.x, q.y, r.l, r.h); } O.surPhoto?.(k, S, q, t); k.restore(); });
    },
    ecran(S, h, d, couleur) { const l = h / 2.05; return garderScene(S, `ec${h | 0}`, () => telephonePlat(ecranApp(l * 0.93, h * 0.955, d, O.app(S)), { couleur: couleur || '#0E0F12' })); },
    telephone(S, r, d) {
      const h = Math.min(r.h, r.l * 2.05), im = T.ecran(S, h, d);
      return (ctx, t) => deplacer(ctx, S, rect(r.cx - im.width / 2, r.y, im.width, im.height), t, 0, 'telephone', (k, q) => { k.save(); k.shadowColor = 'rgba(0,0,0,.4)'; k.shadowBlur = 70 * S.u; k.shadowOffsetY = 34 * S.u; k.drawImage(im, q.x, q.y); k.restore(); });
    },
  };

  /** Le nombre à l'instant t, et sa valeur finale pour réserver la place. */
  const compteur = (S) => { const v = lireNombre(S.d.valeur) || { n: null, avant: String(S.d.valeur), apres: '' }, de = Number(S.d.de) || 0, dire = (n) => `${S.d.prefixe || ''}${v.avant}${v.n == null ? '' : milliers(n, v.dec)}${v.apres}`; return { fin: dire(v.n), a: (t) => dire(v.n == null ? 0 : de + (v.n - de) * prog(t, S.T.compte[0], S.T.compte[1] - S.T.compte[0], courbes.sortie3)), p: (t) => prog(t, S.T.compte[0], S.T.compte[1] - S.T.compte[0], courbes.sortie3) }; };

  const scenes = {
    chiffre(S) {
      const z = S.zone, c = O.tons(S), v = compteur(S), a = O.centrer ? 0.5 : 0, pol = O.policeChiffre || O.police, x = z.x + z.l * a;
      // dans un rond, le nombre laisse voir l'anneau de chaque côté
      const place = O.dansRond ? Math.min(z.l * 0.96, z.h * 0.8) * 0.84 : z.l;
      const b = composer(v.fin, { police: pol, largeur: place, hauteur: z.h * 0.42, max: (O.maxChiffre || 480) * S.u, min: 50 * S.u, lignesMax: 1, inter: O.inter }), suf = S.d.suffixe && composer(S.d.suffixe, { police: O.police, largeur: z.l * 0.7, max: 130 * S.u, min: 24 * S.u, lignesMax: 1, inter: O.inter, majuscules: O.majuscules }), l = S.d.legende && composer(S.d.legende, { police: O.texte, largeur: z.l, max: 58 * S.u, min: 24 * S.u, interligne: 1.16, lignesMax: 3 });
      const hn = b.h + (suf ? suf.h * 1.2 : 0), el = (O.ecartLegende || 50) * S.u, tot = hn + (l ? l.h + el : 0), y = z.y + (z.h - tot) * 0.42;
      return (ctx, t) => {
        const p = prog(t, 0, 0.4); O.sousChiffre?.(ctx, S, rect(z.x, y, z.l, b.h), t, v.p(t), { ...rect(z.x, y, z.l, hn), nombre: b.l }, rect(z.x, y, z.l, tot));
        ctx.save(); ctx.globalAlpha *= p; regler(ctx, pol, b.taille, O.inter); const w = b.l, gx = x - w * a; if (O.nombre) O.nombre(ctx, S, v.a(t), gx, y + b.taille * BASE, b.taille, w, t); else { ctx.fillStyle = c.vif; ctx.fillText(v.a(t), gx, y + b.taille * BASE); } ctx.restore();
        if (suf) O.mots(ctx, S, suf, x, y + b.h + suf.h * 0.1, a, t, { c, retard: 0.3, petit: true });
        if (l) O.mots(ctx, S, l, x, y + hn + el, a, t, { c, retard: S.T.legende, petit: true, couleur: c.encre });
      };
    },
    fin(S) {
      const z = S.zone, c = O.tons(S), f = contenuFin(S), a = O.centrer ? 0.5 : 0, x = z.x + z.l * a, hl = 92 * S.u;
      const t0 = T.titre(S, f.texte, rect(z.x, z.y + z.h * 0.14, z.l, z.h * 0.42), { grand: true, accents: S.d.accents, centre: O.centrer });
      const A = f.action && composer(f.action, { police: O.texte, largeur: z.l * 0.82, max: 58 * S.u, min: 22 * S.u, lignesMax: 1 }), hb = 138 * S.u, lb = A ? Math.min(z.l, A.l + hb * 1.1) : 0, rb = rect(x - lb * a, z.y + z.h * 0.64, lb, hb);
      const C = f.contact && composer(f.contact, { police: O.texte, largeur: z.l, max: 62 * S.u, min: 22 * S.u, lignesMax: 1 }), N = f.nom && composer(f.nom, { police: O.police, largeur: z.l * 0.8, max: 56 * S.u, min: 22 * S.u, lignesMax: 1, inter: O.inter, majuscules: O.majuscules });
      return (ctx, t) => {
        if (f.logo) { const l = f.logo.naturalWidth * hl / f.logo.naturalHeight; ctx.save(); ctx.globalAlpha *= prog(t, 0, 0.5); ctx.drawImage(f.logo, x - l * a, z.y, l, hl); ctx.restore(); } else if (N) O.mots(ctx, S, N, x, z.y, a, t, { c, petit: true, couleur: c.encre });
        t0(ctx, t - 0.12);
        if (A && t > S.T.suite[1]) deplacer(ctx, S, rb, t - S.T.suite[1], 0, 'bouton', (k, q) => { const appui = O.appui === false ? 0 : Math.max(0, 1 - Math.abs(t - S.T.suite[2] - 0.55) * 6); k.scale(1 - appui * 0.05, 1 - appui * 0.05); O.bouton ? O.bouton(k, S, q, t, appui) : O.carte(k, S, q, { role: 'bouton', i: 0, t, n: 1, appui }); txt(k, S, A, 0, -A.h / 2 + A.taille * 0.04, 0.5, O.encreCarte(S, 'bouton', 0)); });
        if (C) O.mots(ctx, S, C, x, z.y + z.h * 0.64 + (A ? hb + 44 * S.u : 0), a, t, { c, retard: S.T.suite[2], petit: true, couleur: c.encre });
        O.surFin?.(ctx, S, rb, t);
      };
    },
  };
  return { trousse: T, scenes, compteur };
}
