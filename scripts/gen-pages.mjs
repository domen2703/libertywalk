/* =========================================================================
   Page generator.

   The chrome (head, nav, index overlay, footer) is identical on every page,
   so it lives here once and gets stamped into each file. Run after changing
   navigation or footer content:

       node scripts/gen-pages.mjs

   Output files are plain, self-contained HTML — edit them directly for
   one-off page content, and re-run this only when the shared chrome changes
   (it will overwrite page bodies from the definitions below).
   ========================================================================= */

import { writeFileSync } from 'node:fs';

const NAV = [
  { href: '/bodykit.html', label: 'Body kits', num: '01' },
  { href: '/stock.html', label: 'Stock cars', num: '02' },
  { href: '/wheels.html', label: 'Wheels', num: '03' },
  { href: '/company.html', label: 'Company', num: '04' },
  { href: '/contact.html', label: 'Contact', num: '05' },
];

const MARK = `<svg viewBox="0 0 32 32" fill="none"><rect width="32" height="32" rx="9" fill="currentColor"/><path d="M11 9v14h10v-3.4h-6.2V9H11Z" fill="#000"/><circle cx="21.2" cy="12.4" r="3.4" fill="#000"/></svg>`;

const current = (href, active) => (href === active ? ' aria-current="page"' : '');

