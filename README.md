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