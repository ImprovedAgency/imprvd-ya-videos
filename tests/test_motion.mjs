// Compare notre motion à la bibliothèque officielle Remotion.
import assert from 'node:assert/strict';
import * as officiel from 'remotion/no-react';
import * as remotion from 'remotion';
import { interpolate, spring, Easing } from '../motion/base.js';

const refSpring = remotion.spring;
const refInterpolate = officiel.NoReactInternals ? remotion.interpolate : remotion.interpolate;
let n = 0;
const proche = (a, b, quoi) => { assert.ok(Math.abs(a - b) < 1e-4, `${quoi}: ${a} != ${b}`); n++; };

for (const x of [-10, 0, 3.5, 10, 20, 27, 40, 55]) {
  for (const options of [{}, { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }, { extrapolateRight: 'identity' }]) {
    proche(interpolate(x, [0, 20, 40], [0, 1, 5], options), refInterpolate(x, [0, 20, 40], [0, 1, 5], options), `interpolate ${x}`);
  }
}
for (const x of [0.1, 0.25, 0.5, 0.75, 0.9]) {
  proche(Easing.bezier(0.25, 0.1, 0.25, 1)(x), remotion.Easing.bezier(0.25, 0.1, 0.25, 1)(x), `bezier ${x}`);
}
for (const config of [{}, { damping: 13, stiffness: 140 }, { damping: 200 }, { damping: 20, mass: 0.5 }]) {
  for (const fps of [30, 60]) {
    for (const frame of [0, 1, 5, 12, 20, 45, 90]) {
      proche(spring({ frame, fps, config }), refSpring({ frame, fps, config }), `spring ${JSON.stringify(config)} f${frame}@${fps}`);
      proche(spring({ frame, fps, config, delay: 6 }), refSpring({ frame, fps, config, delay: 6 }), 'spring delay');
      proche(spring({ frame, fps, config, durationInFrames: 24 }), refSpring({ frame, fps, config, durationInFrames: 24 }), `spring durationInFrames ${JSON.stringify(config)} f${frame}@${fps}`);
    }
  }
}
console.log(`motion : ${n} comparaisons avec Remotion réussies`);

// Le bundle navigateur doit rester déterministe et donner les mêmes résultats que les paquets d'origine.
const { readFileSync } = await import('node:fs');
const { runInThisContext } = await import('node:vm');
const code = readFileSync(new URL('../motion/dist/imprvd-motion.js', import.meta.url), 'utf8');
for (const interdit of ['Math.random', 'Date.now', 'performance.now', 'requestAnimationFrame']) {
  assert.ok(!code.includes(interdit), `le bundle contient ${interdit}`);
}
globalThis.window = {};
runInThisContext(code);
const b = globalThis.window.IMPRVD;
const { noise2D } = await import('@remotion/noise');
const chemins = await import('@remotion/paths');
const { makeStar } = await import('@remotion/shapes');
for (const [x, y] of [[0.1, 0.2], [3.4, 1.1], [12, 7.5]]) proche(b.bruit.noise2D('x', x, y), noise2D('x', x, y), 'noise2D');
const d = 'M 0 0 C 100 0, 200 100, 300 100';
proche(b.chemins.getLength(d), chemins.getLength(d), 'getLength');
assert.deepEqual(b.chemins.evolvePath(0.4, d), chemins.evolvePath(0.4, d));
const etoile = { points: 14, innerRadius: 150, outerRadius: 190 };
assert.equal(b.formes.makeStar(etoile).path, makeStar(etoile).path);
console.log(`bundle : déterministe, identique aux paquets Remotion (${b.liste().join(', ')})`);
