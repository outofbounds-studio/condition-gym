# condition-gym

Hosted assets for the Condition Gym Webflow site (Barba + Lenis + Osmo shutter transition).

## Webflow

### Project settings → Custom code → Head

```html
<link rel="stylesheet" href="https://outofbounds-studio.github.io/condition-gym/condition.css">
<script src="https://cdn.jsdelivr.net/npm/gsap@3.14.1/dist/gsap.min.js"></script>
<script src="https://cdn.jsdelivr.net/npm/gsap@3.14.1/dist/ScrollTrigger.min.js"></script>
<script src="https://cdn.jsdelivr.net/npm/gsap@3.14.1/dist/CustomEase.min.js"></script>
<script src="https://cdn.jsdelivr.net/npm/lenis@1.3.1/dist/lenis.min.js"></script>
<script src="https://cdn.jsdelivr.net/npm/@barba/core@2.10.3/dist/barba.umd.min.js"></script>
```

### Project settings → Custom code → Footer

```html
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

## Typography & scaling (Osmo)

`condition.css` includes the [Osmo scaling system](https://osmo.supply/): `--size-container` and `--size-font` with a **1440px desktop** artboard and **390px mobile** artboard. Container scaling stops at **992px / 768px / 480px** breakpoints (991px / 767px / 479px max-width queries), matching Osmo’s starter kit.

**Headings** — Webflow classes `h1` / `h2` use `font-size: calc(var(--size-font))`. Role size is `--size-unit` on the heading (not a multiple of the 16px root):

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