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

  function initLenis() {
    if (lenis || !hasLenis) return;

    lenis = new Lenis({
      lerp: 0.165,
      wheelMultiplier: 1.25,
    });

    lenis.on("scroll", ({ scroll, direction }) => {
      if (hasScrollTrigger) ScrollTrigger.update();
      updateScrollStart(scroll);

      let d = null;
      if (scroll > SCROLL_OFFSET) {
        if (direction === 1) d = "down";
        else if (direction === -1) d = "up";
      }
      if (d) updateScrollDirection(d);
    });

    gsap.ticker.add((time) => {
      lenis.raf(time * 1000);
    });

    gsap.ticker.lagSmoothing(0);
  }

  function startLenis() {
    lenis?.start?.();
  }

  function stopLenis() {
    lenis?.stop?.();
  }

  function updateLenis() {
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