# condition-gym

Hosted assets for the Condition Gym Webflow site (Barba + Lenis + Osmo container fade).

## Webflow

### Project settings → Custom code → Head

```html
<link rel="stylesheet" href="https://unpkg.com/lenis@1.3.17/dist/lenis.css">
<link rel="stylesheet" href="https://outofbounds-studio.github.io/condition-gym/condition.css">
```

### Project settings → Custom code → Footer

`ScrollTrigger` must load after `gsap.min.js` and **before** `condition.js`.

```html
<script src="https://cdn.jsdelivr.net/npm/@barba/core@2.10.3/dist/barba.umd.min.js"></script>
<script src="https://cdn.jsdelivr.net/npm/lenis@1.3.17/dist/lenis.min.js"></script>
<script src="https://cdn.jsdelivr.net/npm/gsap@3.15/dist/gsap.min.js"></script>
<script src="https://cdn.jsdelivr.net/npm/gsap@3.15/dist/ScrollTrigger.min.js"></script>
<script src="https://cdn.jsdelivr.net/npm/gsap@3.15/dist/CustomEase.min.js"></script>
<script src="https://cdn.jsdelivr.net/npm/gsap@3.15/dist/Observer.min.js"></script>
<script src="https://cdn.jsdelivr.net/npm/gsap@3.15/dist/SplitText.min.js"></script>
<script src="https://player.vimeo.com/api/player.js"></script>
<script src="https://unpkg.com/smooothy"></script>
<script src="https://outofbounds-studio.github.io/condition-gym/condition.js"></script>
```

