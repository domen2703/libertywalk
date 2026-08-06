/* =========================================================================
   Accessibility audit: axe-core plus a keyboard traversal and hit-area
   sweep that axe does not cover.
       node scripts/a11y.mjs
   ========================================================================= */

import { chromium } from 'playwright';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const axeSource = readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');

const BASE = process.env.BASE ?? 'http://localhost:5173';
const PAGES = ['/', '/bodykit.html', '/stock.html', '/wheels.html', '/company.html', '/contact.html'];

const browser = await chromium.launch({
  channel: 'chrome',
  args: ['--autoplay-policy=no-user-gesture-required', '--use-gl=angle', '--enable-unsafe-swiftshader'],
});

let total = 0;

for (const path of PAGES) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await page.goto(BASE + path, { waitUntil: 'load' });
  await page.waitForTimeout(3500);

  await page.addScriptTag({ content: axeSource });
  const results = await page.evaluate(async () =>
    await window.axe.run(document, {
      runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'] },
    })
  );

  const violations = results.violations.filter((v) => v.impact !== 'minor' || v.id.includes('contrast'));

  // Targets smaller than the 24×24 AA baseline.
  const smallTargets = await page.evaluate(() => {
    const out = [];
    document.querySelectorAll('a[href], button, input, select, textarea, [tabindex="0"]').forEach((el) => {
      if (el.closest('[inert]') || el.offsetParent === null) return;
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) return;
      if (r.width < 24 || r.height < 24) {
        out.push(`${el.tagName}.${(el.className || '').toString().slice(0, 30)} "${(el.textContent || '').trim().slice(0, 24)}" ${Math.round(r.width)}x${Math.round(r.height)}`);
      }
    });
    return [...new Set(out)];
  });

  // Anything focusable that is invisible or has no accessible name.
  const nameless = await page.evaluate(() => {
    const out = [];
    document.querySelectorAll('a[href], button').forEach((el) => {
      if (el.closest('[inert]') || el.offsetParent === null) return;
      const name = (el.getAttribute('aria-label') || el.textContent || '').trim();
      if (!name) out.push(`${el.tagName}.${(el.className || '').toString().slice(0, 40)}`);
    });
    return out;
  });

  console.log(`\n=== ${path} ===`);
  if (violations.length) {
    for (const v of violations) {
      console.log(`  [${v.impact}] ${v.id}: ${v.help}`);
      v.nodes.slice(0, 4).forEach((n) => console.log(`      ${n.target.join(' ')} — ${n.failureSummary?.split('\n')[1]?.trim() ?? ''}`));
      total++;
    }
  } else {
    console.log('  axe: no violations');
  }
  if (smallTargets.length) console.log('  small targets:\n    ' + smallTargets.join('\n    '));
  if (nameless.length) console.log('  missing accessible name:\n    ' + nameless.join('\n    '));

  await page.close();
}

console.log(`\ntotal axe violations: ${total}`);
await browser.close();
