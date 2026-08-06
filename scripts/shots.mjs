/* =========================================================================
   Visual QA harness.
     node scripts/shots.mjs [page] [--w=1440] [--h=900] [--at=selector|px] ...
   Drives the real Chrome so WebGL, fonts and Lenis all behave as shipped.
   ========================================================================= */

import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const BASE = process.env.BASE ?? 'http://localhost:5173';
const OUT = process.env.OUT ?? '/private/tmp/claude-501/-Users-domen-Documents-GitHub-libertywalk/996a2813-1d46-4219-bcfd-ee56859891e9/scratchpad/shots';
mkdirSync(OUT, { recursive: true });

const args = process.argv.slice(2);
const flag = (name, fallback) => {
  const hit = args.find((a) => a.startsWith(`--${name}=`));
  return hit ? hit.split('=').slice(1).join('=') : fallback;
};
const positional = args.filter((a) => !a.startsWith('--'));

const page$ = positional[0] ?? '/';
const width = Number(flag('w', 1440));
const height = Number(flag('h', 900));
const stops = (flag('at', '0') || '0').split(',');
const label = flag('label', page$.replace(/[^\w]+/g, '_') || 'home');
const reduced = flag('reduced', '') === '1';
const seekTo = flag('seek', '');

const browser = await chromium.launch({
  channel: 'chrome',
  args: [
    '--autoplay-policy=no-user-gesture-required',
    '--use-gl=angle',
    '--enable-unsafe-swiftshader',
    '--hide-scrollbars',
  ],
});

const context = await browser.newContext({
  viewport: { width, height },
  deviceScaleFactor: 2,
  reducedMotion: reduced ? 'reduce' : 'no-preference',
});

const page = await context.newPage();
const problems = [];
page.on('console', (m) => {
  if (m.type() === 'error' || m.type() === 'warning') problems.push(`[${m.type()}] ${m.text()}`);
});
page.on('pageerror', (e) => problems.push(`[pageerror] ${e.message}`));

await page.goto(BASE + page$, { waitUntil: 'load' });
await page.waitForTimeout(1200);

// Let the preloader run to completion before measuring anything.
await page.waitForFunction(() => !document.querySelector('.preloader'), null, { timeout: 15000 }).catch(() => {});
await page.waitForTimeout(600);

if (args.includes('--menu')) {
  await page.click('[data-menu-toggle]');
  await page.waitForTimeout(1400);
}

if (seekTo) {
  await page.evaluate((t) => {
    const h = window.__lbHero;
    if (h?.video) {
      h.video.currentTime = Number(t);
      h._pushFrames?.(6);
    }
  }, seekTo);
  await page.waitForTimeout(700);
}

for (const stop of stops) {
  const target = /^\d+(\.\d+)?$/.test(stop) ? Number(stop) : stop;

  await page.evaluate((t) => {
    const lenis = window.__lb?.lenis;
    if (lenis) lenis.scrollTo(t, { immediate: true, force: true, lock: true });
    else window.scrollTo(0, typeof t === 'number' ? t : (document.querySelector(t)?.offsetTop ?? 0));
  }, target);

  // Reveals are scroll-triggered and one-shot; give them room to finish.
  await page.waitForTimeout(2200);

  const name = `${label}__${String(stop).replace(/[^\w]+/g, '_')}__${width}.png`;
  await page.screenshot({ path: `${OUT}/${name}` });
  console.log('shot', name);
}

const metrics = await page.evaluate(() => ({
  docHeight: document.body.scrollHeight,
  heroMode: window.__lbHero?.mode ?? null,
  videoPaused: window.__lbHero?.video?.paused ?? null,
  videoTime: +(window.__lbHero?.video?.currentTime ?? 0).toFixed(2),
  glTiles: document.querySelectorAll('[data-gl-media].is-gl').length,
  glHostReady: !!document.querySelector('.is-gl-ready'),
  revealsHidden: [...document.querySelectorAll('[data-reveal]')].filter(
    (el) => getComputedStyle(el).opacity === '0' || getComputedStyle(el).visibility === 'hidden'
  ).length,
}));

console.log('metrics', JSON.stringify(metrics));
if (problems.length) console.log('console:\n' + [...new Set(problems)].join('\n'));
else console.log('console: clean');

await browser.close();