Smooth scroll uses [Osmo Lenis Smooth Scroll Setup](https://www.osmo.supply/resource/lenis-smooth-scroll-setup) as-is: `new Lenis()` (defaults: lerp `0.1`, wheelMultiplier `1`, no duration) plus the GSAP ScrollTrigger ticker (`lenis.on('scroll', ScrollTrigger.update)`, `gsap.ticker` raf, `lagSmoothing(0)`). Nested overflow uses `[data-lenis-prevent]`. `condition.js` inits once, then `resize()` / `start()` on Barba enter. Keep `lenis@1.3.17` already in this head/footer (Osmo’s page still pins 1.2.3 — do not change the CDN). `lenis.css` stays on the CDN; nothing extra in `condition.css`. SplitText still loads after Lenis, so the PR #8 `animate.advance` repair stays.

### Body markup

`data-barba="wrapper"` on `body`. Persistent nav lives outside `main` (sibling of the Barba container). Page changes fade **only** `main[data-barba=container]`: outgoing content fades out, then incoming fades in. Nav (and footer) stay on screen. Nav links keep `data-barba-update`.

```html
<body data-barba="wrapper">
  <!-- nav (persistent) -->

  <main data-barba="container" data-barba-namespace="home">
    <!-- page content -->
  </main>
</body>
```

Do not rename `data-barba-*` attributes. Inner pages duplicated from **Blank inner** keep `data-barba-namespace="page"`. Unique namespaces are not required. If the attribute is missing, `condition.js` sets `page`.

Home has no form, so Webflow does not load the forms handler or Cloudflare Turnstile on first paint. After a Barba enter onto Coaches, Services, Manchester, a coach CMS profile, or any extra form page, `condition.js` copies `data-wf-page`, loads Turnstile if it is missing, then re-inits **forms and Turnstile**. Direct load of a form page is unchanged. Keep the fade. Do not drop Barba.

The fade is the [Osmo Barba boilerplate](https://www.osmo.supply/resource/shutter-page-transition) default (leave `0.4s`, then enter `0.6s`, ease `osmo` `0.625, 0.05, 0, 1`). Do not slow past those. Incoming pages always start at the top, but **scroll is not reset until the outgoing container has faded out** (`startEnter`). Do not `window.scrollTo` / `lenis.scrollTo` at leave t=0 — that snaps the old page into view. Lenis is stopped for the transition; the incoming container is `position: fixed; top: 0; autoAlpha: 0` until leave finishes, then it is parked back in flow (still hidden) so the persistent footer cannot jump to the top. First load (`once`) does not fade — that would hide content and flash. Footer is outside the container (like nav); it is held hidden only for the leave/enter gap, not faded as a designed motion. Nav stays.

Designer may still have leftover `.transition` / `[data-transition-wrap]` shutter markup outside `main`. GitHub CSS/JS hide and empty it so it cannot cover the page. Removing that wrap in Designer is optional (Publish); a hard-refresh of CSS/JS is enough for the fade.

Persistent navbar (Webflow component **Navbar**) is a sibling of `main[data-barba=container]`, outside the Barba container. Links use `data-barba-update`. Condensed width is a CSS custom property:

| Token | Default | What it does |
| --- | --- | --- |
| `--nav-condensed-max` | `1320px` | Max width of the glass bar after scroll (The Gym overlay) |
| `--nav-gutter` | `40px` | Desktop inset at rest |
| `--nav-gutter-mobile` | `18px` | Tablet inset (content) |
| `--nav-gutter-phone` | `12px` | Mobile nav inset (≤991) |
| `--nav-progress` | `0–1` | Driven by GSAP ScrollTrigger on **desktop 1280+** only; do not set by hand |

To tweak the 1320px condensed width: change `--nav-condensed-max` in `condition.css` `:root` (or a Designer embed). Motion is Osmo-style ScrollTrigger (`condition-nav-condense`); Barba does not re-bind it.

Page links (`.nav_link`) use [Osmo CSS character stagger](https://www.osmo.supply/resource/button-with-css-character-stagger) on hover. Overflow is clipped on `.nav_link` (inner `data-nav-link-chars` mask is one line). `condition.js` splits characters once; do not add that attribute in Designer. Current page stays teal (`w--current` / `aria-current`). Visited page links stay **bone** (desktop + burger) — `html body a:visited { color: inherit }` is body ink and must not win. Footer `.footer_link` uses the same bone-visited + teal-current + stagger. Footer credits (`a.footer_credits-item`, not `.is-score`) do too — Privacy / Cookies already had `data-barba-update`; Terms / Member policies did not, so visited fell through to ink/black. Current credits link stays teal.

Barba fades only `main`. Webflow Body (All Pages) is still tag `background-color: #fff`. Class `.body` on `<body>` is the 18px copy class and does paint ink on the element, but **html** stays the browser default. The leave/enter gap (main at autoAlpha 0, footer held) is html — GitHub paints `html, body` ink `#0B0C0C`. Do not add `.body` on html.

**Two menus, one persistent Navbar.** Leeds: The Gym · Classes · Coaches · Memberships · Services · Getting Here · Join now · Book a class. Manchester (`/manchester` and any `/manchester/…` route): Overview · Membership · Classes · Find us · **Enquire** — in-page anchors on that page, not Leeds Dock URLs. No Join / Book / Clubwise in the Manchester header. Designer marks each `.nav_links` / `.nav_actions` with `data-nav-menu="leeds"|manchester`. `condition.js` swaps them with `html[data-site-location]` on first load and Barba enter (same as the location pill and footer address). Burger stagger only counts the visible menu. Hash clicks stay on the page (Barba does not fade). Jamie Publishes Designer; GitHub will inject the Manchester groups if they are not in the HTML yet.

Footer gym address is location-aware: Leeds copy on Leeds pages, Bonded Warehouse on `/manchester`. `condition.js` sets `html[data-site-location]`; Designer marks the two `.footer_copy` blocks with `data-footer-location="leeds"|manchester`. Registered office stays Manchester on every page. Instagram labels are `@conditionleedsdock` / `@conditionmanchester`. Privacy / cookies / ratings share the registered-office left edge (do not pin them to columns 6–12).

Leeds (`.nav_location`) is a Condition Outline pill (Hairline `--hairline` stroke, Surface raised `--surface-raised` fill, 999 radius, bone type, chevron inside) — not a filled glass blob and not a CTA. Opens on **click/tap**, not hover. Closes on outside click, Escape, or choosing a city. Chevron uses the [Osmo basic nav](https://www.osmo.supply/resource/basic-navigation-bar-setup) 180° rotate (`0.4s` osmo ease). Label is Manchester on `/manchester`, Leeds on every other page. Same character stagger as `.nav_link`; no underline. List items are real `<a>`s. List stays Condition glass.

**Burger under 1280px.** Desktop links stay in the glass pill at 1280+. Below that, `[data-nav-toggle]` **extends the glass pill downward** (same width, same glass) so the links are revealed as the bar gets taller — [Osmo Centered Scaling Navigation Bar](https://www.osmo.supply/resource/centered-scaling-navigation-bar) height-reveal on Condition chrome, not a scale-from-centre card on top. Logo, location toggle, and burger stay put (row 1 is `min-content`; only `.nav_collapse` animates `0fr→1fr`). Burger radius is **6px**, not a circle. Scroll-condense (1320) is **desktop 1280+ only**; burger/mobile stay full width. Location toggle is **9px** with more gap from the wordmark. Mobile wordmark is **21px** tall (desktop 22px). `data-navigation-status`, `data-navigation-toggle`, `[data-navigation-item]` stagger `index * 0.05s`, Osmo ease `0.6s`, ESC, Lenis stop/start. Location pill stays in the header row so tap still works. Focus trap, `aria-expanded`, `inert` when closed. No extra H1.

`a`, `tel:`, `mailto:`, and `sms:` inherit Condition bone/ink with no UA underline. `/classes` Events (`.events_grid`) stack to one column at **991**. Leftover shutter markup is `display: none` so it cannot leak a black cover.

CTA buttons (`button is-teal`, `button is-outline`, `button is-outline is-on-ink`) use [Osmo Button 038](https://www.osmo.supply/button-pack/button-038) motion (bg scale + character stagger) with Condition Teal/Outline chrome. The host border is zeroed once 038 is bound so the hairline does not sit still: Teal fill lives on `[data-button-038-bg]` and covers the Outline hairline as it scales; Outline stroke is Base `--outline` on that same bg so it scales with the fill. JS binds them (`data-button-038`); no Designer structure required. Re-inits on Barba enter without double-binding the persistent nav CTAs.

Home hero video uses [Osmo Vimeo Background Video BASIC](https://www.osmo.supply/resource/vimeo-background-video) (no play/pause). Markup: `.vimeo-bg[data-vimeo-bg-init][data-vimeo-video-id][data-vimeo-update-size=true]` plus a Figma still `.vimeo-bg__placeholder`. `condition.js` cover-crops the iframe and re-inits on Barba enter. `prefers-reduced-motion: reduce` keeps the still and does not load the player. Do not paste the Osmo clone into Webflow.

Manchester `/manchester` uses the same BASIC player (no play/pause). Clip `https://vimeo.com/1259141005` (`data-vimeo-video-id=1259141005`). Designer should copy the Home `.vimeo-bg` tree into `.hero_media` and keep the Manchester still as `.vimeo-bg__placeholder`. Until that lands, `condition.js` injects the tree on first load and Barba enter, hides extra hero CTAs so only **Enquire** remains, and leaves copy at the bottom. Home clip `1254510058` is unchanged.

Home **The room** quote uses [Osmo Line Reveal Testimonials](https://www.osmo.supply/resource/line-reveal-testimonials) for the **text** animation only. One slide (`data-autoplay="false"`), no prev/next. Quote copy is a `<blockquote class="quote is-on-ink is-feature">` (not an H1). Teal stars are `[data-testimonial-img]` and use the resource’s circular clip-path, staggered per star. `SplitText` must load after `gsap.min.js` and **before** `condition.js`. Re-inits on Barba enter. Reduced motion skips the line/star reveal. The Quote symbol is pasteable; do not restyle its classes.

Home **reviews** reuse the same line-reveal with five slides (`data-autoplay="true"`). `playIntro()` runs when the wrap enters view (not only for a single slide). Prev/next match [Osmo Line Reveal Testimonials](https://www.osmo.supply/resource/line-reveal-testimonials): real `<button type="button" data-prev>` / `data-next` (or `href="#"`). Never `href="#what-members-say"` or any section-id hash — that pins the kicker to the top even if `preventDefault` runs. `id="what-members-say"` stays on the kicker for `aria-labelledby` only. JS also strips `href` on those controls. `[data-current]` (the `1 / 5` number) updates at the start of `goTo`, while the incoming quote still line-reveals — Osmo waits until `onComplete`.

Sitewide **Elements Reveal on Scroll** uses [Osmo Elements Reveal on Scroll](https://www.osmo.supply/resource/elements-reveal-on-scroll) as-is. Put `data-reveal-group` on each section group in Designer (not a GitHub clone). Defaults: `2em`, stagger `100` ms, start `top 80%`, once. Home **hero video is skipped** (`[data-vimeo-bg-init]`) — other `.is-hero` sections (Classes centred type) still reveal. Home **The room** plus coach, sessions, memberships, reviews, and CTA carry the attr. Nested columns/grids use `data-reveal-group-nested`. `condition.js` re-inits on Barba enter and respects `prefers-reduced-motion`. Do not paste the Osmo clone into Webflow.

Sitewide **inner-hero headings** use [Osmo Masked Text Reveal](https://www.osmo.supply/resource/masked-text-reveal) (`[data-split=heading]`). Inner heroes (Gym, Classes, Coaches, Memberships, Services, Getting Here, Manchester) play **on load**, as soon as the Barba fade finishes — first load (`once` after `pageReady`) and Barba `afterEnter`. They do **not** wait for scroll. Home hero (`.h1.is-home` / `[data-vimeo-bg-init]`) is skipped. Other `data-split` headings still use ScrollTrigger `clamp(top 80%)`. CSS hides `[data-split=heading]` until JS (`autoAlpha`). Line masks use [Osmo Solve Cut-off Letters](https://www.osmo.supply/resource/solve-cut-off-letters-split-text) (`.line-mask` `padding-bottom: 0.1em` / `margin-bottom: -0.1em`) so descenders are not clipped. Nested `span.hero_lead` inside the H1 splits as its own line. Reduced motion shows the heading with no split. Do not paste the Osmo clones into Webflow.

The Gym **Zone by zone** mixes [Osmo Stacking Cards 3D (CSS)](https://www.osmo.supply/resource/stacking-cards-3d-css) and [Osmo Scroll Ruler](https://www.osmo.supply/resource/scroll-ruler) as-is. Stack motion is CSS (`view-timeline`, sticky, `card-stack-away`). Fill mode is `both` (Osmo demo uses `forwards`) so the named timeline seeks backwards when scrolling up. The ruler is index chrome on that stack (`[data-scroll-ruler-init][data-scroll-ruler-parts="[data-scroll-ruler-name]"]`); parts are queried inside the section so the gallery (Smooothy) never shares this motion. Stops use each card's layout top (not sticky visual Y) so **Treatment** is the last label (Figma). The playhead follows the pin line (`--stack-top`) so the current tick sits on a fully on-screen card; label/tick clicks jump to that same pin, up as well as down. `condition.js` inits the ruler on Barba enter and tears it down on leave. Label clicks `preventDefault` because Designer stores the Osmo blueprint as a Link (`href="#"`), not a `<button>`. Condition chrome (ink/bone/teal, 22px cards, Archivo + DM Mono) lives in Designer. Do not paste the Osmo clones into Webflow.

The Gym **Inside the gym** gallery uses [Osmo Parallax Image Slider (Smooothy)](https://www.osmo.supply/resource/parallax-image-slider-smooothy) as-is. `smooothy` must load **before** `condition.js` (Osmo: `https://unpkg.com/smooothy`). Markup: `[data-parallax-init][data-lenis-prevent]` around a Collection List whose **list** (`w-dyn-items`) is `[data-parallax-slider][data-parallax-infinite=true][data-parallax-amount=10][data-parallax-snap=false]`. Collection Items are the slides — do not wrap a Collection List inside a static track (that extra wrapper breaks `wrapper.children`). The **group is a sibling of `.container`**, not inside the 1440 gutter, so tiles enter and leave off-screen (Osmo full-width track). Caption sits outside `[data-parallax-inner]` so it does not parallax. Osmo ships **six** slides in HTML; Smooothy infinite teleports the same nodes at `n/2` (no DOM clones). A 3-item CMS list wraps on-screen (empty far slot, then a pop-in). `condition.js` clones CMS slides after render (resolved `img` src, not empty srcset) so the track matches Osmo before `new Smooothy`. `destroy()` removes those copies on Barba leave. Condition chrome (22px tiles, DM Mono caption plate) lives in Designer. Do not paste the Osmo clone into Webflow. Rickie adds/edits slides in the **Gym gallery** CMS collection.

Classes **The work we do** types slider uses [Osmo Parallax Image Gallery with Thumbnails](https://www.osmo.supply/resource/parallax-image-gallery-with-thumbnails) as-is. `Observer.min.js` must load after `gsap.min.js` / `CustomEase.min.js` and **before** `condition.js`. Markup: `[data-slideshow="wrap"]` around two **Class types** Collection Lists (same order) — items are `[data-slideshow="slide"]` and `[data-slideshow="thumb"]`, photo is `[data-slideshow="parallax"]`. The wrap is a **sibling of `.container`**. Wrap, stage, and list are `overflow: hidden` (Osmo list clip). The track starts at the left gutter and runs to the page edge; the current slide is 84% of that track. **Right peek only:** slides live on one track (`current | 12px gap | peek | next-peek` off-canvas right). The peek is already in the track and **translates with** the current slide — it does not pop in after the wipe. Outgoing exits left and is clipped. Nothing parks on the left. Controls are autoplay (~4.5s), click-to-grab (Observer `touch,pointer` `onLeft`/`onRight`), and thumbnail clicks. **No wheel / scroll control** — that fought Lenis. Wipe ease is `slideshow-wipe`. First slide is visible on first paint (`:first-child` + eager CMS `loading`). Not Smooothy. Not radial. Condition chrome (22px tiles, labelled thumbs below, teal selected) lives in Designer + `condition.css`. `condition.js` inits on Barba enter and `destroy()`s on leave. Do not paste the Osmo clone into Webflow. Rickie adds/edits types in the **Class types** CMS collection.

## Typography & scaling (Osmo)

`condition.css` includes [Osmo browser font smoothing](https://www.osmo.supply/resource/browser-font-smoothing) on `html, body` (`-webkit-font-smoothing: antialiased`; `-moz-osx-font-smoothing: grayscale`). Same rule sets ink `#0B0C0C` on `html, body` so the Barba fade gap is not white.

`condition.css` includes the [Osmo scaling system](https://www.osmo.supply/resource/scaling-system): `--size-unit: 16`, `--size-container`, `--size-font: calc(var(--size-container) / (var(--size-container-ideal) / var(--size-unit)))`, and `body { font-size: var(--size-font) !important }` so Webflow Body (All Pages) 18px cannot win. Artboards **1440px desktop** / **390px mobile**. Container scaling stops at **992px / 768px / 480px** (991px / 767px / 479px max-width queries).

**Headings** — `em` on Webflow classes (Style panel), not GitHub: `h1 is-home` **6em**, `h1` **4.5em**, `h2` **3.25em**; ≤767px **2.75em** / **2em**. That is 96 / 72 / 52px at 1440 when body is `--size-font`.

**Body copy** — class `.body`: Archivo Light **18px**, line-height 1.5. Copy does **not** scale. Do not put `var(--size-font)` on `.body`.

**Buttons, gutters, nav** — use **fixed px** (e.g. 18px mobile gutter, 40px desktop gutter). Do not scale buttons or 40/18 padding with `--size-font`.

### Design tokens (`:root`)

| Token | Value |
| --- | --- |
| `--color-ink` | `#0B0C0C` |
| `--color-bone` | `#F4F2EE` |
| `--color-teal` | `#6CC8C0` |
| `--font-body` | Archivo, sans-serif |
| `--font-mono` | `"DM Mono", monospace` |