const shell = ({ slug, title, description, active, body, bodyClass = '' }) => `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
    <title>${title}</title>
    <meta name="description" content="${description}" />
    <meta name="theme-color" content="#000000" />
    <link rel="icon" href="/media/lb-mark.svg" type="image/svg+xml" />
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
    <link
      href="https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@62..125,100..900&family=JetBrains+Mono:wght@300;400;500&family=Zen+Kaku+Gothic+New:wght@300;400;500;700;900&display=swap"
      rel="stylesheet"
    />
  </head>

  <body data-page="${slug}"${bodyClass ? ` class="${bodyClass}"` : ''}>
    <a class="skip-link" href="#main">Skip to content</a>

    <header class="nav" data-nav>
      <a class="nav__brand" href="/" aria-label="Liberty Walk — home">
        <span class="nav__mark" aria-hidden="true">${MARK}</span>
        <span class="nav__wordmark">
          <span>LIBERTY WALK</span>
          <span class="nav__x" aria-hidden="true">&times;</span>
          <span class="nav__sub">CREATIONS</span>
        </span>
      </a>

      <nav class="nav__links" aria-label="Primary">
${NAV.slice(0, 4)
  .map((n) => `        <a href="${n.href}"${current(n.href, active)}>${n.label}</a>`)
  .join('\n')}
      </nav>

      <button class="nav__toggle" type="button" data-menu-toggle aria-expanded="false" aria-controls="site-index" data-magnetic="0.2">
        <span class="nav__toggle-label" aria-hidden="true">
          <span class="nav__toggle-word">Index</span>
          <span class="nav__toggle-word nav__toggle-word--alt">Close</span>
        </span>
        <span class="nav__toggle-bars" aria-hidden="true"><i></i><i></i></span>
        <span class="sr-only">Open site index</span>
      </button>
    </header>

    <div class="menu" id="site-index" data-menu aria-hidden="true">
      <div class="menu__panels" aria-hidden="true">
        <span data-menu-panel></span><span data-menu-panel></span>
        <span data-menu-panel></span><span data-menu-panel></span>
      </div>
      <div class="menu__inner shell">
        <p class="eyebrow menu__eyebrow" data-menu-meta><span class="slashes">///</span> Index</p>
        <nav class="menu__nav" aria-label="Site index">
          <ul role="list">
${NAV.map(
  (n) =>
    `            <li><span class="menu__num mono" data-scramble-on-open>${n.num}</span><a href="${n.href}" data-menu-item${current(n.href, active)}>${n.label}</a></li>`
).join('\n')}
          </ul>
        </nav>
        <div class="menu__aside">
          <div class="menu__col" data-menu-meta>
            <h2 class="eyebrow">Elsewhere</h2>
            <ul role="list">
              <li><a href="https://libertywalk.co.jp/" rel="noreferrer noopener" target="_blank">Online store <span aria-hidden="true">↗</span></a></li>
              <li><a href="https://libertywalk.co.jp/" rel="noreferrer noopener" target="_blank">Distributors <span aria-hidden="true">↗</span></a></li>
              <li><a href="https://libertywalk.co.jp/" rel="noreferrer noopener" target="_blank">Recruit <span aria-hidden="true">↗</span></a></li>
            </ul>
          </div>
          <div class="menu__col" data-menu-meta>
            <h2 class="eyebrow">Workshop</h2>
            <p class="mono">1-178 Setogawa-cho<br />Owariasahi, Aichi 488-0023<br />Japan</p>
            <p class="mono menu__time">Nagoya <span data-clock>--:--:--</span></p>
          </div>
        </div>
        <button class="menu__close" type="button" data-menu-close>
          <span aria-hidden="true">Close index</span>
          <span class="sr-only">Close site index</span>
        </button>
      </div>
    </div>

    <main id="main">
${body}
    </main>

    <footer class="footer" aria-labelledby="footer-title">
      <h2 class="sr-only" id="footer-title">Site footer</h2>
      <div class="footer__wordmark" aria-hidden="true"><span class="display display--wide">Liberty Walk</span></div>
      <div class="shell grid12 footer__grid">
        <div class="footer__col">
          <p class="eyebrow">Workshop</p>
          <address class="footer__address">1-178 Setogawa-cho<br />Owariasahi, Aichi 488-0023<br />Japan</address>
          <p class="mono footer__clock">Nagoya <span data-clock>--:--:--</span> JST</p>
          <p class="mono footer__hours">10:00&ndash;19:00 &middot; Closed Mon &amp; Tue</p>
        </div>
        <nav class="footer__col" aria-label="Footer">
          <p class="eyebrow">Catalogue</p>
          <ul role="list">
${NAV.map((n) => `            <li><a href="${n.href}"${current(n.href, active)}>${n.label}</a></li>`).join('\n')}
          </ul>
        </nav>
        <div class="footer__col">
          <p class="eyebrow">Contact</p>
          <ul role="list">
            <li><a href="tel:+81561510001">+81 561 51 0001</a></li>
            <li><a href="mailto:info@libertywalk.co.jp">info@libertywalk.co.jp</a></li>
          </ul>
          <p class="eyebrow footer__social-label">Follow</p>
          <ul class="footer__social" role="list">
            <li><a href="https://libertywalk.co.jp/" target="_blank" rel="noreferrer noopener">Instagram <span aria-hidden="true">↗</span></a></li>
            <li><a href="https://libertywalk.co.jp/" target="_blank" rel="noreferrer noopener">YouTube <span aria-hidden="true">↗</span></a></li>
            <li><a href="https://libertywalk.co.jp/" target="_blank" rel="noreferrer noopener">TikTok <span aria-hidden="true">↗</span></a></li>
          </ul>
        </div>
        <div class="footer__col footer__col--end">
          <div class="barcode" aria-hidden="true"></div>
          <p class="mono footer__legal">
            &copy; <span data-year>2026</span> Liberty Walk Co., Ltd.<br />
            LB Holdings &middot; LB Plannings &middot; LB Factory
          </p>
        </div>
      </div>
    </footer>

    <div class="grain" aria-hidden="true"></div>
    <script type="module" src="/src/js/main.js"></script>
  </body>
</html>
`;

const masthead = ({ index, crumb, title, lede, paper = false }) => `      <header class="masthead${paper ? ' on-paper' : ''}">
        <span class="masthead__index" aria-hidden="true">${index}</span>
        <div class="shell grid12 masthead__grid">
          <nav class="masthead__crumbs eyebrow" aria-label="Breadcrumb">
            <a href="/">Liberty Walk</a>
            <span class="slashes" aria-hidden="true">///</span>
            <span aria-current="page">${crumb}</span>
          </nav>
          <h1 class="masthead__title display" data-reveal="words">${title}</h1>
          <p class="lede masthead__lede" data-reveal="lines">${lede}</p>
        </div>
      </header>`;

