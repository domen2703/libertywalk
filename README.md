# LIBERTY WALK

A brand site for Liberty Walk — widebody design from Owariasahi, Aichi.
Vite multi-page static build, vanilla ES modules, WebGL via Three.js,
scroll via Lenis + GSAP ScrollTrigger.

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # -> dist/
npm run preview
```

## Pages

| File | Route | Notes |
| --- | --- | --- |
| `index.html` | `/` | Hero, LB lines rail, record, Andretti feature, network |
| `bodykit.html` | `/bodykit.html` | Filterable catalogue + process disclosures |
| `stock.html` | `/stock.html` | Inventory list, buying terms |
| `wheels.html` | `/wheels.html` | Wheel range, fitment notes |
| `company.html` | `/company.html` | Story, timeline, group companies, showrooms |
| `contact.html` | `/contact.html` | Enquiry form with inline validation |

Every `.html` at the repo root is picked up automatically as a build entry
(`vite.config.js`), so adding a page needs no config change.

### Shared chrome

The nav, full-screen index and footer are identical across pages and are
stamped in from `scripts/gen-pages.mjs`. After changing navigation or footer
content, run:

```bash
node scripts/gen-pages.mjs
```

It rewrites `stock`, `wheels`, `company` and `contact`. `index.html` and
`bodykit.html` are maintained by hand — mirror chrome changes into them.

## Design system

`src/styles/tokens.css` is the single source of truth.

- **Palette** — `#F20505` accent, `#000000` ground, `#FFE8D4` paper. Section
  context classes `.on-paper` and `.on-red` re-point the foreground ramp so
  components work on any ground without variant classes.
- **Text tiers** — `--fg`, `--fg-mute`, `--fg-faint` all clear 4.5:1 on the
  dark grounds. `--fg-ghost` is for hairlines and placeholders only, never
  body copy.
- **Type** — Archivo (variable width/weight) for display, Zen Kaku Gothic New
  for body, JetBrains Mono for labels and codes. Fluid steps `--step--2`
  through `--step-7` bottom out low enough to survive a 320px viewport.
- **Motion** — custom easing curves (`--ease-out`, `--ease-in-out`,
  `--ease-drawer`, `--ease-swift`); the CSS built-ins are too weak to read as
  intentional.

## Architecture

```
src/js/
  main.js              entry: boots everything, lazy-loads the GL layer
  core/
    util.js            Spring (Apple response/damping), frame bus, math
    scroll.js          Lenis on GSAP's ticker + ScrollTrigger sync
    reveal.js          declarative data-reveal choreography, scramble text
    cursor.js          spring-trailed pointer, magnetic elements
    boot.js            preloader and between-page curtain
  gl/
    index.js           lazy chunk boundary
    HeroGL.js          brand film as a graded video texture
    MediaGL.js         DOM-synced planes for the LB lines rail
    frames.js          pulls stills out of the film for the rail cards
    shaders/           GLSL, imported with Vite's ?raw
  ui/
    nav.js             sticky bar, full index overlay, marquee
    rail.js            pinned horizontal rail
    bits.js            filters, disclosures, form, clock, tilt
```

**One clock.** Lenis is driven by `gsap.ticker`, and everything else
(springs, WebGL, marquee, scramble) subscribes to the `ticker` bus in
`core/util.js`, which is itself a `gsap.ticker` subscriber. A second
`requestAnimationFrame` loop would sample time independently and drift a
frame under load.

**WebGL is optional.** `HeroGL` falls back to a CSS-graded `<video>` when
WebGL is unavailable, and `MediaGL` leaves the CSS stand-in in place. The GL
chunk is loaded dynamically, so Three.js never blocks first paint (critical
path ≈ 64 kB gzipped; the GL chunk ≈ 122 kB).

**No photography.** The rail cards are real frames extracted from
`public/media/hero.mp4` at load, drawn to canvases and uploaded as textures.
If extraction fails, the shader draws a procedural fallback. To use real
photos instead, set `background-image` on `[data-gl-media]` and drop the
`data-gl-host` attribute from the rail.

## Reveal system

Put an attribute on an element and it gets the right entrance:

| Attribute | Behaviour |
| --- | --- |
| `data-reveal="lines"` | Split into lines, each rising out of an overflow mask |
| `data-reveal="words"` | Word stagger with a blur-in |
| `data-reveal="clip"` | `clip-path` wipe with a counter-scaled `[data-reveal-inner]` |
| `data-reveal="grid"` | Staggers `[data-reveal-item]` children |
| `data-reveal="fade"` / `"rule"` | Fade-up / hairline scale |
| `data-parallax="0.2"` | Scrubbed parallax within `[data-parallax-scope]` |
| `data-count="29"` | Counts up on first view |
| `data-scramble` | Mono label resolves out of noise, once |
| `data-magnetic="0.3"` | Leans toward the pointer, springs home |
| `data-tilt="5"` | Degrees of 3D tilt on hover |
| `data-cursor="View"` | Label shown inside the cursor ring |

Line splitting and ScrollTrigger both run **after** `document.fonts.ready` —
measuring earlier bakes fallback-font line breaks into the markup.

## Accessibility

- Keyboard: full traversal, focus trapped in the index overlay and restored
  to its trigger, Escape closes. Focusing a card in the pinned rail scrolls
  the page so it is actually visible.
- The looping hero film has a pause control (WCAG 2.2.2). Under
  `prefers-reduced-motion` it holds a single frame, the rail stops pinning,
  the custom cursor is not created, and reveals resolve to their end state.
- Collapsed disclosure panels are `inert`, so a zero-height panel is not in
  the tab order or the accessibility tree.
- Contrast: all text tiers clear 4.5:1. Cream on brand red is 3.7:1 — used
  only at display sizes, where 3:1 applies; small controls on red use ink.
- Verified at 320px and 200% zoom with no horizontal overflow.

Two `axe` contrast flags remain by design: the giant ghost page number and
the footer wordmark. Both are `aria-hidden` decoration whose information is
present as real text elsewhere on the page — WCAG 1.4.3 exempts pure
decoration.

## Checks

```bash
node scripts/a11y.mjs           # axe-core + hit areas + accessible names
node scripts/interactions.mjs   # keyboard, forms, filters, reduced motion, reflow
node scripts/shots.mjs / --at=0,#lines --w=1440   # screenshots to a temp dir
node scripts/probe.mjs / "document.title"          # evaluate against a live page
```

All run against `npm run dev` on port 5173 and drive the installed Chrome.
