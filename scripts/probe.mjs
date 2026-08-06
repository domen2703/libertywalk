/* Ad-hoc page probe: node scripts/probe.mjs <path> "<expression>" */
import { chromium } from 'playwright';

const BASE = process.env.BASE ?? 'http://localhost:5173';
const [path = '/', expr = '1'] = process.argv.slice(2);

const browser = await chromium.launch({
  channel: 'chrome',
  args: ['--autoplay-policy=no-user-gesture-required', '--use-gl=angle', '--enable-unsafe-swiftshader'],
});
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const logs = [];
page.on('console', (m) => logs.push(`[${m.type()}] ${m.text()}`));
page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`));

await page.goto(BASE + path, { waitUntil: 'load' });
await page.waitForTimeout(4500);

const at = process.argv.find((a) => a.startsWith('--at='))?.slice(5);
if (at) {
  await page.evaluate((t) => window.__lb?.lenis?.scrollTo(t, { immediate: true, force: true }), at);
  await page.waitForTimeout(2500);
}

const result = await page.evaluate(expr);
console.log(typeof result === 'string' ? result : JSON.stringify(result, null, 1));
if (logs.length) console.log('--- console ---\n' + logs.join('\n'));
await browser.close();
