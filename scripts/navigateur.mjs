// Ouvre Chrome sans interface avec le moteur de styles chargé.
import { existsSync, readdirSync } from 'node:fs';
import { homedir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';

export const RACINE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export function trouverChrome() {
  const noms = process.platform === 'win32' ? ['chrome.exe', 'chrome-headless-shell.exe'] : ['Google Chrome for Testing', 'chrome', 'chrome-headless-shell'];
  const candidats = [process.env.CHROME_PATH, process.env.PUPPETEER_EXECUTABLE_PATH, '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium', '/usr/bin/chromium-browser', '/opt/pw-browsers/chromium',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    ...['PROGRAMFILES', 'PROGRAMFILES(X86)', 'LOCALAPPDATA'].map((v) => process.env[v] && path.join(process.env[v], 'Google/Chrome/Application/chrome.exe'))];
  const trouve = candidats.find((c) => c && existsSync(c));
  if (trouve) return trouve;
  // navigateur téléchargé par HyperFrames ou Puppeteer
  const chercher = (d, n) => { if (n < 0 || !existsSync(d)) return null; for (const e of readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isFile() && noms.includes(e.name)) return p; if (e.isDirectory()) { const r = chercher(p, n - 1); if (r) return r; } } return null; };
  const cache = [path.join(homedir(), '.cache/hyperframes'), path.join(homedir(), '.cache/puppeteer'), path.join(homedir(), 'Library/Caches/hyperframes')].map((d) => chercher(d, 5)).find(Boolean);
  if (cache) return cache;
  throw new Error('Google Chrome est introuvable. Installe-le, ou indique son chemin dans CHROME_PATH.');
}

export async function ouvrir(html = '<!doctype html><meta charset="utf-8"><body></body>', moteur = path.join(RACINE, 'motion/dist/imprvd-styles.js')) {
  const nav = await puppeteer.launch({ executablePath: trouverChrome(), headless: true, protocolTimeout: 600000, args: ['--no-sandbox', '--hide-scrollbars', '--disable-dev-shm-usage', '--force-color-profile=srgb'] });
  const page = await nav.newPage();
  const erreurs = [];
  page.on('pageerror', (e) => erreurs.push(String(e.stack || e.message || e)));
  await page.setContent(html);
  await page.addScriptTag({ path: moteur });
  await page.evaluate(() => window.IMPRVD_STYLES.polices().then(() => true));
  return { nav, page, erreurs, fermer: () => nav.close() };
}
