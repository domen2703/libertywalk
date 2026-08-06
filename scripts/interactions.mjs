/* =========================================================================
   Behavioural checks: keyboard paths, focus management, filters, accordion,
   form validation, reduced motion and 320px reflow.
       node scripts/interactions.mjs
   ========================================================================= */

import { chromium } from 'playwright';

const BASE = process.env.BASE ?? 'http://localhost:5173';
const results = [];
const check = (name, pass, detail = '') =>
  results.push({ name, pass, detail: pass ? detail : detail || 'failed' });

const browser = await chromium.launch({
  channel: 'chrome',
  args: ['--autoplay-policy=no-user-gesture-required', '--use-gl=angle', '--enable-unsafe-swiftshader'],
});

/* ---- Menu: open, focus move, Escape, focus restore ---------------------- */
{
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await page.goto(BASE + '/', { waitUntil: 'load' });
  await page.waitForTimeout(3500);

  const toggle = page.locator('[data-menu-toggle]');
  await toggle.click();
  await page.waitForTimeout(900);

  check('menu opens', (await toggle.getAttribute('aria-expanded')) === 'true');
  check(
    'menu toggle name flips',
    (await page.locator('[data-menu-toggle] .sr-only').textContent()) === 'Close site index'
  );
  check('menu not inert when open', !(await page.locator('[data-menu]').getAttribute('inert')));

  const focusInMenu = await page.evaluate(() => !!document.activeElement?.closest('[data-menu]'));
  check('focus moves into menu', focusInMenu);

  // Tab should stay inside the overlay.
  for (let i = 0; i < 14; i++) await page.keyboard.press('Tab');
  check(
    'focus is trapped in menu',
    await page.evaluate(() => !!document.activeElement?.closest('[data-menu]'))
  );

  await page.keyboard.press('Escape');
  await page.waitForTimeout(900);
  check('Escape closes menu', (await toggle.getAttribute('aria-expanded')) === 'false');
  check(
    'focus returns to toggle',
    await page.evaluate(() => document.activeElement?.hasAttribute('data-menu-toggle') === true)
  );
  check(
    'closed menu is inert',
    (await page.locator('[data-menu]').getAttribute('inert')) !== null
  );

  /* ---- Hero pause control ---------------------------------------------- */
  const pause = page.locator('[data-hero-pause]');
  const before = await page.evaluate(() => window.__lbHero?.video?.paused);
  await pause.click();
  await page.waitForTimeout(300);
  const after = await page.evaluate(() => window.__lbHero?.video?.paused);
  check('pause control toggles playback', before !== after, `${before} -> ${after}`);
  check('pause control reports state', (await pause.getAttribute('aria-pressed')) === String(after));

  await page.close();
}

/* ---- Filters ------------------------------------------------------------ */
{
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await page.goto(BASE + '/bodykit.html', { waitUntil: 'load' });
  await page.waitForTimeout(3000);

  const total = await page.locator('[data-tags]').count();
  await page.locator('[data-filter="trucks"]').click();
  await page.waitForTimeout(600);

  const visible = await page.locator('[data-tags]:not([hidden])').count();
  check('filter narrows the grid', visible > 0 && visible < total, `${visible}/${total}`);
  check(
    'filter sets aria-pressed',
    (await page.locator('[data-filter="trucks"]').getAttribute('aria-pressed')) === 'true'
  );
  const status = (await page.locator('#catalogue-status').textContent()).trim();
  check('filter announces a count', /\d+ models? shown/.test(status), status);

  await page.locator('[data-filter="all"]').click();
  await page.waitForTimeout(400);
  check(
    'filter resets',
    (await page.locator('[data-tags]:not([hidden])').count()) === total
  );

  /* ---- Accordion -------------------------------------------------------- */
  const t1 = page.locator('[data-acc-trigger]').first();
  const t2 = page.locator('[data-acc-trigger]').nth(1);
  check('first row starts open', (await t1.getAttribute('aria-expanded')) === 'true');

  await t2.click();
  await page.waitForTimeout(700);
  check('opening one closes the other', (await t1.getAttribute('aria-expanded')) === 'false');
  check('second row opened', (await t2.getAttribute('aria-expanded')) === 'true');

  const inertPanels = await page.evaluate(
    () =>
      [...document.querySelectorAll('[data-acc-panel]')].filter(
        (p) =>
          p.hasAttribute('inert') !==
          (p.closest('[data-acc-row]').querySelector('[data-acc-trigger]').getAttribute('aria-expanded') !== 'true')
      ).length
  );
  check('collapsed panels are inert', inertPanels === 0);

  await page.close();
}

