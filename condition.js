/**
 * Condition Gym — Osmo Barba boilerplate + shutter page transition
 */

(function () {
  "use strict";

  const SHUTTER_AMOUNT = {
    desktop: 10,
    tablet: 10,
    mobileLandscape: 10,
    mobile: 10,
  };

  const TRANSITION_DURATION = 0.5;
  const SHUTTER_STAGGER_AMOUNT = 0.3;
  const SCROLL_OFFSET = 200;
  const NAV_ST_ID = "condition-nav-condense";
  const NAV_CONDENSE_START = 48;
  const NAV_CONDENSE_DISTANCE = 96;

  const hasLenis = typeof window.Lenis !== "undefined";
  const hasScrollTrigger = typeof window.ScrollTrigger !== "undefined";
  const hasSplitText = typeof window.SplitText !== "undefined";

  let lenis = null;
  let onceFunctionsInitialized = false;
  let nextPage = document;

  const features = {
    once: null,
    beforeEnter: null,
    afterEnter: null,
  };

  const reducedMotionMq = window.matchMedia("(prefers-reduced-motion: reduce)");
  let reducedMotion = reducedMotionMq.matches;

  function getReducedMotion() {
    return reducedMotion;
  }

  reducedMotionMq.addEventListener?.("change", (e) => {
    reducedMotion = e.matches;
    const container =
      document.querySelector("[data-barba='container']") || document;
    if (reducedMotion) {
      destroyVimeoBGVideo(container);
    } else {
      initVimeoBGVideo(container);
    }
    initContentRevealScroll(container);
  });

  function getTransitionElements() {
    const transitionWrap = document.querySelector("[data-transition-wrap]");
    if (!transitionWrap) return {};

    const transitionPanel =
      transitionWrap.querySelector("[data-transition-panel]") ?? transitionWrap;

    return {
      transitionWrap,
      transitionPanel,
    };
  }

  function createShutter() {
    const el = document.createElement("div");
    el.setAttribute("data-transition-shutter", "");
    el.className = "transition__shutter";
    return el;
  }

  function generateShutters(panel) {
    if (!panel) return;

    const width = window.innerWidth;
    const isLandscape = window.innerWidth > window.innerHeight;
    let shutterAmount = SHUTTER_AMOUNT.desktop;

    if (width <= 479) {
      shutterAmount = SHUTTER_AMOUNT.mobile;
    } else if (width <= 767) {
      shutterAmount = isLandscape
        ? SHUTTER_AMOUNT.mobileLandscape
        : SHUTTER_AMOUNT.mobile;
    } else if (width <= 991) {
      shutterAmount = SHUTTER_AMOUNT.tablet;
    }

    const shutters = panel.querySelectorAll("[data-transition-shutter]");
    if (shutters.length === shutterAmount) return;

    const template = shutters[0] || createShutter();
    const frag = document.createDocumentFragment();

    for (let i = 0; i < shutterAmount; i++) {
      frag.appendChild(
        i === 0 && shutters.length === 0 ? template : template.cloneNode(true)
      );
    }

    panel.replaceChildren(frag);
  }

  function resetPage(container) {
    window.scrollTo(0, 0);

    if (container) {
      gsap.set(container, { clearProps: "all" });
      container.style.removeProperty("position");
      container.style.removeProperty("top");
      container.style.removeProperty("left");
      container.style.removeProperty("right");
      container.style.removeProperty("transform");
      container.style.removeProperty("opacity");
      container.style.removeProperty("visibility");
    }

    if (hasLenis && lenis) {
      lenis.resize();
      lenis.start();
    }
  }

  function scrollToTop() {
    window.scrollTo(0, 0);

    if (hasLenis && lenis) {
      lenis.scrollTo(0, { immediate: true, force: true });
    }
  }

  function resetWebflow() {
    if (window.Webflow && window.Webflow.require) {
      window.Webflow.destroy();
      window.Webflow.ready();
      window.Webflow.require("ix2")?.init();
    }
  }

  function applyThemeFrom(container) {
    const THEME_CONFIG = {
      light: { nav: "dark", transition: "light" },
      dark: { nav: "light", transition: "dark" },
    };

    const pageTheme = container?.dataset?.pageTheme || "light";
    const config = THEME_CONFIG[pageTheme] || THEME_CONFIG.light;

    document.body.dataset.pageTheme = pageTheme;

    const transitionEl = document.querySelector("[data-theme-transition]");
    if (transitionEl) {
      transitionEl.dataset.themeTransition = config.transition;
    }

    const nav = document.querySelector("[data-theme-nav]");
    if (nav) {
      nav.dataset.themeNav = config.nav;
    }
  }

  function updateScrollDirection(direction) {
    document.querySelectorAll("[data-scrolling-direction]").forEach((el) => {
      el.setAttribute("data-scrolling-direction", direction);
    });
  }

  function updateScrollStart(scroll) {
    const value = scroll > SCROLL_OFFSET ? "true" : "false";
    document.querySelectorAll("[data-scrolling-started]").forEach((el) => {
      el.setAttribute("data-scrolling-started", value);
    });
  }

  /* Lenis 1.3.17 dist/lenis.min.js is not an IIFE: it leaks `var e = class`
     (its Animate helper). Later minified scripts reuse global `e` (GSAP
     SplitText's prototype is split/kill/revert). `new Lenis()` then sets
     `this.animate = new e()` to SplitText. Wheel preventDefault()s, fromTo
     throws, raf dies — trackpad never moves; arrow keys still native-scroll. */
  function createLenisAnimate() {
    return {
      isRunning: false,
      value: 0,
      from: 0,
      to: 0,
      currentTime: 0,
      lerp: undefined,
      duration: undefined,
      easing: undefined,
      onUpdate: undefined,
      advance(deltaTime) {
        if (!this.isRunning) return;
        let completed = false;
        if (this.duration && this.easing) {
          this.currentTime += deltaTime;
          const linearProgress = Math.max(
            0,
            Math.min(this.currentTime / this.duration, 1)
          );
          completed = linearProgress >= 1;
          const easedProgress = completed ? 1 : this.easing(linearProgress);
          this.value = this.from + (this.to - this.from) * easedProgress;
        } else if (this.lerp) {
          const t = 1 - Math.exp(-this.lerp * 60 * deltaTime);
          this.value = (1 - t) * this.value + t * this.to;
          if (Math.round(this.value) === this.to) {
            this.value = this.to;
            completed = true;
          }
        } else {
          this.value = this.to;
          completed = true;
        }
        if (completed) this.stop();
        this.onUpdate?.(this.value, completed);
      },
      stop() {
        this.isRunning = false;
      },
      fromTo(from, to, { lerp, duration, easing, onStart, onUpdate } = {}) {
        this.from = this.value = from;
        this.to = to;
        this.lerp = lerp;
        this.duration = duration;
        this.easing = easing;
        this.currentTime = 0;
        this.isRunning = true;
        onStart?.();
        this.onUpdate = onUpdate;
      },
    };
  }

  function repairLenisAnimate(instance) {
    if (!instance) return;
    if (typeof instance.animate?.advance === "function") return;
    instance.animate = createLenisAnimate();
  }

  /**
   * Lenis Smooth Scroll Setup by Osmo [https://osmo.supply/]
   * https://www.osmo.supply/resource/lenis-smooth-scroll-setup
   *
   * GSAP ScrollTrigger variant (not autoRaf). Constructor defaults only —
   * lerp 0.1, wheelMultiplier 1, no duration. Do not slow past those.
   * Webflow already loads lenis@1.3.17; repairLenisAnimate is the PR #8
   * SplitText global-`e` patch so trackpad does not die.
   */
  function initLenis() {
    if (lenis || !hasLenis) return;

    lenis = new Lenis();
    repairLenisAnimate(lenis);

    if (hasScrollTrigger) {
      lenis.on("scroll", ScrollTrigger.update);
    }
    lenis.on("scroll", ({ scroll, direction }) => {
      updateScrollStart(scroll);

      let d = null;
      if (scroll > SCROLL_OFFSET) {
        if (direction === 1) d = "down";
        else if (direction === -1) d = "up";
      }
      if (d) updateScrollDirection(d);
    });

    gsap.ticker.add((time) => {
      repairLenisAnimate(lenis);
      lenis.raf(time * 1000);
    });

    gsap.ticker.lagSmoothing(0);
  }

  function startLenis() {
    repairLenisAnimate(lenis);
    lenis?.start?.();
  }

  function stopLenis() {
    lenis?.stop?.();
  }

  function updateLenis() {
    repairLenisAnimate(lenis);
    lenis?.resize?.();
  }

  function refreshScrollTrigger() {
    if (hasScrollTrigger) ScrollTrigger.refresh();
  }

  function killAllScrollTriggers() {
    if (hasScrollTrigger) {
      ScrollTrigger.getAll().forEach((trigger) => {
        if (trigger.vars.id === NAV_ST_ID) return;
        trigger.kill();
      });
    }
  }

  function getNav() {
    return document.querySelector("[data-nav]");
  }

  function closeNavChrome() {
    document.querySelectorAll("[data-nav]").forEach((nav) => {
      nav.setAttribute("data-nav-open", "false");
      nav.setAttribute("data-nav-location", "false");
      nav
        .querySelectorAll("[data-nav-toggle], [data-nav-location-toggle]")
        .forEach((btn) => {
          btn.setAttribute("aria-expanded", "false");
        });
    });
  }

  function initNavCondense() {
    const nav = getNav();
    if (!nav) return;

    if (!hasScrollTrigger) return;

    const existing = ScrollTrigger.getById(NAV_ST_ID);
    if (existing) return;

    nav.setAttribute("data-nav-st", "true");

    const applyProgress = (progress) => {
      nav.style.setProperty("--nav-progress", String(progress));
      nav.setAttribute(
        "data-nav-condensed",
        progress > 0.5 ? "true" : "false"
      );
    };

    if (getReducedMotion()) {
      ScrollTrigger.create({
        id: NAV_ST_ID,
        start: NAV_CONDENSE_START,
        end: NAV_CONDENSE_START + 1,
        onEnter: () => applyProgress(1),
        onLeaveBack: () => applyProgress(0),
      });
      applyProgress(window.scrollY > NAV_CONDENSE_START ? 1 : 0);
      return;
    }

    ScrollTrigger.create({
      id: NAV_ST_ID,
      start: NAV_CONDENSE_START,
      end: NAV_CONDENSE_START + NAV_CONDENSE_DISTANCE,
      scrub: 0.45,
      onUpdate(self) {
        applyProgress(self.progress);
      },
      onRefresh(self) {
        applyProgress(self.progress);
      },
    });
  }

  function initNavChrome() {
    const nav = getNav();
    if (!nav || nav.dataset.navBound === "true") return;
    nav.dataset.navBound = "true";

    const toggle = nav.querySelector("[data-nav-toggle]");
    toggle?.addEventListener("click", (event) => {
      event.preventDefault();
      const open = nav.getAttribute("data-nav-open") === "true";
      nav.setAttribute("data-nav-open", open ? "false" : "true");
      toggle.setAttribute("aria-expanded", open ? "false" : "true");
      if (!open) {
        nav.setAttribute("data-nav-location", "false");
      }
    });

    const locationRoot = nav.querySelector(".nav_location");
    const locationToggle = nav.querySelector("[data-nav-location-toggle]");
    const hoverMq = window.matchMedia("(hover: hover) and (pointer: fine)");

    const setLocationOpen = (open) => {
      nav.setAttribute("data-nav-location", open ? "true" : "false");
      locationToggle?.setAttribute("aria-expanded", open ? "true" : "false");
    };

    locationRoot?.addEventListener("mouseenter", () => {
      if (hoverMq.matches) setLocationOpen(true);
    });
    locationRoot?.addEventListener("mouseleave", () => {
      if (hoverMq.matches) setLocationOpen(false);
    });

    locationToggle?.addEventListener("click", (event) => {
      event.preventDefault();
      const open = nav.getAttribute("data-nav-location") === "true";
      setLocationOpen(!open);
    });

    nav.addEventListener("keydown", (event) => {
      if (event.key !== "Escape") return;
      setLocationOpen(false);
      if (locationRoot?.contains(document.activeElement)) {
        locationToggle?.blur();
      }
    });

    document.addEventListener("click", (event) => {
      if (!nav.contains(event.target)) setLocationOpen(false);
    });
  }

  function splitNavChars(el, offsetIncrement) {
    if (el.dataset.navCharsBound === "true") return;

    const text = (el.textContent || "").replace(/\s+/g, " ").trim();
    if (!text) return;

    el.dataset.navCharsBound = "true";
    el.textContent = "";

    const mask = document.createElement("span");
    mask.setAttribute("data-nav-link-chars", "");

    [...text].forEach((char, index) => {
      const span = document.createElement("span");
      span.textContent = char;
      span.style.transitionDelay = `${index * offsetIncrement}s`;
      if (char === " ") span.style.whiteSpace = "pre";
      mask.appendChild(span);
    });

    el.appendChild(mask);
  }

  function initNavLinkStagger() {
    const offsetIncrement = 0.01;
    document
      .querySelectorAll(
        "[data-nav] a.nav_link, [data-nav] .nav_location-label, a.footer_link, a.footer_credits-item[data-barba-update]"
      )
      .forEach((el) => splitNavChars(el, offsetIncrement));
  }

  function splitButton038Text(textElement) {
    const text = (textElement.textContent || "").replace(/\s+/g, " ").trim();
    textElement.textContent = "";

    [...text].forEach((char, index) => {
      const span = document.createElement("span");
      span.textContent = char;
      span.style.setProperty("--index", String(index));
      if (char === " ") span.style.whiteSpace = "pre";
      textElement.appendChild(span);
    });
  }

  function updateButton038Scale(element) {
    const widthHover =
      Number(element.getAttribute("data-button-038-width-hover")) || 0;
    const heightHover =
      Number(element.getAttribute("data-button-038-height-hover")) || 0;
    const currentWidth = element.offsetWidth;
    const currentHeight = element.offsetHeight;
    if (!currentWidth || !currentHeight) return;

    element.style.setProperty(
      "--button-038-scale-x",
      String((currentWidth + widthHover) / currentWidth)
    );
    element.style.setProperty(
      "--button-038-scale-y",
      String((currentHeight + heightHover) / currentHeight)
    );
  }

  function updateButton038Scales() {
    document.querySelectorAll("[data-button-038]").forEach(updateButton038Scale);
  }

  function initButton038() {
    const buttons = document.querySelectorAll(
      "a.button.is-teal, a.button.is-outline, button.button.is-teal, button.button.is-outline"
    );

    buttons.forEach((element) => {
      if (element.dataset.button038Bound === "true") return;
      if (element.classList.contains("nav_link")) return;

      const text = (element.textContent || "").replace(/\s+/g, " ").trim();
      if (!text) return;

      element.dataset.button038Bound = "true";
      element.setAttribute("data-button-038", "");
      if (!element.hasAttribute("data-button-038-width-hover")) {
        element.setAttribute("data-button-038-width-hover", "-10");
      }
      if (!element.hasAttribute("data-button-038-height-hover")) {
        element.setAttribute("data-button-038-height-hover", "-5");
      }

      element.textContent = "";

      const bg = document.createElement("span");
      bg.setAttribute("data-button-038-bg", "");
      bg.setAttribute("aria-hidden", "true");

      const inner = document.createElement("span");
      inner.setAttribute("data-button-038-inner", "");

      const textEl = document.createElement("span");
      textEl.setAttribute("data-button-038-text", "");
      textEl.textContent = text;
      splitButton038Text(textEl);

      inner.appendChild(textEl);
      element.appendChild(bg);
      element.appendChild(inner);

      updateButton038Scale(element);
    });
  }

  function initNav() {
    initNavChrome();
    initNavLinkStagger();
    initNavCondense();
  }

  function initOnceFunctions() {
    initLenis();
    if (onceFunctionsInitialized) return;
    onceFunctionsInitialized = true;
    initNav();
    const startButtons = () => initButton038();
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(startButtons);
    } else {
      startButtons();
    }
    features.once?.(nextPage);
    initVimeoBGVideo(nextPage);
    initLineRevealWhenReady(nextPage);
    initContentRevealScroll(nextPage);
  }

  function initBeforeEnterFunctions(next) {
    nextPage = next || document;
    features.beforeEnter?.(nextPage);
  }

  function initAfterEnterFunctions(next) {
    nextPage = next || document;
    features.afterEnter?.(nextPage);
    initNavLinkStagger();
    initButton038();
    initVimeoBGVideo(nextPage);
    initLineRevealWhenReady(nextPage);
    initContentRevealScroll(nextPage);
    if (hasLenis) updateLenis();
    if (hasScrollTrigger) refreshScrollTrigger();
  }

  /**
   * Osmo Vimeo Background Video BASIC (no play/pause)
   * https://www.osmo.supply/resource/vimeo-background-video
   */

  const vimeoBgEntries = [];
  let vimeoResizeBound = false;

  function hasVimeoPlayer() {
    return (
      typeof window.Vimeo !== "undefined" &&
      typeof window.Vimeo.Player === "function"
    );
  }

  function adjustVimeoSizing(entry) {
    const { el, videoAspectRatio } = entry;
    if (!el || !videoAspectRatio) return;
    const iframeWrapper = el.querySelector(".vimeo-bg__iframe-wrapper");
    if (!iframeWrapper || !el.offsetWidth) return;
    const containerAspectRatio = (el.offsetHeight / el.offsetWidth) * 100;
    if (containerAspectRatio > videoAspectRatio * 100) {
      iframeWrapper.style.width = `${
        (containerAspectRatio / (videoAspectRatio * 100)) * 100
      }%`;
    } else {
      iframeWrapper.style.width = "";
    }
  }

  function onVimeoResize() {
    vimeoBgEntries.forEach(adjustVimeoSizing);
  }

  function destroyVimeoBGVideo(root) {
    const scope = root && root.querySelectorAll ? root : document;
    scope.querySelectorAll("[data-vimeo-bg-init]").forEach((el) => {
      const idx = vimeoBgEntries.findIndex((entry) => entry.el === el);
      if (idx !== -1) {
        try {
          vimeoBgEntries[idx].player?.destroy?.();
        } catch (err) {
          /* player already gone with the Barba container */
        }
        vimeoBgEntries.splice(idx, 1);
      }
      const iframe = el.querySelector("iframe");
      if (iframe) iframe.removeAttribute("src");
      el.removeAttribute("data-vimeo-ready");
      el.setAttribute("data-vimeo-loaded", "false");
      el.setAttribute("data-vimeo-activated", "false");
    });
  }

  function initVimeoBGVideo(root) {
    if (!hasVimeoPlayer()) return;

    const scope = root && root.querySelectorAll ? root : document;
    const vimeoPlayers = scope.querySelectorAll("[data-vimeo-bg-init]");

    vimeoPlayers.forEach((vimeoElement) => {
      if (vimeoElement.getAttribute("data-vimeo-ready") === "true") return;

      const iframe = vimeoElement.querySelector("iframe");
      const vimeoVideoID = vimeoElement.getAttribute("data-vimeo-video-id");
      if (!iframe || !vimeoVideoID) return;

      if (getReducedMotion()) {
        iframe.removeAttribute("src");
        vimeoElement.setAttribute("data-vimeo-loaded", "false");
        vimeoElement.setAttribute("data-vimeo-activated", "false");
        return;
      }

      iframe.setAttribute(
        "src",
        `https://player.vimeo.com/video/${vimeoVideoID}?api=1&background=1&autoplay=1&loop=1&muted=1`
      );
      if (!iframe.getAttribute("title")) {
        iframe.setAttribute("title", "Condition Gym background video");
      }

      vimeoElement.setAttribute("data-vimeo-ready", "true");

      const player = new window.Vimeo.Player(iframe);
      player.setVolume(0);

      const entry = { el: vimeoElement, player, videoAspectRatio: null };
      vimeoBgEntries.push(entry);

      player.on("bufferend", () => {
        vimeoElement.setAttribute("data-vimeo-activated", "true");
        vimeoElement.setAttribute("data-vimeo-loaded", "true");
      });
      player.on("play", () => {
        vimeoElement.setAttribute("data-vimeo-activated", "true");
        vimeoElement.setAttribute("data-vimeo-loaded", "true");
      });

      if (vimeoElement.getAttribute("data-vimeo-update-size") === "true") {
        player.getVideoWidth().then((width) => {
          player.getVideoHeight().then((height) => {
            entry.videoAspectRatio = height / width;
            const beforeEl = vimeoElement.querySelector(".vimeo-bg__before");
            if (beforeEl) {
              beforeEl.style.paddingTop = `${entry.videoAspectRatio * 100}%`;
            }
            adjustVimeoSizing(entry);
            lenis?.resize?.();
          });
        });
      }
    });

    if (!vimeoResizeBound) {
      vimeoResizeBound = true;
      window.addEventListener("resize", onVimeoResize);
    }
  }

  /**
   * Line Reveal Testimonials by Osmo [https://osmo.supply/]
   * https://www.osmo.supply/resource/line-reveal-testimonials
   *
   * Home “The room” is one slide (no carousel). Lines reveal on scroll;
   * stars use the resource image clip-path, staggered per star.
   * The later reviews carousel can reuse this with multiple items.
   * Osmo prev/next are <button data-prev/data-next> (or href="#"). Never a
   * section-id hash — that jumps the page even with click preventDefault.
   * [data-current] updates at the start of goTo; Osmo waits for onComplete.
   */

  const LINE_REVEAL_BOUND = "lineRevealBound";
  const imageClipHidden = "circle(0% at 50% 50%)";
  const imageClipVisible = "circle(50% at 50% 50%)";

  function initLineRevealWhenReady(root) {
    const start = () => initLineRevealTestimonials(root);
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(start);
    } else {
      start();
    }
  }

  function destroyLineRevealTestimonials(root) {
    const scope = root && root.querySelectorAll ? root : document;
    scope.querySelectorAll("[data-testimonial-wrap]").forEach((wrap) => {
      wrap._lineRevealCleanup?.();
      delete wrap._lineRevealCleanup;
      delete wrap.dataset[LINE_REVEAL_BOUND];
    });
  }

  function initLineRevealTestimonials(root) {
    if (!hasSplitText) return;

    const scope = root && root.querySelectorAll ? root : document;
    const wraps = scope.querySelectorAll("[data-testimonial-wrap]");
    if (!wraps.length) return;

    wraps.forEach((wrap) => {
      if (wrap.dataset[LINE_REVEAL_BOUND] === "true") return;

      const list = wrap.querySelector("[data-testimonial-list]");
      if (!list) return;

      const items = Array.from(list.querySelectorAll("[data-testimonial-item]"));
      if (!items.length) return;

      wrap.dataset[LINE_REVEAL_BOUND] = "true";

      const btnPrev = wrap.querySelector("[data-prev]");
      const btnNext = wrap.querySelector("[data-next]");
      const elCurrent = wrap.querySelector("[data-current]");
      const elTotal = wrap.querySelector("[data-total]");

      if (elTotal) elTotal.textContent = String(items.length);

      let activeIndex = items.findIndex((el) =>
        el.classList.contains("is--active")
      );
      if (activeIndex < 0) activeIndex = 0;

      let isAnimating = false;
      let reduceMotion = getReducedMotion();
      let introPlayed = false;

      const autoplayEnabled = wrap.getAttribute("data-autoplay") === "true";
      const autoplayDuration =
        parseInt(wrap.getAttribute("data-autoplay-duration"), 10) || 4000;

      let autoplayCall = null;
      let isInView = true;
      let playTrigger = null;
      const splitCleanups = [];

      const slides = items.map((item) => ({
        item,
        stars: Array.from(item.querySelectorAll("[data-testimonial-img]")),
        splitTargets: [
          item.querySelector("[data-testimonial-text]"),
          ...item.querySelectorAll("[data-testimonial-split]"),
        ].filter(Boolean),
        splitInstances: [],
        getLines() {
          return this.splitInstances.flatMap((instance) => instance.lines);
        },
      }));

      const isSingle = slides.length === 1;

      function setSlideState(slideIndex, isActive) {
        const { item } = slides[slideIndex];
        item.classList.toggle("is--active", isActive);
        item.setAttribute("aria-hidden", String(!isActive));
        gsap.set(item, {
          autoAlpha: isActive ? 1 : 0,
          pointerEvents: isActive ? "auto" : "none",
        });
      }

      function updateCounter(index = activeIndex) {
        if (elCurrent) elCurrent.textContent = String(index + 1);
      }

      function startAutoplay() {
        if (!autoplayEnabled || isSingle) return;
        if (autoplayCall) autoplayCall.kill();

        autoplayCall = gsap.delayedCall(autoplayDuration / 1000, () => {
          if (!isInView || isAnimating) {
            startAutoplay();
            return;
          }
          goTo((activeIndex + 1) % slides.length);
          startAutoplay();
        });
      }

      function pauseAutoplay() {
        if (autoplayCall) autoplayCall.pause();
      }

      function resumeAutoplay() {
        if (!autoplayEnabled || isSingle) return;
        if (!autoplayCall) startAutoplay();
        else autoplayCall.resume();
      }

      function resetAutoplay() {
        if (!autoplayEnabled || isSingle) return;
        startAutoplay();
      }

      slides.forEach((_, i) => setSlideState(i, i === activeIndex));
      updateCounter();

      gsap.matchMedia().add(
        { reduce: "(prefers-reduced-motion: reduce)" },
        (context) => {
          reduceMotion = context.conditions.reduce;
        }
      );

      slides.forEach((slide, slideIndex) => {
        slide.splitInstances = slide.splitTargets.map((el) =>
          SplitText.create(el, {
            type: "lines",
            mask: "lines",
            linesClass: "text-line",
            autoSplit: true,
            onSplit(self) {
              if (reduceMotion) return;

              const isActive = slideIndex === activeIndex;
              const hideActive = !introPlayed;
              gsap.set(self.lines, {
                yPercent: isActive && !hideActive ? 0 : 110,
              });

              if (slide.stars.length) {
                gsap.set(slide.stars, {
                  clipPath:
                    isActive && !hideActive
                      ? imageClipVisible
                      : imageClipHidden,
                });
              }
            },
          })
        );
        splitCleanups.push(() => {
          slide.splitInstances.forEach((instance) => {
            try {
              instance.revert();
            } catch (err) {
              /* already reverted with the Barba container */
            }
          });
        });
      });

      function animateStarsIn(stars, tl, position) {
        if (!stars.length) return;
        tl.fromTo(
          stars,
          { clipPath: imageClipHidden },
          {
            clipPath: imageClipVisible,
            duration: 0.75,
            ease: "power4.inOut",
            stagger: { amount: 0.4 },
          },
          position
        );
      }

      function playIntro() {
        if (introPlayed) return;
        introPlayed = true;

        const slide = slides[activeIndex];
        if (reduceMotion) {
          gsap.set(slide.getLines(), { yPercent: 0 });
          if (slide.stars.length) {
            gsap.set(slide.stars, { clipPath: imageClipVisible });
          }
          return;
        }

        isAnimating = true;
        const lines = slide.getLines();
        gsap.set(lines, { yPercent: 110 });
        if (slide.stars.length) {
          gsap.set(slide.stars, { clipPath: imageClipHidden });
        }

        const tl = gsap.timeline({
          onComplete: () => {
            isAnimating = false;
          },
        });
        tl.to(
          lines,
          {
            yPercent: 0,
            duration: 0.7,
            ease: "power4.inOut",
            stagger: { amount: 0.4 },
          },
          0
        );
        animateStarsIn(slide.stars, tl, "<");
      }

      function goTo(nextIndex) {
        if (isAnimating || nextIndex === activeIndex) return;
        isAnimating = true;

        const outgoingSlide = slides[activeIndex];
        const incomingSlide = slides[nextIndex];

        updateCounter(nextIndex);

        const tl = gsap.timeline({
          onComplete: () => {
            setSlideState(activeIndex, false);
            setSlideState(nextIndex, true);
            activeIndex = nextIndex;
            isAnimating = false;
          },
        });

        if (reduceMotion) {
          tl.to(
            outgoingSlide.item,
            {
              autoAlpha: 0,
              duration: 0.4,
              ease: "power2",
            },
            0
          ).fromTo(
            incomingSlide.item,
            {
              autoAlpha: 0,
            },
            {
              autoAlpha: 1,
              duration: 0.4,
              ease: "power2",
            },
            0
          );
          return;
        }

        const outgoingLines = outgoingSlide.getLines();
        const incomingLines = incomingSlide.getLines();

        gsap.set(incomingSlide.item, { autoAlpha: 1, pointerEvents: "auto" });
        gsap.set(incomingLines, { yPercent: 110 });

        if (outgoingSlide.stars.length) {
          gsap.set(outgoingSlide.stars, { clipPath: imageClipVisible });
        }

        tl.to(
          outgoingLines,
          {
            yPercent: -110,
            duration: 0.6,
            ease: "power4.inOut",
            stagger: { amount: 0.25 },
          },
          0
        );

        if (outgoingSlide.stars.length) {
          tl.to(
            outgoingSlide.stars,
            {
              clipPath: imageClipHidden,
              duration: 0.6,
              ease: "power4.inOut",
              stagger: { amount: 0.25 },
            },
            0
          );
        }

        tl.to(
          incomingLines,
          {
            yPercent: 0,
            duration: 0.7,
            ease: "power4.inOut",
            stagger: { amount: 0.4 },
          },
          ">-=0.3"
        );

        animateStarsIn(incomingSlide.stars, tl, "<");

        tl.set(outgoingSlide.item, { autoAlpha: 0 }, ">");
      }

      if (!isSingle) startAutoplay();

      function bindCarouselControl(el, getNextIndex) {
        if (!el) return;
        el.removeAttribute("href");
        el.addEventListener("click", (event) => {
          event.preventDefault();
          resetAutoplay();
          goTo(getNextIndex());
        });
      }

      bindCarouselControl(btnNext, () => (activeIndex + 1) % slides.length);
      bindCarouselControl(
        btnPrev,
        () => (activeIndex - 1 + slides.length) % slides.length
      );

      function onKeyDown(e) {
        if (!isInView || isSingle) return;

        const t = e.target;
        const isTypingTarget =
          t &&
          (t.tagName === "INPUT" ||
            t.tagName === "TEXTAREA" ||
            t.isContentEditable);

        if (isTypingTarget) return;

        if (e.key === "ArrowRight") {
          e.preventDefault();
          resetAutoplay();
          goTo((activeIndex + 1) % slides.length);
        }

        if (e.key === "ArrowLeft") {
          e.preventDefault();
          resetAutoplay();
          goTo((activeIndex - 1 + slides.length) % slides.length);
        }
      }

      window.addEventListener("keydown", onKeyDown);

      if (hasScrollTrigger) {
        playTrigger = ScrollTrigger.create({
          trigger: wrap,
          start: "top 85%",
          end: "bottom top",
          onEnter: () => {
            isInView = true;
            resumeAutoplay();
            playIntro();
          },
          onEnterBack: () => {
            isInView = true;
            resumeAutoplay();
          },
          onLeave: () => {
            isInView = false;
            pauseAutoplay();
          },
          onLeaveBack: () => {
            isInView = false;
            pauseAutoplay();
          },
        });
      } else {
        playIntro();
      }

      wrap._lineRevealCleanup = () => {
        autoplayCall?.kill();
        playTrigger?.kill();
        window.removeEventListener("keydown", onKeyDown);
        splitCleanups.forEach((fn) => fn());
      };
    });
  }

  /**
   * Elements Reveal on Scroll by Osmo [https://osmo.supply/]
   * https://www.osmo.supply/resource/elements-reveal-on-scroll
   *
   * Defaults: distance 2em, stagger 100ms, start top 80%, once.
   * Home hero (video) is skipped. Re-inits on Barba enter.
   */

  let revealCleanup = null;

  function destroyContentRevealScroll() {
    if (revealCleanup) {
      revealCleanup();
      revealCleanup = null;
    }
  }

  function initContentRevealScroll(root) {
    destroyContentRevealScroll();
    if (!hasScrollTrigger) return;

    const scope = root && root.querySelectorAll ? root : document;
    const prefersReduced = getReducedMotion();

    const ctx = gsap.context(() => {
      scope.querySelectorAll("[data-reveal-group]").forEach((groupEl) => {
        if (groupEl.closest(".is-hero")) return;

        const groupStaggerSec =
          (parseFloat(groupEl.getAttribute("data-stagger")) || 100) / 1000;
        const groupDistance = groupEl.getAttribute("data-distance") || "2em";
        const triggerStart = groupEl.getAttribute("data-start") || "top 80%";
        const animDuration = 0.8;
        const animEase = "power4.inOut";

        if (prefersReduced) {
          gsap.set(groupEl, { clearProps: "all", y: 0, autoAlpha: 1 });
          return;
        }

        const directChildren = [...groupEl.children].filter(
          (el) => el.nodeType === 1
        );

        if (!directChildren.length) {
          gsap.set(groupEl, { y: groupDistance, autoAlpha: 0 });

          ScrollTrigger.create({
            trigger: groupEl,
            start: triggerStart,
            once: true,
            onEnter: () =>
              gsap.to(groupEl, {
                y: 0,
                autoAlpha: 1,
                duration: animDuration,
                ease: animEase,
                onComplete: () => gsap.set(groupEl, { clearProps: "all" }),
              }),
          });

          return;
        }

        const slots = [];

        directChildren.forEach((child) => {
          const nestedGroup = child.matches("[data-reveal-group-nested]")
            ? child
            : child.querySelector(":scope [data-reveal-group-nested]");

          if (nestedGroup) {
            const includeParent =
              child.getAttribute("data-ignore") !== "true" &&
              (child.getAttribute("data-ignore") === "false" ||
                nestedGroup.getAttribute("data-ignore") === "false");

            const nestedChildren = [...nestedGroup.children].filter(
              (el) =>
                el.nodeType === 1 && el.getAttribute("data-ignore") !== "true"
            );

            slots.push({
              type: "nested",
              parentEl: child,
              nestedEl: nestedGroup,
              includeParent,
              nestedChildren,
            });
          } else {
            if (child.getAttribute("data-ignore") === "true") return;
            slots.push({ type: "item", el: child });
          }
        });

        slots.forEach((slot) => {
          if (slot.type === "item") {
            const isNestedSelf = slot.el.matches("[data-reveal-group-nested]");
            const distance = isNestedSelf
              ? groupDistance
              : slot.el.getAttribute("data-distance") || groupDistance;
            gsap.set(slot.el, { y: distance, autoAlpha: 0 });
          } else {
            if (slot.includeParent) {
              gsap.set(slot.parentEl, { y: groupDistance, autoAlpha: 0 });
            }

            const nestedDistance =
              slot.nestedEl.getAttribute("data-distance") || groupDistance;
            slot.nestedChildren.forEach((target) =>
              gsap.set(target, { y: nestedDistance, autoAlpha: 0 })
            );
          }
        });

        slots.forEach((slot) => {
          if (slot.type === "nested" && slot.includeParent) {
            gsap.set(slot.parentEl, { y: groupDistance });
          }
        });

        ScrollTrigger.create({
          trigger: groupEl,
          start: triggerStart,
          once: true,
          onEnter: () => {
            const tl = gsap.timeline();

            slots.forEach((slot, slotIndex) => {
              const slotTime = slotIndex * groupStaggerSec;

              if (slot.type === "item") {
                tl.to(
                  slot.el,
                  {
                    y: 0,
                    autoAlpha: 1,
                    duration: animDuration,
                    ease: animEase,
                    onComplete: () => gsap.set(slot.el, { clearProps: "all" }),
                  },
                  slotTime
                );
              } else {
                if (slot.includeParent) {
                  tl.to(
                    slot.parentEl,
                    {
                      y: 0,
                      autoAlpha: 1,
                      duration: animDuration,
                      ease: animEase,
                      onComplete: () =>
                        gsap.set(slot.parentEl, { clearProps: "all" }),
                    },
                    slotTime
                  );
                }

                const nestedMs = parseFloat(
                  slot.nestedEl.getAttribute("data-stagger")
                );
                const nestedStaggerSec = isNaN(nestedMs)
                  ? groupStaggerSec
                  : nestedMs / 1000;

                slot.nestedChildren.forEach((nestedChild, nestedIndex) => {
                  tl.to(
                    nestedChild,
                    {
                      y: 0,
                      autoAlpha: 1,
                      duration: animDuration,
                      ease: animEase,
                      onComplete: () =>
                        gsap.set(nestedChild, { clearProps: "all" }),
                    },
                    slotTime + nestedIndex * nestedStaggerSec
                  );
                });
              }
            });
          },
        });
      });
    }, scope.nodeType ? scope : undefined);

    revealCleanup = () => ctx.revert();
  }

  /**
   * PAGE TRANSITIONS — shutter
   */

  function timelineToPromise(tl) {
    return new Promise((resolve) => {
      tl.eventCallback("onComplete", resolve);
      if (!tl.duration()) resolve();
    });
  }

  function runPageOnceAnimation(next) {
    const { transitionPanel } = getTransitionElements();
    if (!transitionPanel) {
      const tl = gsap.timeline();
      tl.call(() => resetPage(next));
      return timelineToPromise(tl);
    }

    generateShutters(transitionPanel);
    const allShutters = transitionPanel.querySelectorAll("[data-transition-shutter]");
    const totalCoverDuration = TRANSITION_DURATION + SHUTTER_STAGGER_AMOUNT;
    const tl = gsap.timeline();

    if (getReducedMotion()) {
      tl.call(() => resetPage(next));
      return timelineToPromise(tl);
    }

    tl.set(
      transitionPanel,
      {
        opacity: 1,
        pointerEvents: "none",
      },
      0
    );

    tl.set(
      allShutters,
      {
        scaleY: 1.02,
        yPercent: 0,
        clipPath: "polygon(0% 0%, 100% 0%, 100% 100%, 0% 100%)",
      },
      0
    );

    tl.set(next, { autoAlpha: 0 }, 0);

    tl.set(next, { autoAlpha: 1 }, 0.01);

    tl.to(
      allShutters,
      {
        duration: TRANSITION_DURATION * 1.5,
        ease: "expo.out",
        clipPath: "polygon(0% 0%, 100% 0%, 100% -2%, 0% -2%)",
        yPercent: -50,
        stagger: {
          amount: SHUTTER_STAGGER_AMOUNT,
          from: "end",
        },
        overwrite: "auto",
      },
      0
    );

    tl.from(
      next,
      {
        ease: "expo.out",
        y: "20vh",
        duration: totalCoverDuration,
      },
      0
    );

    tl.add("pageReady");
    tl.call(() => resetPage(next), null, "pageReady");

    return timelineToPromise(tl);
  }

  function runPageLeaveAnimation(current, next) {
    const { transitionPanel } = getTransitionElements();
    const tl = gsap.timeline({
      onComplete: () => {
        current.remove();
      },
    });

    if (!transitionPanel) {
      tl.set(current, { autoAlpha: 0 });
      return tl;
    }

    generateShutters(transitionPanel);
    const allShutters = transitionPanel.querySelectorAll("[data-transition-shutter]");

    if (getReducedMotion()) {
      return tl.set(current, { autoAlpha: 0 });
    }

    tl.set(
      transitionPanel,
      {
        opacity: 1,
        pointerEvents: "none",
      },
      0
    );

    tl.set(
      allShutters,
      {
        scaleY: 1.02,
        yPercent: 50,
        clipPath: "polygon(0% 100%, 100% 100%, 100% 100%, 0% 100%)",
      },
      0
    );

    tl.set(next, { autoAlpha: 0 }, 0);

    tl.to(
      allShutters,
      {
        duration: TRANSITION_DURATION,
        ease: "power3.in",
        yPercent: 0,
        clipPath: "polygon(0% 0%, 100% 0%, 100% 100%, 0% 100%)",
        stagger: {
          amount: SHUTTER_STAGGER_AMOUNT,
          from: "end",
        },
      },
      0
    );

    tl.fromTo(
      current,
      { y: "0vh" },
      {
        y: "-15vh",
        ease: "power3.in",
        duration: TRANSITION_DURATION * 1.5,
      },
      0
    );

    return tl;
  }

  function runPageEnterAnimation(next) {
    const { transitionPanel } = getTransitionElements();
    const tl = gsap.timeline();
    const totalCoverDuration = TRANSITION_DURATION + SHUTTER_STAGGER_AMOUNT;

    if (!transitionPanel) {
      tl.set(next, { autoAlpha: 1 });
      tl.add("pageReady");
      tl.call(() => resetPage(next), null, "pageReady");
      return new Promise((resolve) => {
        tl.call(resolve, null, "pageReady");
      });
    }

    const allShutters = transitionPanel.querySelectorAll("[data-transition-shutter]");

    if (getReducedMotion()) {
      tl.set(next, { autoAlpha: 1 });
      tl.add("pageReady");
      tl.call(() => resetPage(next), null, "pageReady");
      return new Promise((resolve) => {
        tl.call(resolve, null, "pageReady");
      });
    }

    tl.call(scrollToTop, null, 0);

    tl.add("startEnter", totalCoverDuration);

    tl.set(next, { autoAlpha: 1 }, "startEnter");

    tl.to(
      allShutters,
      {
        duration: TRANSITION_DURATION * 1.5,
        ease: "expo.out",
        clipPath: "polygon(0% 0%, 100% 0%, 100% -2%, 0% -2%)",
        yPercent: -50,
        stagger: {
          amount: SHUTTER_STAGGER_AMOUNT,
          from: "end",
        },
        overwrite: "auto",
      },
      "startEnter"
    );

    tl.from(
      next,
      {
        ease: "expo.out",
        y: "20vh",
        duration: totalCoverDuration,
      },
      "startEnter"
    );

    tl.add("pageReady");
    tl.call(() => resetPage(next), null, "pageReady");

    return new Promise((resolve) => {
      tl.call(resolve, null, "pageReady");
    });
  }

  function syncBarbaUpdate(nextRoot, selector) {
    const nextNodes = nextRoot.querySelectorAll(selector);
    const currentNodes = document.querySelectorAll(selector);

    currentNodes.forEach((curr, index) => {
      const next = nextNodes[index];
      if (!next) return;

      const newStatus = next.getAttribute("aria-current");
      if (newStatus !== null) {
        curr.setAttribute("aria-current", newStatus);
      } else {
        curr.removeAttribute("aria-current");
      }

      curr.setAttribute("class", next.getAttribute("class") || "");
    });
  }

  function initBarbaNavUpdate(data) {
    const tpl = document.createElement("template");
    tpl.innerHTML = data.next.html.trim();
    syncBarbaUpdate(tpl.content, "nav [data-barba-update]");
    syncBarbaUpdate(tpl.content, "footer [data-barba-update]");
  }

  function initBarba() {
    barba.hooks.beforeEnter((data) => {
      const isTransition = Boolean(data.current?.container);
      if (isTransition) {
        gsap.set(data.next.container, {
          position: "fixed",
          top: 0,
          left: 0,
          right: 0,
        });
        stopLenis();
      }
      closeNavChrome();
      initBeforeEnterFunctions(data.next.container);
      applyThemeFrom(data.next.container);
      resetWebflow();
    });

    barba.hooks.beforeLeave((data) => {
      destroyVimeoBGVideo(data.current.container);
      destroyLineRevealTestimonials(data.current.container);
      destroyContentRevealScroll();
    });

    barba.hooks.afterLeave(() => {
      killAllScrollTriggers();
    });

    barba.hooks.enter((data) => {
      initBarbaNavUpdate(data);
    });

    barba.hooks.afterEnter((data) => {
      resetPage(data.next.container);
      initAfterEnterFunctions(data.next.container);

      if (hasLenis) {
        updateLenis();
        startLenis();
      }

      if (hasScrollTrigger) {
        refreshScrollTrigger();
      }
    });

    barba.init({
      debug: true,
      timeout: 7000,
      preventRunning: true,
      transitions: [
        {
          name: "default",
          sync: true,

          async once(data) {
            initOnceFunctions();
            return runPageOnceAnimation(data.next.container);
          },

          async leave(data) {
            return runPageLeaveAnimation(
              data.current.container,
              data.next.container
            );
          },

          async enter(data) {
            return runPageEnterAnimation(data.next.container);
          },
        },
      ],
    });
  }

  function initGSAP() {
    gsap.registerPlugin(CustomEase);
    if (hasScrollTrigger) {
      gsap.registerPlugin(ScrollTrigger);
    }
    if (hasSplitText) {
      gsap.registerPlugin(SplitText);
    }
    CustomEase.create("osmo", "0.625, 0.05, 0, 1");
    gsap.defaults({
      duration: 0.6,
      ease: "osmo",
    });

    if (hasScrollTrigger) {
      ScrollTrigger.defaults({ markers: false });
    }
  }

  function init() {
    if (typeof barba === "undefined" || typeof gsap === "undefined") return;

    if ("scrollRestoration" in history) {
      history.scrollRestoration = "manual";
    }

    initGSAP();
    initBarba();

    window.addEventListener("resize", () => {
      updateLenis();
      refreshScrollTrigger();
      updateButton038Scales();
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();