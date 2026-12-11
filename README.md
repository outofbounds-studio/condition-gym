# condition-gym

Hosted assets for the Condition Gym Webflow site (Barba + Lenis + Osmo shutter transition).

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
<script src="https://player.vimeo.com/api/player.js"></script>
<script src="https://outofbounds-studio.github.io/condition-gym/condition.js"></script>
```

### Body markup

`data-barba="wrapper"` on `body`. Persistent nav lives outside `main`. Shutter transition sits outside `main`, before the swapping container:

```html
<body data-barba="wrapper">
  <!-- nav (persistent) -->

  <div data-transition-wrap class="transition">
    <div data-transition-panel class="transition__panel">
      <div data-transition-shutter class="transition__shutter"></div>
    </div>
  </div>

  <main data-barba="container" data-barba-namespace="home">
    <!-- page content -->
  </main>
</body>
```

Do not rename `data-transition-*` or `data-barba-*` attributes.

Persistent navbar (Webflow component **Navbar**) is a sibling of `main[data-barba=container]`, outside the Barba container. Links use `data-barba-update`. Condensed width is a CSS custom property:

| Token | Default | What it does |
| --- | --- | --- |
| `--nav-condensed-max` | `1320px` | Max width of the glass bar after scroll (The Gym overlay) |
| `--nav-gutter` | `40px` | Desktop inset at rest |
| `--nav-gutter-mobile` | `18px` | Mobile inset |
| `--nav-progress` | `0–1` | Driven by GSAP ScrollTrigger; do not set by hand |

To tweak the 1320px condensed width: change `--nav-condensed-max` in `condition.css` `:root` (or a Designer embed). Motion is Osmo-style ScrollTrigger (`condition-nav-condense`); Barba does not re-bind it.

Page links (`.nav_link` — The Gym, Classes, Coaches, Memberships, Services, Getting Here) use [Osmo CSS character stagger](https://www.osmo.supply/resource/button-with-css-character-stagger) on hover. Overflow is clipped on `.nav_link` (inner `data-nav-link-chars` mask is one line). `condition.js` splits characters once; do not add that attribute in Designer. Current page stays teal (`w--current` / `aria-current`).

Leeds (`.nav_location`) is a Condition Outline pill (Hairline `--hairline` stroke, Surface raised `--surface-raised` fill, 999 radius, bone type, chevron inside) — not a filled glass blob and not a CTA. Opens on hover / focus-within and click; closes on mouse leave / Escape. A hover bridge (`::after` + list padding) connects the trigger to the list so the menu does not vanish in the gap. Chevron uses the [Osmo basic nav](https://www.osmo.supply/resource/basic-navigation-bar-setup) 180° rotate (`0.4s` osmo ease). Label uses the same character stagger as `.nav_link`; no underline. List items are real `<a>`s (Leeds / Manchester). List stays Condition glass.

CTA buttons (`button is-teal`, `button is-outline`, `button is-outline is-on-ink`) use [Osmo Button 038](https://www.osmo.supply/button-pack/button-038) motion (bg scale + character stagger) with Condition Teal/Outline chrome. Book a class (`button is-outline is-on-ink`) stroke is Base `--outline`. JS binds them (`data-button-038`); no Designer structure required. Re-inits on Barba enter without double-binding the persistent nav CTAs.

Home hero video uses [Osmo Vimeo Background Video BASIC](https://www.osmo.supply/resource/vimeo-background-video) (no play/pause). Markup: `.vimeo-bg[data-vimeo-bg-init][data-vimeo-video-id][data-vimeo-update-size=true]` plus a Figma still `.vimeo-bg__placeholder`. `condition.js` cover-crops the iframe and re-inits on Barba enter. `prefers-reduced-motion: reduce` keeps the still and does not load the player. Do not paste the Osmo clone into Webflow.

## Typography & scaling (Osmo)

`condition.css` includes [Osmo browser font smoothing](https://www.osmo.supply/resource/browser-font-smoothing) on `html, body` (`-webkit-font-smoothing: antialiased`; `-moz-osx-font-smoothing: grayscale`).

`condition.css` includes the [Osmo scaling system](https://osmo.supply/): `--size-container` and `--size-font` with a **1440px desktop** artboard and **390px mobile** artboard. Container scaling stops at **992px / 768px / 480px** breakpoints (991px / 767px / 479px max-width queries), matching Osmo’s starter kit.

**Headings** — `font-size: calc(var(--size-font) * var(--size-unit))`. Osmo `--size-font` is px-per-artboard-px (~1px at 1440). Role size is `--size-unit` on the heading (Home 96, inner 72, section 52). `html body` prefixes beat Webflow `html body .h1 { font-size: calc(var(--size-font)) }`.

| Class | Role | `--size-unit` desktop | `--size-unit` ≤767px |
| --- | --- | --- | --- |
| `h1 is-home` | Home H1 | 96 | 44 |
| `h1` | Inner-page hero | 72 | 44 |
| `h2` | Section | 52 | 32 |

`condition.css` sets those `--size-unit` values on the classes. For a one-off size, add a Designer custom property `--size-unit` on that heading (it overrides the class).

**Body copy** — class `body`: Archivo Light **18px**, line-height 1.5. Do **not** set body to `var(--size-font)`.

**Buttons, gutters, nav** — use **fixed px** (e.g. 18px mobile gutter, 40px desktop gutter). Do not scale buttons or 40/18 padding with `--size-font`.

### Design tokens (`:root`)

| Token | Value |
| --- | --- |
| `--color-ink` | `#0B0C0C` |
| `--color-bone` | `#F4F2EE` |
| `--color-teal` | `#6CC8C0` |
| `--font-body` | Archivo, sans-serif |
| `--font-mono` | `"DM Mono", monospace` |