/* ---- Form --------------------------------------------------------------- */
{
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await page.goto(BASE + '/contact.html', { waitUntil: 'load' });
  await page.waitForTimeout(3000);

  const submit = page.locator('[data-form] button[type="submit"]');
  check('submit is not disabled up front', !(await submit.isDisabled()));

  await submit.click();
  await page.waitForTimeout(300);

  check(
    'empty submit marks fields invalid',
    (await page.locator('#f-name').getAttribute('aria-invalid')) === 'true'
  );
  check(
    'first invalid field is focused',
    await page.evaluate(() => document.activeElement?.id === 'f-name')
  );
  check('error text is present', (await page.locator('#e-name').textContent()).trim().length > 0);

  await page.fill('#f-name', 'Kato');
  await page.fill('#f-email', 'not-an-email');
  await page.fill('#f-message', 'Interested in an R35 kit.');
  await submit.click();
  await page.waitForTimeout(300);
  check(
    'invalid email is caught',
    (await page.locator('#f-email').getAttribute('aria-invalid')) === 'true'
  );

  await page.fill('#f-email', 'kato@example.com');
  await submit.click();
  await page.waitForTimeout(300);
  const state = await page.locator('[data-form-status]').getAttribute('data-state');
  check('valid submit succeeds', state === 'ok', String(state));

  await page.close();
}

/* ---- Reduced motion ----------------------------------------------------- */
{
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    reducedMotion: 'reduce',
  });
  const page = await context.newPage();
  await page.goto(BASE + '/', { waitUntil: 'load' });
  await page.waitForTimeout(3500);

  check(
    'reduced motion: no custom cursor',
    (await page.locator('.cursor').count()) === 0
  );
  check(
    'reduced motion: hero video held still',
    await page.evaluate(() => window.__lbHero?.video?.paused === true)
  );
  check(
    'reduced motion: rail is not pinned',
    !(await page.evaluate(() => document.querySelector('[data-rail]')?.classList.contains('is-pinned')))
  );
  check(
    'reduced motion: nothing left hidden',
    (await page.evaluate(
      () =>
        [...document.querySelectorAll('[data-reveal]')].filter(
          (el) => getComputedStyle(el).opacity === '0' || getComputedStyle(el).visibility === 'hidden'
        ).length
    )) === 0
  );
  check(
    'reduced motion: counters still show values',
    (await page.locator('[data-count]').first().textContent()).trim() === '29'
  );

  await context.close();
}

/* ---- Reflow at 320px and at 200% zoom ----------------------------------- */
for (const [label, width, zoom] of [
  ['320px', 320, 1],
  ['200% zoom', 640, 2],
]) {
  const context = await browser.newContext({
    viewport: { width, height: 800 },
    deviceScaleFactor: zoom,
  });
  const page = await context.newPage();

  for (const path of ['/', '/bodykit.html', '/contact.html']) {
    await page.goto(BASE + path, { waitUntil: 'load' });
    await page.waitForTimeout(2500);
    const overflow = await page.evaluate(() => {
      const docW = document.documentElement.clientWidth;
      const wide = [];
      document.querySelectorAll('body *').forEach((el) => {
        const r = el.getBoundingClientRect();
        if (r.width === 0) return;
        if (r.right > docW + 2 || r.left < -2) {
          const cs = getComputedStyle(el);
          // Marquees and rails scroll inside their own container by design.
          if (el.closest('[data-marquee], .rail__viewport, .filters__inner, .footer__wordmark')) return;
          if (cs.position === 'fixed' && cs.visibility === 'hidden') return;
          wide.push(`${el.tagName}.${(el.className || '').toString().slice(0, 30)} ${Math.round(r.left)}..${Math.round(r.right)}`);
        }
      });
      return { docW, scrollW: document.documentElement.scrollWidth, wide: [...new Set(wide)].slice(0, 5) };
    });
    check(
      `${label} ${path}: no horizontal overflow`,
      overflow.scrollW <= overflow.docW + 2,
      `scrollW ${overflow.scrollW} vs ${overflow.docW}${overflow.wide.length ? ' — ' + overflow.wide.join(' | ') : ''}`
    );
  }
  await context.close();
}

await browser.close();

const failed = results.filter((r) => !r.pass);
for (const r of results) console.log(`${r.pass ? 'PASS' : 'FAIL'}  ${r.name}${r.detail ? '  — ' + r.detail : ''}`);
console.log(`\n${results.length - failed.length}/${results.length} passed`);
process.exit(failed.length ? 1 : 0);
