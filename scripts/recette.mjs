// Lit un film écrit en texte simple (ou en JSON) sur l'entrée standard et l'affiche en JSON.
//   node scripts/recette.mjs < film.txt            texte vers JSON { film, remarques }
//   node scripts/recette.mjs --texte < film.json   JSON vers texte
import { readFileSync } from 'node:fs';
import { ecrireRecette, lireRecette } from '../motion/dist/imprvd-sons.mjs';

try {
  const ambiances = process.argv.find((a) => a.startsWith('--ambiances='))?.slice(12).split(',') || [];
  const lu = lireRecette(readFileSync(0, 'utf8'), { ambiances });
  process.stdout.write(process.argv.includes('--texte') ? ecrireRecette(lu.film) : JSON.stringify(lu));
} catch (e) { console.error(e.message); process.exitCode = 1; }
