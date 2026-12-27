// Style sur mesure d'un film : assemble <dossier>/style.js avec le moteur, puis contrôle ce qu'il fournit.
//   node scripts/style.mjs <dossier du film> <moteur.js à écrire>
// Sortie : une ligne JSON { id, famille, nom, ambiances, dessins, images, sources, problemes }.
import { build } from 'esbuild';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { commun, racine } from './assemblage.mjs';
import { ouvrir } from './navigateur.mjs';

const dossier = path.resolve(process.argv[2]), sortie = path.resolve(process.argv[3]), source = path.join(dossier, 'style.js'), motion = path.join(racine, 'motion');
const IMAGES = { '.png': 'dataurl', '.jpg': 'dataurl', '.jpeg': 'dataurl', '.webp': 'dataurl', '.svg': 'dataurl' };
const dans = (parent, enfant) => { const r = path.relative(parent, enfant); return Boolean(r) && !r.startsWith('..') && !path.isAbsolute(r); };

/** « imprvd/styles/noyau.js » désigne motion/styles/noyau.js. Hors du projet et du dossier du film, rien ne peut être lu. */
const bornes = {
  name: 'bornes',
  setup(b) {
    b.onResolve({ filter: /^imprvd\// }, (a) => {
      const p = path.join(motion, a.path.slice(7));
      return dans(motion, p) && existsSync(p) ? { path: p } : { errors: [{ text: `Module inconnu : ${a.path}. Voir skills/creer-style/SKILL.md.` }] };
    });
    b.onResolve({ filter: /.*/ }, (a) => {
      if (a.kind === 'entry-point' || !dans(dossier, a.importer)) return null;
      const p = path.resolve(a.resolveDir, a.path);
      return a.path.startsWith('.') && dans(dossier, p) ? { path: p } : { errors: [{ text: `Import refusé : ${a.path}. Un style importe « imprvd/… » ou un fichier de son dossier (« ./images/moto.png »).` }] };
    });
  },
};
const entree = `import '${path.join(motion, 'styles/index.js')}'; import '${path.join(motion, 'films/index.js')}'; import style from '${source}';
const S = window.IMPRVD_STYLES, F = window.IMPRVD_FILMS; window.IMPRVD_SUR_MESURE = style;
if (style && S.catalogue.styles.some((x) => x.id === style.id)) S.adopter(style); else if (style && F.catalogue.styles.some((x) => x.id === style.id)) F.adopter(style);`.replaceAll('\\', '\\\\');

try {
  const r = await build({ ...commun, stdin: { contents: entree, resolveDir: racine, sourcefile: 'entree.js' }, outfile: sortie, minify: false, legalComments: 'none', metafile: true, logLevel: 'silent',
    loader: { ...commun.loader, ...IMAGES }, plugins: [bornes], absWorkingDir: racine });
  const sources = Object.keys(r.metafile.inputs).map((f) => path.resolve(racine, f)).filter((f) => dans(dossier, f));
  const { page, erreurs, fermer } = await ouvrir(undefined, sortie).catch((e) => { throw new Error(e.message || String(e)); });
  try {
    const fiche = await page.evaluate(() => {
      const s = window.IMPRVD_SUR_MESURE, S = window.IMPRVD_STYLES, F = window.IMPRVD_FILMS, pb = [], f = (x) => typeof x === 'function';
      if (!s || typeof s !== 'object') return { problemes: ['style.js doit finir par « export default { id, … } ».'] };
      const famille = S.catalogue.styles.some((x) => x.id === s.id) ? 'simple' : F.catalogue.styles.some((x) => x.id === s.id) ? 'filme' : null;
      if (!famille) return { problemes: [`« id » doit rester celui du style de départ (il règle les scènes, le rythme et les bruitages). Reçu : ${s.id}.`] };
      for (const [nom, d] of Object.entries(s.dessins || {})) if (!f(d)) pb.push(`dessins.${nom} doit être une fonction (S) => (ctx, t) => { … }.`);
      const amb = Object.entries(s.ambiances || {});
      if (famille === 'simple') {
        if (!amb.length) pb.push('« ambiances » est vide : { nom: { fond, texte, … } }.');
        for (const [nom, c] of amb) for (const k of ['fond', 'texte']) if (!/^#[0-9a-f]{6}$/i.test(c?.[k] || '')) pb.push(`ambiances.${nom}.${k} : couleur #RRVVBB attendue (elle sert au contrôle de lecture).`);
        for (const k of ['fond', 'marque']) if (!f(s[k])) pb.push(`« ${k} » doit être une fonction.`);
        for (const k of ['titre', 'rangee', 'panneau', 'bulle', 'photo', 'telephone']) if (!f(s.trousse?.[k])) pb.push(`trousse.${k} manque : partir de habiller({ … }).trousse, puis remplacer.`);
      } else for (const k of ['preparer', 'dessiner']) if (!f(s[k])) pb.push(`« ${k} » doit être une fonction.`);
      return { id: s.id, famille, nom: s.nom || '', ambiances: amb.map(([k]) => k), dessins: Object.keys(s.dessins || {}), images: Object.keys(s.images || {}), problemes: pb };
    });
    if (erreurs.length) fiche.problemes.push(erreurs[0]);
    console.log(JSON.stringify({ ...fiche, sources }));
  } finally { await fermer(); }
} catch (e) {
  const l = e.errors?.map((x) => `${x.location ? `${path.basename(x.location.file)}:${x.location.line} ` : ''}${x.text}`) || [String(e.message || e)];
  console.log(JSON.stringify({ problemes: l.slice(0, 5), sources: [source] }));
}