const invite = ({ id, title, copy, cta, href }) => `      <section class="invite section on-red" aria-labelledby="${id}">
        <div class="shell invite__grid">
          <h2 class="invite__title display display--wide" id="${id}" data-reveal="words">${title}</h2>
          <div class="invite__body">
            <p class="lede" data-reveal="lines">${copy}</p>
            <a class="btn btn--invert" href="${href}" data-magnetic="0.22" data-cursor="Go">
              <span data-magnetic-inner>${cta}</span>
            </a>
          </div>
        </div>
      </section>`;

/* ========================================================================= */

const stockRow = (i, name, spec, price, state, stateLabel) => `            <li class="stock__row">
              <span class="mono stock__index">${String(i).padStart(2, '0')}</span>
              <h2 class="stock__name">${name}</h2>
              <span class="stock__detail">${spec}</span>
              <span class="stock__detail">${price}</span>
              <span class="stock__status" data-state="${state}"><span class="stock__dot" aria-hidden="true"></span>${stateLabel}</span>
            </li>`;

const STOCK = [
  ['Nissan GT-R R35 LB-Works', 'VR38DETT · 3.8 V6 TT · AWD', 'Ask', 'available', 'Available'],
  ['Lamborghini Huracán LB-Works', 'V10 5.2 · AWD · Full widebody', 'Ask', 'available', 'Available'],
  ['Ferrari 488 LB-Works', 'V8 3.9 TT · Dry carbon kit', 'Ask', 'build', 'In build'],
  ['Toyota Supra A90 LB-Works', 'B58 3.0 · Bolt-on widebody', 'Ask', 'available', 'Available'],
  ['Mercedes-Benz G63 LB-Works', 'M177 4.0 V8 · Boxed arches', 'Ask', 'sold', 'Sold'],
  ['Nissan Silvia S15 Silhouette', 'SR20DET · Riveted arches', 'Ask', 'available', 'Available'],
  ['Lamborghini Countach LB★Nation', 'V12 · Period-correct wing', 'POA', 'sold', 'Sold'],
  ['Mazda RX-7 FD3S Silhouette', '13B-REW · Adjustable wing', 'Ask', 'build', 'In build'],
];

const WHEELS = [
  ['LB&#8209;Works Forged AF', 'Two-piece forged, deep concave', ['19&times;9.5J', '20&times;10.5J', '20&times;12J', '21&times;13J']],
  ['LB&#8209;Silhouette GT', 'Centre-lock look, motorsport dish', ['20&times;10J', '20&times;12.5J', '21&times;13J']],
  ['LB&#8209;Nation Mesh', 'Classic mesh, modern barrel', ['18&times;9J', '19&times;10.5J', '19&times;12J']],
  ['LB&#8209;Stance Five', 'Five-spoke, flat face', ['18&times;8.5J', '19&times;9.5J', '20&times;10.5J']],
  ['LB Trucks Alcoa-style', 'Polished forged, heavy duty', ['22.5&times;9J', '22.5&times;10J']],
  ['LB&#8209;Works Dish 3P', 'Three-piece, stepped lip', ['19&times;11J', '20&times;12J', '21&times;13.5J']],
];

/* ========================================================================= */

