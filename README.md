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

**Headings** — use the Osmo root: `font-size: calc(var(--size-font))` on the scaling layer, with larger display sizes expressed as multiples of `var(--size-font)` (or `em` from that base) so headlines track viewport width.

**Body copy** — keep about **18px** (or `1.125rem`) in Webflow. Do **not** set body to `var(--size-font)`; body size is not tied to the Osmo root the same way as headings.

**Buttons, gutters, nav** — use **fixed px** (e.g. 18px mobile gutter, 40px desktop gutter). Do not use `em` on buttons or horizontal gutters so controls and spacing stay stable while headlines scale.

### Design tokens (`:root`)

| Token | Value |
| --- | --- |
| `--color-ink` | `#0B0C0C` |
| `--color-bone` | `#F4F2EE` |
| `--color-teal` | `#6CC8C0` |
| `--font-body` | Archivo, sans-serif |
| `--font-mono` | `"DM Mono", monospace` |