const pages = [
  {
    slug: 'stock',
    file: 'stock.html',
    active: '/stock.html',
    title: 'Stock cars — LIBERTY WALK',
    description:
      'Complete Liberty Walk cars available now from the Owariasahi workshop and the Japanese showrooms.',
    body: `${masthead({
      index: '02',
      crumb: 'Stock cars',
      title: 'Stock cars',
      lede: 'Finished builds, ready to register. Every car leaves Owariasahi on its own wheels, fitted and painted in-house.',
    })}

      <section class="catalogue" aria-labelledby="stock-title">
        <div class="shell">
          <h2 class="sr-only" id="stock-title">Current inventory</h2>
          <ul class="stock__list" role="list" data-reveal="grid">
${STOCK.map((s, i) => stockRow(i + 1, ...s)).join('\n')}
          </ul>
          <p class="mono" style="margin-top: var(--sp-6); color: var(--fg-faint)">
            Inventory moves quickly &mdash; confirm availability before travelling.
          </p>
        </div>
      </section>

      <section class="editorial rule-t" aria-labelledby="buying-title">
        <div class="shell grid12 editorial__grid">
          <div class="editorial__head">
            <p class="eyebrow"><span class="slashes">///</span> Buying</p>
            <h2 class="editorial__title display" id="buying-title" data-reveal="words">How it<br />works</h2>
          </div>
          <div class="editorial__body">
            <dl class="spec">
              <div><dt>Viewing</dt><dd>Nagoya HQ, Tokyo, Osaka, Kyoto and Sapporo. Book ahead — the workshop is closed Monday and Tuesday.</dd></div>
              <div><dt>Export</dt><dd>We handle de-registration, marine insurance and shipping documentation for 42 countries.</dd></div>
              <div><dt>Specification</dt><dd>Wheels, ride height, exhaust and paint can all be changed before delivery. Ask before the car is finished.</dd></div>
              <div><dt>Payment</dt><dd>Deposit secures the car. Balance on completion, before it leaves the workshop.</dd></div>
              <div><dt>Warranty</dt><dd>Body kit fitment is warranted for twelve months. Drivetrain follows the donor manufacturer's terms.</dd></div>
            </dl>
          </div>
        </div>
      </section>

${invite({
  id: 'stock-invite',
  title: 'Reserve<br />a car',
  copy: 'Tell us which build you are looking at and where it needs to go. We will come back with a landed cost.',
  cta: 'Enquire',
  href: '/contact.html',
})}`,
  },

  {
    slug: 'wheels',
    file: 'wheels.html',
    active: '/wheels.html',
    title: 'Wheels — LIBERTY WALK',
    description:
      'Forged Liberty Walk wheels sized for widebody fitment: LB-Works Forged AF, LB-Silhouette GT, LB-Nation Mesh and more.',
    body: `${masthead({
      index: '03',
      crumb: 'Wheels',
      title: 'Wheels',
      lede: 'A widebody kit is only half the job. These are sized for the arches we cut — offsets that fill the flare instead of hiding under it.',
    })}

      <section class="catalogue" aria-labelledby="wheels-title">
        <div class="shell">
          <h2 class="sr-only" id="wheels-title">Wheel range</h2>
          <div class="wheels__grid" data-reveal="grid">
${WHEELS.map(
  ([name, desc, sizes]) => `            <article class="wheel" data-reveal-item data-tilt="4">
              <div class="wheel__disc" aria-hidden="true"></div>
              <h3 class="wheel__name">${name}</h3>
              <p class="model__spec">${desc}</p>
              <ul class="wheel__sizes" role="list">
${sizes.map((s) => `                <li>${s}</li>`).join('\n')}
              </ul>
            </article>`
).join('\n')}
          </div>
        </div>
      </section>

      <section class="editorial rule-t" aria-labelledby="fitment-title">
        <div class="shell grid12 editorial__grid">
          <div class="editorial__head">
            <p class="eyebrow"><span class="slashes">///</span> Fitment</p>
            <h2 class="editorial__title display" id="fitment-title" data-reveal="words">Get the<br />offset right</h2>
          </div>
          <div class="editorial__body">
            <p class="lede" data-reveal="lines">
              An over-fender adds width at the arch, not at the hub. The wheel has to
              travel out to meet it, and the only number that does that is offset.
            </p>
            <dl class="spec">
              <div><dt>Front</dt><dd>Typically ET+15 to ET−20 depending on the line. LB-Works sits further out than LB-Stance.</dd></div>
              <div><dt>Rear</dt><dd>Wider barrels, more negative offset. 12J and 13J are normal on the GT lines.</dd></div>
              <div><dt>Tyre</dt><dd>Stretch is a styling choice, not a requirement. We will spec a safe section width for the rim you pick.</dd></div>
              <div><dt>Camber</dt><dd>Arch clearance is set with the kit fitted, on the intended ride height, with the driver's weight accounted for.</dd></div>
              <div><dt>Finish</dt><dd>Any powder or paint colour. Centre caps are machined to match.</dd></div>
            </dl>
          </div>
        </div>
      </section>

${invite({
  id: 'wheels-invite',
  title: 'Spec a<br />set',
  copy: 'Send the chassis, the kit and your target ride height. We will return the offsets and tyre sizes that actually fit.',
  cta: 'Get a spec',
  href: '/contact.html',
})}`,
  },

  {
    slug: 'company',
    file: 'company.html',
    active: '/company.html',
    title: 'Company — LIBERTY WALK',
    description:
      'Liberty Walk was founded in 1996 by Wataru Kato in Owariasahi, Aichi. LibertyWalk, LB Holdings, LB Plannings, LBP and LB Factory.',
    body: `${masthead({
      index: '04',
      crumb: 'Company',
      title: 'Company',
      lede: 'Founded 1996 in Owariasahi, Aichi by Wataru Kato. Five companies, one workshop, one idea about what a car is allowed to look like.',
    })}

      <section class="editorial" aria-labelledby="story-title">
        <div class="shell grid12 editorial__grid">
          <div class="editorial__head">
            <p class="eyebrow"><span class="slashes">///</span> The story</p>
            <h2 class="editorial__title display" id="story-title" data-reveal="words">A grinder<br />and a hunch</h2>
          </div>
          <div class="editorial__body">
            <p class="lede" data-reveal="lines">
              Wataru Kato did not set out to build a brand. He set out to make his own
              cars look the way he thought they should, and kept going until other
              people started asking for the same thing.
            </p>
            <p class="body-copy" data-reveal="lines">
              The early cars were Japanese: Silvias, Skylines, RX-7s, cut and flared in
              a small shop in Aichi. The move that made the name global was applying
              the same nerve to cars nobody dared touch — taking an angle grinder to a
              Lamborghini in 2013 and bolting riveted over-fenders to it.
            </p>
            <p class="body-copy" data-reveal="lines">
              That car divided the internet and settled the question at the same time.
              Since then the language has stayed constant while the canvas has widened:
              Ferrari, McLaren, Mercedes, Ford, and a full line of 25-tonne trucks that
              use exactly the same design vocabulary as the supercars.
            </p>
          </div>
        </div>
      </section>

      <section class="editorial rule-t" aria-labelledby="timeline-title">
        <div class="shell grid12 editorial__grid">
          <div class="editorial__head">
            <p class="eyebrow"><span class="slashes">///</span> Milestones</p>
            <h2 class="editorial__title display" id="timeline-title" data-reveal="words">Three<br />decades</h2>
          </div>
          <div class="editorial__body">
            <dl class="timeline" data-reveal="grid">
              <div data-reveal-item><dt>1996</dt><dd><strong>Liberty Walk opens</strong>Wataru Kato starts trading and modifying cars in Owariasahi, Aichi.</dd></div>
              <div data-reveal-item><dt>2009</dt><dd><strong>LB-Performance begins</strong>The first branded aero parts, aimed at Japanese sports cars.</dd></div>
              <div data-reveal-item><dt>2013</dt><dd><strong>The Lamborghini</strong>Riveted over-fenders on a Murciélago. The build that made the brand global.</dd></div>
              <div data-reveal-item><dt>2016</dt><dd><strong>LB-Silhouette Works</strong>A dedicated line for classic Japanese chassis, built to period race proportions.</dd></div>
              <div data-reveal-item><dt>2019</dt><dd><strong>LB Factory</strong>Dry carbon manufacturing brought fully in-house.</dd></div>
              <div data-reveal-item><dt>2022</dt><dd><strong>LB Trucks</strong>The design language scaled to Fuso, Hino, UD and Isuzu.</dd></div>
              <div data-reveal-item><dt>2024</dt><dd><strong>Formula E</strong>Collaboration with Andretti — the LB language on a car that cannot be cut.</dd></div>
            </dl>
          </div>
        </div>
      </section>

      <section class="editorial rule-t" aria-labelledby="group-title">
        <div class="shell grid12 editorial__grid">
          <div class="editorial__head">
            <p class="eyebrow"><span class="slashes">///</span> The group</p>
            <h2 class="editorial__title display" id="group-title" data-reveal="words">Five<br />companies</h2>
          </div>
          <div class="editorial__body">
            <dl class="spec">
              <div><dt>LibertyWalk</dt><dd>Vehicle sales, inspection, maintenance and custom work.</dd></div>
              <div><dt>LB Holdings</dt><dd>Body kit design and development, parts sales, international events.</dd></div>
              <div><dt>LB Plannings</dt><dd>Original merchandise and event planning.</dd></div>
              <div><dt>LBP</dt><dd>In-house fabrication and custom painting.</dd></div>
              <div><dt>LB Factory</dt><dd>Dry carbon and FRP body kit manufacturing.</dd></div>
            </dl>
          </div>
        </div>
      </section>

      <section class="network section rule-t" aria-labelledby="showroom-title">
        <div class="shell grid12">
          <div class="network__head">
            <p class="eyebrow"><span class="slashes">///</span> Showrooms</p>
            <h2 class="network__title display" id="showroom-title" data-reveal="words">Where to<br />find us</h2>
          </div>
          <ul class="network__list" role="list" data-reveal="grid">
            <li data-reveal-item><span class="mono network__code">HQ</span><span class="network__name">Nagoya</span><span class="mono network__note">Owariasahi, Aichi</span></li>
            <li data-reveal-item><span class="mono network__code">JP</span><span class="network__name">Tokyo</span><span class="mono network__note">Showroom</span></li>
            <li data-reveal-item><span class="mono network__code">JP</span><span class="network__name">Osaka</span><span class="mono network__note">Showroom</span></li>
            <li data-reveal-item><span class="mono network__code">JP</span><span class="network__name">Osaka Drive-In</span><span class="mono network__note">Café &amp; display</span></li>
            <li data-reveal-item><span class="mono network__code">JP</span><span class="network__name">Kyoto</span><span class="mono network__note">Showroom</span></li>
            <li data-reveal-item><span class="mono network__code">JP</span><span class="network__name">Sapporo</span><span class="mono network__note">Showroom</span></li>
            <li data-reveal-item><span class="mono network__code">MY</span><span class="network__name">Malaysia</span><span class="mono network__note">Store</span></li>
          </ul>
        </div>
      </section>

${invite({
  id: 'company-invite',
  title: 'Come to<br />the shop',
  copy: 'The workshop is open 10:00 to 19:00, closed Monday and Tuesday. Call ahead if you are travelling for a specific car.',
  cta: 'Contact us',
  href: '/contact.html',
})}`,
  },

  {
    slug: 'contact',
    file: 'contact.html',
    active: '/contact.html',
    title: 'Contact — LIBERTY WALK',
    description:
      'Contact Liberty Walk in Owariasahi, Aichi. Body kit enquiries, complete car orders, distributor and press requests.',
    body: `${masthead({
      index: '05',
      crumb: 'Contact',
      title: 'Contact',
      lede: 'Kit enquiries, complete car orders, distribution and press. The Nagoya desk answers in Japanese and English.',
    })}

      <section class="catalogue" aria-labelledby="contact-title">
        <div class="shell grid12 contact__grid">
          <h2 class="sr-only" id="contact-title">Send an enquiry</h2>

          <div class="contact__form">
            <form class="form" data-form novalidate>
              <div class="form__row form__row--two">
                <div class="field" data-field="Name">
                  <label for="f-name">Name <span class="req" aria-hidden="true">*</span></label>
                  <input id="f-name" name="name" type="text" autocomplete="name" required aria-describedby="e-name" />
                  <p class="field__error" id="e-name" data-error></p>
                </div>
                <div class="field" data-field="Email">
                  <label for="f-email">Email <span class="req" aria-hidden="true">*</span></label>
                  <input id="f-email" name="email" type="email" autocomplete="email" required aria-describedby="e-email" />
                  <p class="field__error" id="e-email" data-error></p>
                </div>
              </div>

              <div class="form__row form__row--two">
                <div class="field" data-field="Country">
                  <label for="f-country">Country</label>
                  <input id="f-country" name="country" type="text" autocomplete="country-name" aria-describedby="e-country" />
                  <p class="field__error" id="e-country" data-error></p>
                </div>
                <div class="field" data-field="Subject">
                  <label for="f-subject">Subject</label>
                  <select id="f-subject" name="subject" aria-describedby="e-subject">
                    <option>Body kit enquiry</option>
                    <option>Complete car</option>
                    <option>Wheels</option>
                    <option>Distribution</option>
                    <option>Press</option>
                  </select>
                  <p class="field__error" id="e-subject" data-error></p>
                </div>
              </div>

              <div class="field" data-field="Chassis">
                <label for="f-chassis">Chassis</label>
                <input id="f-chassis" name="chassis" type="text" placeholder="e.g. Nissan GT-R R35, 2017" aria-describedby="e-chassis" />
                <p class="field__error" id="e-chassis" data-error></p>
              </div>

              <div class="field" data-field="Message">
                <label for="f-message">Message <span class="req" aria-hidden="true">*</span></label>
                <textarea id="f-message" name="message" required aria-describedby="e-message"></textarea>
                <p class="field__error" id="e-message" data-error></p>
              </div>

              <button class="btn" type="submit" data-magnetic="0.18"><span data-magnetic-inner>Send enquiry</span></button>
              <p class="form__status" data-form-status role="status" aria-live="polite"></p>
            </form>
          </div>

          <!-- A layout column, not a complementary landmark — <aside> here
               would nest a second landmark inside <main>. -->
          <div class="contact__aside">
            <div class="contact__block">
              <p class="eyebrow"><span class="slashes">///</span> Workshop</p>
              <address>
                1-178 Setogawa-cho<br />
                Owariasahi, Aichi 488-0023<br />
                Japan
              </address>
            </div>
            <div class="contact__block">
              <p class="eyebrow">Direct</p>
              <p><a href="tel:+81561510001">+81 561 51 0001</a></p>
              <p><a href="mailto:info@libertywalk.co.jp">info@libertywalk.co.jp</a></p>
              <p class="mono" style="color: var(--fg-faint)">Fax +81 561 51 0002</p>
            </div>
            <div class="contact__block">
              <p class="eyebrow">Opening hours</p>
              <p class="mono">10:00 &ndash; 19:00 JST</p>
              <p class="mono" style="color: var(--fg-faint)">Closed Monday &amp; Tuesday</p>
              <p class="mono" style="color: var(--red)">Nagoya now <span data-clock>--:--:--</span></p>
            </div>
            <div class="contact__block">
              <p class="eyebrow">Distributors</p>
              <p class="body-copy">
                USA, Australia, Philippines, Thailand, Canada, Mexico and China are
                served by official regional partners. Tell us your country and we will
                route the enquiry.
              </p>
            </div>
            <div class="barcode" aria-hidden="true"></div>
          </div>
        </div>
      </section>`,
  },
];

for (const page of pages) {
  writeFileSync(page.file, shell(page));
  console.log('wrote', page.file);
}
