/**
 * Condition Gym — Osmo Barba boilerplate + container fade transition
 */

(function () {
  "use strict";

  // Osmo Barba boilerplate fade (not shutter). Leave 0.4s, enter at 0.6s
  // with default 0.6s / ease "osmo". Do not slow past those.
  const FADE_LEAVE_DURATION = 0.4;
  const FADE_ENTER_AT = 0.4;
  const SCROLL_OFFSET = 200;
  const NAV_ST_ID = "condition-nav-condense";
  const NAV_CONDENSE_START = 48;
  const NAV_CONDENSE_DISTANCE = 96;
  const NAV_BURGER_MQ = "(max-width: 1279px)";
  const NAV_MENU_ID = "nav-menu";

  const hasLenis = typeof window.Lenis !== "undefined";
  const hasScrollTrigger = typeof window.ScrollTrigger !== "undefined";
  const hasSplitText = typeof window.SplitText !== "undefined";
  const hasObserver = typeof window.Observer !== "undefined";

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
      ensureManchesterHeroVideo(container);
      initVimeoBGVideo(container);
    }
    initContentRevealScroll(container);
  });

  /**
   * Designer still has Osmo shutter markup outside main. Hide and empty it
   * so leftover DOM cannot cover the page. Fade is on the Barba container.
   */
  function disableShutterOverlay() {
    document
      .querySelectorAll("[data-transition-wrap], .transition")
      .forEach((el) => {
        el.setAttribute("hidden", "");
        el.setAttribute("aria-hidden", "true");
        el.replaceChildren();
        el.style.setProperty("display", "none", "important");
        el.style.setProperty("visibility", "hidden", "important");
        el.style.setProperty("opacity", "0", "important");
        el.style.setProperty("pointer-events", "none", "important");
        el.style.setProperty("z-index", "-1", "important");
      });
  }

  /**
   * Footer sits outside the Barba container (like nav). Nav stays visible.
   * Footer must not jump to the top while the outgoing main is gone and
   * the incoming main is still autoAlpha 0 / position:fixed.
   */
  function persistentFooterNodes() {
    return document.querySelectorAll(
      "body > footer, body > .footer, body > [data-footer]"
    );
  }

  function holdPersistentFooter() {
    persistentFooterNodes().forEach((el) => {
      el.setAttribute("data-fade-hold", "");
      gsap.set(el, { autoAlpha: 0 });
    });
  }

  function releasePersistentFooter() {
    persistentFooterNodes().forEach((el) => {
      gsap.set(el, { clearProps: "opacity,visibility" });
      el.removeAttribute("data-fade-hold");
    });
  }

  function parkIncomingInFlow(next) {
    if (!next) return;
    gsap.set(next, {
      clearProps: "position,top,left,right",
      autoAlpha: 0,
    });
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

  /**
   * Jump window/Lenis to 0 without a visible tween. Call only while the
   * outgoing page has faded out and the next container is still hidden.
   * Never run this at leave t=0 — that snaps the outgoing page to the top.
   */
  function resetScrollWhileHidden(container) {
    stopLenis();

    const html = document.documentElement;
    const previousBehavior = html.style.scrollBehavior;
    html.style.scrollBehavior = "auto";
    window.scrollTo(0, 0);
    html.scrollTop = 0;
    document.body.scrollTop = 0;
    html.style.scrollBehavior = previousBehavior;

    if (container) {
      container.scrollTop = 0;
    }

    if (hasLenis && lenis && typeof lenis.scrollTo === "function") {
      lenis.scrollTo(0, { immediate: true, force: true });
    }
  }

  const TURNSTILE_SCRIPT_HINT = "challenges.cloudflare.com/turnstile";
  const WEBFLOW_FORM_DATA_KEY = ".w-form";

  function parseHtmlDocument(html) {
    if (!html || typeof html !== "string") return null;
    try {
      return new DOMParser().parseFromString(html, "text/html");
    } catch (err) {
      return null;
    }
  }

  function syncWebflowPageId(source) {
    let pageId = "";
    if (source && source.documentElement) {
      pageId = source.documentElement.getAttribute("data-wf-page") || "";
    } else if (typeof source === "string") {
      const match = source.match(/data-wf-page=["']([^"']+)["']/);
      pageId = match ? match[1] : "";
    }
    if (pageId) {
      document.documentElement.setAttribute("data-wf-page", pageId);
    }
  }

  function webflowModule(name) {
    try {
      return window.Webflow?.require?.(name) || null;
    } catch (err) {
      return null;
    }
  }

  function findTurnstileSrc(doc) {
    const el =
      doc?.querySelector?.(`script[src*="${TURNSTILE_SCRIPT_HINT}"]`) ||
      document.querySelector(`script[src*="${TURNSTILE_SCRIPT_HINT}"]`);
    return el?.getAttribute("src") || `https://${TURNSTILE_SCRIPT_HINT}/v0/api.js`;
  }

  function loadScriptOnce(src) {
    return new Promise((resolve) => {
      if (!src) {
        resolve();
        return;
      }
      if (window.turnstile && src.includes(TURNSTILE_SCRIPT_HINT)) {
        resolve();
        return;
      }
      const existing = [...document.scripts].find((el) => {
        const current = el.getAttribute("src") || el.src || "";
        return current === src || current.includes(src.replace(/^https?:/, ""));
      });
      if (existing) {
        if (existing.dataset.cgLoaded === "true") {
          resolve();
          return;
        }
        existing.addEventListener("load", () => {
          existing.dataset.cgLoaded = "true";
          resolve();
        }, { once: true });
        existing.addEventListener("error", () => resolve(), { once: true });
        return;
      }
      const script = document.createElement("script");
      script.src = src;
      script.async = true;
      script.addEventListener(
        "load",
        () => {
          script.dataset.cgLoaded = "true";
          resolve();
        },
        { once: true }
      );
      script.addEventListener("error", () => resolve(), { once: true });
      document.head.appendChild(script);
    });
  }

  function loadTurnstileScript(src) {
    if (window.turnstile) return Promise.resolve();
    return loadScriptOnce(src);
  }

  function pageHasFormOrTurnstile(scope) {
    const root = scope && scope.querySelector ? scope : document;
    return Boolean(
      root.querySelector(
        "form, .w-form, .cf-turnstile, .w-form-formrecaptcha, [data-form-validate], [data-turnstile-sitekey]"
      )
    );
  }

  function ensureFormSuccessWrappers(scope) {
    const root = scope && scope.querySelectorAll ? scope : document;
    root.querySelectorAll("form").forEach((form) => {
      let wrap = form.closest("div.w-form");
      if (!wrap) {
        wrap = document.createElement("div");
        wrap.className = "w-form";
        form.parentNode.insertBefore(wrap, form);
        wrap.appendChild(form);
      }

      if (!wrap.querySelector(":scope > .w-form-done")) {
        const done = document.createElement("div");
        done.className = "w-form-done";
        done.setAttribute("tabindex", "-1");
        done.innerHTML =
          "<div>Thank you! Your submission has been received!</div>";
        wrap.appendChild(done);
      }

      if (!wrap.querySelector(":scope > .w-form-fail")) {
        const fail = document.createElement("div");
        fail.className = "w-form-fail";
        fail.setAttribute("tabindex", "-1");
        fail.innerHTML =
          "<div>Oops! Something went wrong while submitting the form.</div>";
        wrap.appendChild(fail);
      }
    });
  }

  function isTurnstileFieldKey(key) {
    return key === "cf-turnstile-response" || key === "g-recaptcha-response";
  }

  function setCollectedField(fields, key, value) {
    if (!key || (isTurnstileFieldKey(key) && !value)) return;
    fields[key] = value;
  }

  function canonicalFieldAlias(input, name, dataName) {
    const type = (input.getAttribute("type") || "").toLowerCase();
    const tag = input.tagName.toLowerCase();
    const blob = `${name} ${dataName} ${input.id || ""}`.toLowerCase();
    if (isTurnstileFieldKey(name) || isTurnstileFieldKey(dataName)) return "";
    if (type === "email" || /(^|[\s_-])email([\s_-]|$)/.test(blob)) return "Email";
    if (type === "tel" || /(^|[\s_-])phone([\s_-]|$)/.test(blob)) return "Phone";
    if (type === "checkbox" && /\bconsent\b/.test(blob)) return "Consent";
    if (tag === "textarea" && /\bmessage\b/.test(blob)) return "Message";
    if (tag === "select" && /\btopic\b/.test(blob)) return "Topic";
    if (
      tag === "input" &&
      (type === "text" || type === "") &&
      (name === "Name" ||
        dataName === "Name" ||
        /(^|[\s_-])name$/.test(blob.trim()))
    ) {
      return "Name";
    }
    return "";
  }

  function collectWebflowFields(form) {
    const fields = {};
    form
      .querySelectorAll(
        'input:not([type="submit"]):not([type="file"]):not([type="button"]):not([type="reset"]), select, textarea'
      )
      .forEach((input, index) => {
        const type = (input.getAttribute("type") || "").toLowerCase();
        const name = input.getAttribute("name") || "";
        const dataName = input.getAttribute("data-name") || "";
        const rawKey = dataName || name || `Field ${index + 1}`;
        let value;
        if (type === "checkbox") {
          value = input.checked;
        } else if (type === "radio") {
          if (!input.checked) return;
          value = input.value;
        } else {
          value = input.value;
          if (typeof value === "string") value = value.trim();
        }
        if (isTurnstileFieldKey(rawKey) && !value) return;
        setCollectedField(fields, rawKey, value);
        if (name && name !== rawKey) setCollectedField(fields, name, value);
        if (dataName && dataName !== rawKey) {
          setCollectedField(fields, dataName, value);
        }
        const alias = canonicalFieldAlias(input, name, dataName);
        if (alias) setCollectedField(fields, alias, value);
      });
    return fields;
  }

  function showWebflowFormResult(form, success) {
    const wrap = form.closest("div.w-form") || form.parentElement;
    if (!wrap) return;
    const done = wrap.querySelector(":scope > .w-form-done");
    const fail = wrap.querySelector(":scope > .w-form-fail");
    form.style.display = success ? "none" : "";
    if (done) {
      done.style.display = success ? "block" : "none";
      if (success && typeof done.focus === "function") done.focus();
    }
    if (fail) {
      fail.style.display = success ? "none" : "block";
      if (!success && typeof fail.focus === "function") fail.focus();
    }
  }

  function formRedirectHref(form) {
    if (!form) return "";
    const wrap = form.closest("div.w-form");
    const hidden = form.querySelector(
      'input[name="redirect"], input[name="wf-redirect"], input[data-name="Redirect"]'
    );
    return (
      form.getAttribute("data-redirect") ||
      form.getAttribute("redirect") ||
      wrap?.getAttribute("data-redirect") ||
      wrap?.getAttribute("redirect") ||
      hidden?.value ||
      ""
    ).trim();
  }

  function navigateAfterFormSuccess(form) {
    const raw = formRedirectHref(form);
    if (!raw) {
      showWebflowFormResult(form, true);
      return;
    }

    let url;
    try {
      url = new URL(raw, window.location.href);
    } catch (err) {
      showWebflowFormResult(form, true);
      return;
    }

    const onSite = url.origin === window.location.origin;
    const next = onSite
      ? `${url.pathname}${url.search}${url.hash}`
      : url.href;

    if (
      onSite &&
      typeof barba !== "undefined" &&
      typeof barba.go === "function"
    ) {
      Promise.resolve(barba.go(next)).catch(() => {
        window.location.assign(next);
      });
      return;
    }

    window.location.assign(next);
  }

  function jqueryFormData(form) {
    const $ = window.jQuery;
    if (!$ || !form) return null;
    return $.data(form, WEBFLOW_FORM_DATA_KEY) || null;
  }

  function ensureJqueryFormData(form) {
    const $ = window.jQuery;
    if (!$ || !form) return null;
    let data = $.data(form, WEBFLOW_FORM_DATA_KEY);
    if (!data) {
      data = { form: $(form) };
      $.data(form, WEBFLOW_FORM_DATA_KEY, data);
    } else if (!data.form) {
      data.form = $(form);
    }
    return data;
  }

  function turnstileWidgetIdFor(form) {
    const data = jqueryFormData(form);
    return (
      data?.turnstileWidgetId ||
      form.dataset.cgTurnstileWidgetId ||
      form.querySelector("[data-cg-turnstile][data-widget-id]")?.getAttribute("data-widget-id") ||
      ""
    );
  }

  function persistTurnstileInput(form, token) {
    if (!form || !token) return;
    const nodes = form.querySelectorAll(
      "[name='cf-turnstile-response'], [name='g-recaptcha-response']"
    );
    if (nodes.length) {
      nodes.forEach((el) => {
        el.value = token;
      });
      return;
    }
    const input = document.createElement("input");
    input.type = "hidden";
    input.name = "cf-turnstile-response";
    input.value = token;
    form.appendChild(input);
  }

  function rememberTurnstile(form, token, widgetId) {
    const data = ensureJqueryFormData(form);
    if (token) {
      form.dataset.cgTurnstileToken = token;
      if (data) data.turnstileToken = token;
      persistTurnstileInput(form, token);
    }
    if (widgetId) {
      form.dataset.cgTurnstileWidgetId = widgetId;
      if (data) data.turnstileWidgetId = widgetId;
    }
  }

  function turnstileTokenFor(form) {
    const data = jqueryFormData(form);
    const stored = data?.turnstileToken || form.dataset.cgTurnstileToken || "";
    if (stored) {
      persistTurnstileInput(form, stored);
      return stored;
    }

    const api = window.turnstile;
    const widgetId = turnstileWidgetIdFor(form);
    if (widgetId && api && typeof api.getResponse === "function") {
      try {
        const response = api.getResponse(widgetId);
        if (response) {
          rememberTurnstile(form, response, widgetId);
          return response;
        }
      } catch (err) {
        /* widget not live on this form */
      }
    }

    const hidden = form.querySelector(
      "[name='cf-turnstile-response'], [name='g-recaptcha-response']"
    );
    const value = hidden?.value || "";
    if (value) rememberTurnstile(form, value, widgetId);
    return value;
  }

  function resetTurnstileAfterFail(form) {
    const widgetId = turnstileWidgetIdFor(form);
    const data = jqueryFormData(form);
    if (data) data.turnstileToken = undefined;
    delete form.dataset.cgTurnstileToken;
    form
      .querySelectorAll("input[type='hidden'][name='cf-turnstile-response']")
      .forEach((el) => {
        if (!el.closest("[data-cg-turnstile], .cf-turnstile, .w-form-formrecaptcha")) {
          el.value = "";
        }
      });
    if (
      widgetId &&
      window.turnstile?.reset &&
      form.hasAttribute("data-wf-turnstile-reset")
    ) {
      try {
        window.turnstile.reset(widgetId);
      } catch (err) {
        /* reset after fail */
      }
    }
  }

  function postWebflowForm(form) {
    if (form.dataset.cgSubmitting === "true") return;
    const sitekey = form.getAttribute("data-turnstile-sitekey");
    const token = turnstileTokenFor(form);
    if (sitekey && !token) {
      showWebflowFormResult(form, false);
      return;
    }
    form.dataset.cgSubmitting = "true";

    const siteId = document.documentElement.getAttribute("data-wf-site") || "";
    const endpoint = `https://webflow.com/api/v1/form/${siteId}`;
    const fields = collectWebflowFields(form);
    if (token) {
      fields["cf-turnstile-response"] = token;
      fields["g-recaptcha-response"] = token;
    }

    const html = document.documentElement;
    const payload = {
      name:
        form.getAttribute("data-name") ||
        form.getAttribute("name") ||
        "Untitled Form",
      pageId: form.getAttribute("data-wf-page-id") || "",
      elementId: form.getAttribute("data-wf-element-id") || "",
      domain:
        html.getAttribute("data-wf-private-hosting") === "true"
          ? null
          : html.getAttribute("data-wf-domain") || null,
      collectionId: html.getAttribute("data-wf-collection") || null,
      itemSlug: html.getAttribute("data-wf-item-slug") || null,
      source: window.location.href,
      test: Boolean(window.Webflow?.env?.()),
      fields,
      fileUploads: {},
      trackingCookies: {},
      dolphin: /pass[\s-_]?(word|code)|secret|login|credentials/i.test(
        form.innerHTML
      ),
    };

    const finish = (success) => {
      form.dataset.cgSubmitting = "false";
      if (success) {
        const wrap = form.closest("div.w-form");
        const fail = wrap?.querySelector(":scope > .w-form-fail");
        if (fail) fail.style.display = "none";
        navigateAfterFormSuccess(form);
        return;
      }
      showWebflowFormResult(form, false);
      resetTurnstileAfterFail(form);
    };

    const $ = window.jQuery;
    if ($ && typeof $.ajax === "function") {
      $.ajax({
        url: endpoint,
        type: "POST",
        data: payload,
        dataType: "json",
        crossDomain: true,
      })
        .done((res) => finish(Boolean(res && res.code === 200)))
        .fail(() => finish(false));
      return;
    }

    const body = new URLSearchParams();
    Object.entries(payload).forEach(([key, value]) => {
      if (value && typeof value === "object") {
        Object.entries(value).forEach(([inner, innerValue]) => {
          body.append(
            `${key}[${inner}]`,
            innerValue == null ? "" : String(innerValue)
          );
        });
        return;
      }
      if (value == null) return;
      body.append(key, String(value));
    });

    fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8",
      },
      body,
    })
      .then(async (res) => {
        const payloadRes = await res.json().catch(() => ({}));
        finish(Boolean(res.ok && payloadRes && payloadRes.code === 200));
      })
      .catch(() => finish(false));
  }

  function submitWebflowFormAjax(form) {
    if (form.dataset.cgSubmitting === "true") return;

    const sitekey = form.getAttribute("data-turnstile-sitekey");
    if (!sitekey) {
      postWebflowForm(form);
      return;
    }

    const tryPost = (tries) => {
      const token = turnstileTokenFor(form);
      if (token) {
        postWebflowForm(form);
        return;
      }
      if (tries === 0 || tries % 8 === 0) injectTurnstileForWebflow();
      if (tries > 80) {
        showWebflowFormResult(form, false);
        return;
      }
      setTimeout(() => tryPost(tries + 1), 100);
    };

    tryPost(0);
  }

  function bindNativeGetGuard() {
    if (document.documentElement.dataset.cgFormGuard === "true") return;
    document.documentElement.dataset.cgFormGuard = "true";
    document.addEventListener(
      "submit",
      (event) => {
        const form = event.target;
        if (!(form instanceof HTMLFormElement)) return;
        if (
          !form.closest(".w-form") &&
          !form.hasAttribute("data-turnstile-sitekey") &&
          !form.closest("[data-form-validate]")
        ) {
          return;
        }
        event.preventDefault();
        event.stopImmediatePropagation();
        submitWebflowFormAjax(form);
      },
      true
    );
  }

  function enableWebflowSubmit(form, data, token, widgetId) {
    rememberTurnstile(form, token, widgetId);
    const $ = window.jQuery;
    const $form = $ ? $(form) : null;
    const btn = data?.form
      ? data.form.find(':input[type="submit"]')
      : $form
        ? $form.find(':input[type="submit"]')
        : null;
    if (btn && btn.prop) {
      btn.prop("disabled", false);
      btn.removeClass("w-form-loading");
    }
    if ($form) $form.closest(".w-form").removeClass("w-form-loading");
    form?.querySelectorAll('input[type="submit"]').forEach((input) => {
      input.disabled = false;
      input.classList.remove("w-form-loading");
    });
  }

  function formHasLiveTurnstileWidget(form) {
    return Boolean(
      form.querySelector(
        "[data-cg-turnstile] iframe, .cf-turnstile iframe, .w-form-formrecaptcha iframe, iframe[src*='challenges.cloudflare.com']"
      ) || turnstileTokenFor(form)
    );
  }

  function injectTurnstileForWebflow() {
    const api = window.turnstile;
    if (!api || typeof api.render !== "function") return;

    document
      .querySelectorAll(".w-form form, form[data-turnstile-sitekey]")
      .forEach((form) => {
        const sitekey = form.getAttribute("data-turnstile-sitekey");
        if (!sitekey) return;

        const data = ensureJqueryFormData(form);
        const existingToken = turnstileTokenFor(form);

        form.querySelectorAll('input[type="submit"]').forEach((input) => {
          if (!existingToken) input.disabled = true;
        });

        if (existingToken) {
          enableWebflowSubmit(
            form,
            data,
            existingToken,
            turnstileWidgetIdFor(form)
          );
          return;
        }

        form.querySelectorAll("[data-cg-turnstile]").forEach((el) => {
          const live =
            el.querySelector("iframe") || el.getAttribute("data-widget-id");
          if (!live) el.remove();
        });

        if (formHasLiveTurnstileWidget(form)) {
          const widgetId = turnstileWidgetIdFor(form);
          if (widgetId && typeof api.getResponse === "function") {
            try {
              const existing = api.getResponse(widgetId);
              if (existing) {
                enableWebflowSubmit(form, data, existing, widgetId);
                return;
              }
            } catch (err) {
              /* no live widget for this form */
            }
          }
          return;
        }

        if (form.querySelector("[data-cg-turnstile][data-widget-id]")) return;

        const box = document.createElement("div");
        box.setAttribute("data-cg-turnstile", "");
        form.appendChild(box);

        try {
          const id = api.render(box, {
            sitekey,
            callback: (token) => {
              enableWebflowSubmit(form, ensureJqueryFormData(form), token, id);
            },
            "error-callback": () => {
              try {
                box.remove();
              } catch (err) {
                /* widget gone */
              }
            },
          });
          if (id) {
            box.setAttribute("data-widget-id", id);
            rememberTurnstile(form, null, id);
          } else {
            box.remove();
          }
        } catch (err) {
          try {
            box.remove();
          } catch (removeErr) {
            /* render failed */
          }
        }
      });
  }

  function triggerWebflowTurnstileReady() {
    const $ = window.jQuery;
    if ($) {
      $(document).trigger("TURNSTILE_LOADED");
    }
    document.dispatchEvent(new Event("TURNSTILE_LOADED"));
  }

  function reinitWebflowForms() {
    const forms = webflowModule("forms");
    if (!forms) return;
    try {
      if (typeof forms.destroy === "function") forms.destroy();
    } catch (err) {
      /* forms has no destroy; Webflow.destroy handles module teardown */
    }
    try {
      if (typeof forms.ready === "function") forms.ready();
      else if (typeof forms.init === "function") forms.init();
    } catch (err) {
      /* no form nodes */
    }
  }

  function resetWebflow(data) {
    const nextHtml = data?.next?.html;
    const nextDoc = parseHtmlDocument(nextHtml);
    syncWebflowPageId(nextDoc || nextHtml);

    if (window.Webflow && window.Webflow.require) {
      window.Webflow.destroy();
      window.Webflow.ready();
      webflowModule("ix2")?.init?.();
    }
  }

  /**
   * Home has no form, so its webflow.*.js chunk omits the forms module and
   * Turnstile. Barba copies the form HTML only. Do not load the form-page
   * webpack chunk (it redefines window.Webflow). Own submit: preventDefault
   * the GET, render Turnstile onto that form, wait for a token, POST unique
   * name + data-name fields to https://webflow.com/api/v1/form/{data-wf-site}.
   * Webflow returns 422 (pink .w-form-fail) without a live Turnstile token.
   * After code 200, follow the form's data-redirect / redirect (Barba on-site,
   * location for a full URL) so Leeds and Manchester thank-you pages fire.
   */
  function initWebflowFormsAndTurnstile(data) {
    const nextHtml = data?.next?.html;
    const nextDoc = parseHtmlDocument(nextHtml);
    syncWebflowPageId(nextDoc || nextHtml);
    bindNativeGetGuard();

    const container = data?.next?.container || document;
    const needsForms =
      pageHasFormOrTurnstile(container) || pageHasFormOrTurnstile(nextDoc);

    if (!needsForms) {
      reinitWebflowForms();
      return Promise.resolve();
    }

    ensureFormSuccessWrappers(container);

    return loadTurnstileScript(findTurnstileSrc(nextDoc)).then(() => {
      reinitWebflowForms();
      triggerWebflowTurnstileReady();

      const run = () => {
        injectTurnstileForWebflow();
      };
      if (window.turnstile && typeof window.turnstile.ready === "function") {
        window.turnstile.ready(run);
      } else {
        run();
      }
      requestAnimationFrame(run);
    });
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

  function isNavBurgerViewport() {
    return window.matchMedia(NAV_BURGER_MQ).matches;
  }

  function lockNavScroll() {
    document.documentElement.setAttribute("data-nav-lock", "true");
    stopLenis();
  }

  function unlockNavScroll() {
    document.documentElement.removeAttribute("data-nav-lock");
  }

  function syncNavMenuInert(nav) {
    const collapse = nav.querySelector(".nav_collapse");
    if (!collapse) return;
    const burger = isNavBurgerViewport();
    const open = nav.getAttribute("data-nav-open") === "true";
    collapse.toggleAttribute("inert", burger && !open);
    if (burger) collapse.setAttribute("data-lenis-prevent", "");
    else collapse.removeAttribute("data-lenis-prevent");
  }

  function setNavOpen(nav, open, { resumeScroll = true } = {}) {
    const toggle = nav.querySelector("[data-nav-toggle]");
    nav.setAttribute("data-nav-open", open ? "true" : "false");
    nav.setAttribute(
      "data-navigation-status",
      open ? "active" : "not-active"
    );
    toggle?.setAttribute("aria-expanded", open ? "true" : "false");
    toggle?.setAttribute("aria-label", open ? "Close menu" : "Menu");
    syncNavMenuInert(nav);
    if (open) {
      nav.setAttribute("data-nav-location", "false");
      nav
        .querySelector("[data-nav-location-toggle]")
        ?.setAttribute("aria-expanded", "false");
      lockNavScroll();
    } else {
      unlockNavScroll();
      if (resumeScroll) startLenis();
    }
  }

  function closeNavChrome({ resumeScroll = true } = {}) {
    document.querySelectorAll("[data-nav]").forEach((nav) => {
      setNavOpen(nav, false, { resumeScroll });
      nav.setAttribute("data-nav-location", "false");
      nav
        .querySelectorAll("[data-nav-toggle], [data-nav-location-toggle]")
        .forEach((btn) => {
          btn.setAttribute("aria-expanded", "false");
        });
    });
  }

  function getNavFocusables(nav) {
    const selector =
      'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])';
    return [...nav.querySelectorAll(selector)].filter((el) => {
      if (el.closest("[inert]")) return false;
      const style = window.getComputedStyle(el);
      return style.display !== "none" && style.visibility !== "hidden";
    });
  }

  /**
   * Centered Scaling Navigation Bar by Osmo
   * https://www.osmo.supply/resource/centered-scaling-navigation-bar
   * Motion (status, toggle/close, item delay, ESC, Lenis stop) kept.
   * The glass pill height-reveals the menu (0fr→1fr slot). Full clone
   * would fight Condition chrome.
   */
  function initCenteredScalingNavigationBar(nav) {
    if (!nav) return;

    const collapse = nav.querySelector(".nav_collapse");
    if (collapse && !collapse.id) collapse.id = NAV_MENU_ID;

    if (collapse && !collapse.querySelector("[data-navigation-slot]")) {
      const slot = document.createElement("div");
      slot.setAttribute("data-navigation-slot", "");
      while (collapse.firstChild) slot.appendChild(collapse.firstChild);
      collapse.appendChild(slot);
    }

    if (nav.getAttribute("data-navigation-status") == null) {
      nav.setAttribute("data-navigation-status", "not-active");
    }

    bindVisibleNavItems(nav);

    if (!nav.querySelector("[data-navigation-bg]")) {
      const bg = document.createElement("div");
      bg.setAttribute("data-navigation-bg", "");
      bg.setAttribute("data-navigation-toggle", "close");
      bg.setAttribute("aria-hidden", "true");
      nav.insertBefore(bg, nav.firstChild);
    }

    const toggle = nav.querySelector("[data-nav-toggle]");
    if (toggle) {
      toggle.setAttribute("data-navigation-toggle", "toggle");
      toggle.setAttribute("aria-controls", collapse?.id || NAV_MENU_ID);
    }

    syncNavMenuInert(nav);
  }

  let navCondenseBound = false;

  function clearNavCondense(nav) {
    if (hasScrollTrigger) {
      ScrollTrigger.getById(NAV_ST_ID)?.kill();
    }
    if (!nav) return;
    nav.style.removeProperty("--nav-progress");
    nav.removeAttribute("data-nav-condensed");
    nav.removeAttribute("data-nav-st");
  }

  function bindNavCondenseTrigger(nav) {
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

  function syncNavCondense() {
    const nav = getNav();
    if (!nav || !hasScrollTrigger) return;
    clearNavCondense(nav);
    if (isNavBurgerViewport()) return;
    bindNavCondenseTrigger(nav);
  }

  function initNavCondense() {
    const nav = getNav();
    if (!nav) return;

    if (!hasScrollTrigger) return;

    syncNavCondense();
    if (navCondenseBound) return;
    navCondenseBound = true;
    window.matchMedia(NAV_BURGER_MQ).addEventListener?.("change", () => {
      syncNavCondense();
    });
  }

  function initNavChrome() {
    const nav = getNav();
    if (!nav || nav.dataset.navBound === "true") return;
    nav.dataset.navBound = "true";

    initCenteredScalingNavigationBar(nav);

    const toggle = nav.querySelector("[data-nav-toggle]");
    const locationRoot = nav.querySelector(".nav_location");
    const locationToggle = nav.querySelector("[data-nav-location-toggle]");

    const setLocationOpen = (open) => {
      nav.setAttribute("data-nav-location", open ? "true" : "false");
      locationToggle?.setAttribute("aria-expanded", open ? "true" : "false");
    };

    nav.querySelectorAll('[data-navigation-toggle="toggle"]').forEach((btn) => {
      btn.addEventListener("click", (event) => {
        event.preventDefault();
        const open = nav.getAttribute("data-navigation-status") === "active";
        setNavOpen(nav, !open);
        if (open) btn.focus?.();
      });
    });

    nav.querySelectorAll('[data-navigation-toggle="close"]').forEach((btn) => {
      btn.addEventListener("click", () => {
        setNavOpen(nav, false);
        toggle?.focus?.();
      });
    });

    locationToggle?.addEventListener("click", (event) => {
      event.preventDefault();
      event.stopPropagation();
      const open = nav.getAttribute("data-nav-location") === "true";
      setLocationOpen(!open);
    });

    locationToggle?.addEventListener("keydown", (event) => {
      if (event.key !== " ") return;
      event.preventDefault();
      const open = nav.getAttribute("data-nav-location") === "true";
      setLocationOpen(!open);
    });

    nav.addEventListener("keydown", (event) => {
      if (event.key === "Escape" || event.keyCode === 27) {
        if (nav.getAttribute("data-navigation-status") === "active") {
          setNavOpen(nav, false);
          toggle?.focus?.();
          event.preventDefault();
          return;
        }
        setLocationOpen(false);
        if (locationRoot?.contains(document.activeElement)) {
          locationToggle?.focus();
        }
        return;
      }

      if (event.key !== "Tab") return;
      if (nav.getAttribute("data-navigation-status") !== "active") return;
      if (!isNavBurgerViewport()) return;

      const focusables = getNavFocusables(nav);
      if (!focusables.length) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    });

    document.addEventListener("keydown", (event) => {
      if (event.key !== "Escape" && event.keyCode !== 27) return;
      if (nav.getAttribute("data-navigation-status") !== "active") return;
      setNavOpen(nav, false);
      toggle?.focus?.();
    });

    document.addEventListener("click", (event) => {
      if (locationRoot?.contains(event.target)) return;
      setLocationOpen(false);
    });

    document.addEventListener("focusin", (event) => {
      if (nav.getAttribute("data-navigation-status") === "active") {
        if (!nav.contains(event.target)) {
          const focusables = getNavFocusables(nav);
          focusables[0]?.focus();
        }
        return;
      }
      if (locationRoot?.contains(event.target)) return;
      setLocationOpen(false);
    });

    locationRoot?.querySelectorAll(".nav_location-link").forEach((link) => {
      link.addEventListener("click", () => setLocationOpen(false));
    });

    nav.querySelectorAll(".nav_collapse a").forEach((link) => {
      link.addEventListener("click", () => setNavOpen(nav, false));
    });

    const burgerMq = window.matchMedia(NAV_BURGER_MQ);
    const onBurgerMq = (event) => {
      if (event.matches) {
        syncNavMenuInert(nav);
        return;
      }
      setNavOpen(nav, false);
      syncNavMenuInert(nav);
    };
    burgerMq.addEventListener?.("change", onBurgerMq);
  }

  function closeNavLocation() {
    document.querySelectorAll("[data-nav]").forEach((nav) => {
      nav.setAttribute("data-nav-location", "false");
      nav
        .querySelector("[data-nav-location-toggle]")
        ?.setAttribute("aria-expanded", "false");
    });
  }

  /**
   * Barba does not require a unique namespace. Duplicates of Blank inner
   * keep `page`. If the attribute is missing, set that same default so
   * Rickie never has to add `data-barba-namespace`.
   */
  function ensureBarbaNamespace(root) {
    const el =
      (root &&
      root.getAttribute &&
      root.getAttribute("data-barba") === "container"
        ? root
        : null) ||
      root?.querySelector?.("[data-barba='container']") ||
      document.querySelector("[data-barba='container']");
    if (!el) return el;
    if (!(el.getAttribute("data-barba-namespace") || "").trim()) {
      el.setAttribute("data-barba-namespace", "page");
    }
    return el;
  }

  function isManchesterPage(container) {
    const scope = container && container.getAttribute ? container : document;
    const ns =
      scope.getAttribute?.("data-barba-namespace") ||
      document
        .querySelector("[data-barba='container']")
        ?.getAttribute("data-barba-namespace") ||
      "";
    if (ns === "manchester") return true;
    const path = window.location.pathname || "";
    return /\/manchester(?:\/|$)/i.test(path);
  }

  function setNavLocationLabel(label) {
    document.querySelectorAll("[data-nav] .nav_location-label").forEach((el) => {
      const current = (el.textContent || "").replace(/\s+/g, " ").trim();
      if (current === label) return;
      delete el.dataset.navCharsBound;
      el.textContent = label;
      splitNavChars(el, 0.01);
    });
  }

  const MANCHESTER_NAV_LINKS = [
    { href: "/manchester#overview", label: "Overview" },
    { href: "/manchester#membership", label: "Membership" },
    { href: "/manchester#classes", label: "Classes" },
    { href: "/manchester#find-us", label: "Find us" },
  ];

  function currentNavLocation(container) {
    return isManchesterPage(container) ? "manchester" : "leeds";
  }

  function bindVisibleNavItems(nav) {
    if (!nav) return;
    const location =
      document.documentElement.getAttribute("data-site-location") || "leeds";
    const all = nav.querySelectorAll(
      ".nav_collapse .nav_link, .nav_collapse .nav_actions .button"
    );
    all.forEach((item) => {
      item.removeAttribute("data-navigation-item");
      item.style.transitionDelay = "";
    });
    const scoped = nav.querySelectorAll(
      `.nav_collapse [data-nav-menu="${location}"] .nav_link, .nav_collapse [data-nav-menu="${location}"] .button`
    );
    const items = scoped.length ? scoped : all;
    items.forEach((item, index) => {
      item.setAttribute("data-navigation-item", "");
      item.style.transitionDelay = `${index * 0.05}s`;
    });
  }

  function ensureManchesterNav() {
    document.querySelectorAll("[data-nav]").forEach((nav) => {
      if (nav.querySelector('[data-nav-menu="manchester"]')) return;
      const links = nav.querySelector(".nav_links");
      const actions = nav.querySelector(".nav_actions");
      if (!links || !actions) return;

      if (!links.hasAttribute("data-nav-menu")) {
        links.setAttribute("data-nav-menu", "leeds");
      }
      if (!actions.hasAttribute("data-nav-menu")) {
        actions.setAttribute("data-nav-menu", "leeds");
      }

      const manLinks = links.cloneNode(false);
      manLinks.setAttribute("data-nav-menu", "manchester");
      MANCHESTER_NAV_LINKS.forEach(({ href, label }) => {
        const a = document.createElement("a");
        a.className = "nav_link";
        a.setAttribute("href", href);
        a.textContent = label;
        manLinks.appendChild(a);
      });
      links.after(manLinks);

      const manActions = actions.cloneNode(false);
      manActions.setAttribute("data-nav-menu", "manchester");
      const enquire = document.createElement("a");
      enquire.className = "button is-teal";
      enquire.setAttribute("href", "/manchester#talk-to-us");
      enquire.textContent = "Enquire";
      manActions.appendChild(enquire);
      actions.after(manActions);
    });
  }

  function samePath(a, b) {
    const normalize = (path) => (path || "/").replace(/\/+$/, "") || "/";
    return normalize(a) === normalize(b);
  }

  const MANCHESTER_HASH_FALLBACKS = {
    overview: ["overview"],
    membership: ["membership", "train-your-way"],
    classes: ["classes", "technogym"],
    "find-us": ["find-us"],
    "talk-to-us": ["talk-to-us"],
  };

  function navHashTarget(href) {
    try {
      const url = new URL(href, window.location.href);
      if (!samePath(url.pathname, window.location.pathname)) return null;
      const id = decodeURIComponent((url.hash || "").slice(1));
      const ids = MANCHESTER_HASH_FALLBACKS[id] || (id ? [id] : []);
      for (const candidate of ids) {
        const el = document.getElementById(candidate);
        if (el) return el;
      }
      if (id === "overview" || !id) {
        return document.querySelector("main[data-barba='container']");
      }
      return null;
    } catch (err) {
      return null;
    }
  }

  function scrollToHashTarget(target) {
    if (!target) return;
    const el = target.closest("section") || target;
    const nav = getNav();
    const navH = nav ? Math.ceil(nav.getBoundingClientRect().height) : 0;
    const offset = Math.max(96, navH + 24);
    const top =
      el.getBoundingClientRect().top +
      (window.scrollY || window.pageYOffset || 0) -
      offset;
    if (hasLenis && lenis && typeof lenis.scrollTo === "function") {
      lenis.scrollTo(top, { immediate: false });
      return;
    }
    window.scrollTo({ top, behavior: "smooth" });
  }

  function scrollToLocationHash() {
    const id = (window.location.hash || "").replace(/^#/, "");
    if (!id) return;
    const target = document.getElementById(id);
    if (target) scrollToHashTarget(target);
  }

  function bindManchesterHashLinks() {
    document.querySelectorAll("[data-nav]").forEach((nav) => {
      nav
        .querySelectorAll('[data-nav-menu="manchester"] a[href]')
        .forEach((link) => {
          if (link.dataset.navHashBound === "true") return;
          link.dataset.navHashBound = "true";
          link.addEventListener("click", (event) => {
            const href = link.getAttribute("href") || "";
            try {
              const url = new URL(href, window.location.href);
              if (!samePath(url.pathname, window.location.pathname)) return;
            } catch (err) {
              return;
            }
            event.preventDefault();
            const hashIndex = href.indexOf("#");
            const hash = hashIndex >= 0 ? href.slice(hashIndex) : "";
            if (window.history && window.history.replaceState) {
              window.history.replaceState(null, "", hash || window.location.pathname);
            }
            setNavOpen(nav, false);
            setManchesterCurrentLink(link);
            const target = navHashTarget(href);
            if (target) scrollToHashTarget(target);
            else if (hasLenis && lenis && typeof lenis.scrollTo === "function") {
              lenis.scrollTo(0, { immediate: false });
            } else {
              window.scrollTo({ top: 0, behavior: "smooth" });
            }
          });
        });
    });
  }

  function syncNavMenu(container) {
    const location = currentNavLocation(container);
    document.querySelectorAll("[data-nav] [data-nav-menu]").forEach((menu) => {
      const show = menu.getAttribute("data-nav-menu") === location;
      menu.toggleAttribute("inert", !show);
      menu.setAttribute("aria-hidden", show ? "false" : "true");
    });
    if (location === "manchester") {
      checkManchesterCurrentSection();
    } else {
      setManchesterCurrentLink(null);
    }
    document.querySelectorAll("[data-nav]").forEach(bindVisibleNavItems);
  }

  function manchesterNavLinks() {
    return document.querySelectorAll(
      "[data-nav] [data-nav-menu='manchester'] a[href]"
    );
  }

  function manchesterLinkHash(link) {
    const href = link.getAttribute("href") || "";
    const hashIndex = href.indexOf("#");
    if (hashIndex < 0) return "overview";
    return decodeURIComponent(href.slice(hashIndex + 1)).toLowerCase();
  }

  function setManchesterCurrentLink(activeLink) {
    const activeHash = activeLink ? manchesterLinkHash(activeLink) : "";
    manchesterNavLinks().forEach((link) => {
      const current = Boolean(activeHash) && manchesterLinkHash(link) === activeHash;
      link.classList.toggle("is-active", current);
      link.classList.toggle("w--current", current);
      if (current) link.setAttribute("aria-current", "page");
      else link.removeAttribute("aria-current");
    });
  }

  /**
   * Osmo Check Section Theme on Scroll
   * https://www.osmo.supply/resource/check-section-theme-on-scroll
   * Same rAF + nav-offset detection, applied to Manchester in-page links.
   * Current treatment is existing .nav_link is-active / aria-current teal.
   */
  let manchesterCurrentTicking = false;
  let manchesterCurrentBound = false;

  function checkManchesterCurrentSection() {
    if (!isManchesterPage()) {
      setManchesterCurrentLink(null);
      manchesterCurrentTicking = false;
      return;
    }

    const nav = getNav();
    const themeObserverOffset = nav ? nav.offsetHeight / 2 : 0;
    const links = Array.from(manchesterNavLinks());
    const entries = [];
    const seen = new Set();
    links.forEach((link) => {
      const target = navHashTarget(link.getAttribute("href") || "");
      if (!target) return;
      const section = target.closest("section") || target;
      if (seen.has(section)) return;
      seen.add(section);
      entries.push({ link, section });
    });

    let activeLink = entries[0]?.link || null;
    let matched = false;
    for (const entry of entries) {
      const rect = entry.section.getBoundingClientRect();
      if (
        rect.top <= themeObserverOffset &&
        rect.bottom >= themeObserverOffset
      ) {
        activeLink = entry.link;
        matched = true;
        break;
      }
    }
    if (!matched && entries.length) {
      const firstTop = entries[0].section.getBoundingClientRect().top;
      if (firstTop > themeObserverOffset) activeLink = entries[0].link;
      else activeLink = entries[entries.length - 1].link;
    }

    setManchesterCurrentLink(activeLink);
    manchesterCurrentTicking = false;
  }

  function onManchesterCurrentScroll() {
    if (manchesterCurrentTicking) return;
    manchesterCurrentTicking = true;
    window.requestAnimationFrame(checkManchesterCurrentSection);
  }

  function initManchesterCurrentSection() {
    if (!manchesterCurrentBound) {
      manchesterCurrentBound = true;
      window.addEventListener("scroll", onManchesterCurrentScroll, {
        passive: true,
      });
      window.addEventListener("resize", onManchesterCurrentScroll);
      if (hasLenis && lenis) {
        lenis.on("scroll", onManchesterCurrentScroll);
      }
    }
    checkManchesterCurrentSection();
  }

  function ensureEventsHideEmpty(root) {
    const scope = root && root.querySelectorAll ? root : document;
    scope.querySelectorAll(".section.is-events").forEach((section) => {
      if (!section.hasAttribute("data-hide-empty")) {
        section.setAttribute("data-hide-empty", "");
      }
    });
  }

  function syncNavLocation(container) {
    const manchester = isManchesterPage(container);
    setNavLocationLabel(manchester ? "Manchester" : "Leeds");
    document.querySelectorAll("[data-nav] .nav_location-link").forEach((link) => {
      const href = (link.getAttribute("href") || "").toLowerCase();
      const isManLink = href.includes("manchester");
      const active = manchester ? isManLink : !isManLink;
      link.classList.toggle("is-active", active);
      if (active) link.setAttribute("aria-current", "page");
      else link.removeAttribute("aria-current");
    });
    syncFooterLocation(container);
    syncNavMenu(container);
  }

  function syncFooterLocation(container) {
    const manchester = isManchesterPage(container);
    document.documentElement.setAttribute(
      "data-site-location",
      manchester ? "manchester" : "leeds"
    );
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
        "[data-nav] a.nav_link, [data-nav] .nav_location-label, a.footer_link, a.footer_credits-item[href^='/']"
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
    ensureManchesterNav();
    syncNavLocation();
    initNavChrome();
    initNavLinkStagger();
    initNavCondense();
    bindManchesterHashLinks();
    initManchesterCurrentSection();
    ensureEventsHideEmpty();
  }

  /**
   * Osmo Basic Filter Setup
   * https://www.osmo.supply/resource/basic-filter-setup
   */
  function initFilterBasic(root) {
    const scope = root && root.querySelectorAll ? root : document;
    const groups = scope.querySelectorAll("[data-filter-group]");

    groups.forEach((group) => {
      if (group.dataset.osmoFilterReady === "true") return;
      group.dataset.osmoFilterReady = "true";

      const buttons = group.querySelectorAll("[data-filter-target]");
      const items = group.querySelectorAll("[data-filter-name]");
      const transitionDelay = 300;

      const updateStatus = (element, shouldBeActive) => {
        element.setAttribute(
          "data-filter-status",
          shouldBeActive ? "active" : "not-active"
        );
        element.setAttribute("aria-hidden", shouldBeActive ? "false" : "true");
      };

      const handleFilter = (target) => {
        items.forEach((item) => {
          const shouldBeActive =
            target === "all" || item.getAttribute("data-filter-name") === target;
          const currentStatus = item.getAttribute("data-filter-status");
          if (currentStatus === "active") {
            item.setAttribute("data-filter-status", "transition-out");
            setTimeout(() => updateStatus(item, shouldBeActive), transitionDelay);
          } else {
            setTimeout(() => updateStatus(item, shouldBeActive), transitionDelay);
          }
        });

        buttons.forEach((button) => {
          const isActive = button.getAttribute("data-filter-target") === target;
          button.setAttribute(
            "data-filter-status",
            isActive ? "active" : "not-active"
          );
          button.setAttribute("aria-pressed", isActive ? "true" : "false");
          button.classList.toggle("is-selected", isActive);
        });
      };

      buttons.forEach((button) => {
        const activate = () => {
          const target = button.getAttribute("data-filter-target");
          if (button.getAttribute("data-filter-status") === "active") return;
          handleFilter(target);
        };
        button.addEventListener("click", activate);
        button.addEventListener("keydown", (event) => {
          if (event.key !== "Enter" && event.key !== " ") return;
          event.preventDefault();
          activate();
        });
      });
    });
  }

  /**
   * Osmo Live Form Validation (Advanced)
   * https://www.osmo.supply/resource/live-form-validation-advanced
   */
  function initAdvancedFormValidation(root) {
    const scope = root && root.querySelectorAll ? root : document;
    const forms = scope.querySelectorAll("[data-form-validate]");

    forms.forEach((formContainer) => {
      if (formContainer.dataset.osmoFormReady === "true") return;
      formContainer.dataset.osmoFormReady = "true";

      const startTime = new Date().getTime();
      const form = formContainer.querySelector("form");
      if (!form) return;

      const validateFields = form.querySelectorAll("[data-validate]");
      const dataSubmit = form.querySelector("[data-submit]");
      if (!dataSubmit) return;

      const realSubmitInput = dataSubmit.querySelector('input[type="submit"]');
      if (!realSubmitInput) return;

      function isSpam() {
        return new Date().getTime() - startTime < 5000;
      }

      validateFields.forEach(function (fieldGroup) {
        const select = fieldGroup.querySelector("select");
        if (!select) return;
        select.querySelectorAll("option").forEach(function (option) {
          if (
            option.value === "" ||
            option.value === "disabled" ||
            option.value === "null" ||
            option.value === "false"
          ) {
            option.setAttribute("disabled", "disabled");
          }
        });
      });

      function isValid(fieldGroup) {
        const radioCheckGroup = fieldGroup.querySelector("[data-radiocheck-group]");
        if (radioCheckGroup) {
          const inputs = radioCheckGroup.querySelectorAll(
            'input[type="radio"], input[type="checkbox"]'
          );
          const checkedInputs = radioCheckGroup.querySelectorAll("input:checked");
          const min = parseInt(radioCheckGroup.getAttribute("min")) || 1;
          const max = parseInt(radioCheckGroup.getAttribute("max")) || inputs.length;
          const checkedCount = checkedInputs.length;
          if (inputs[0]?.type === "radio") return checkedCount >= 1;
          if (inputs.length === 1) return inputs[0].checked;
          return checkedCount >= min && checkedCount <= max;
        }
        const input = fieldGroup.querySelector("input, textarea, select");
        if (!input) return false;
        let valid = true;
        const min = parseInt(input.getAttribute("min")) || 0;
        const max = parseInt(input.getAttribute("max")) || Infinity;
        const value = input.value.trim();
        const length = value.length;
        if (input.tagName.toLowerCase() === "select") {
          if (
            value === "" ||
            value === "disabled" ||
            value === "null" ||
            value === "false"
          ) {
            valid = false;
          }
        } else if (input.type === "email") {
          valid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
        } else {
          if (input.hasAttribute("min") && length < min) valid = false;
          if (input.hasAttribute("max") && length > max) valid = false;
        }
        return valid;
      }

      function updateFieldStatus(fieldGroup) {
        const radioCheckGroup = fieldGroup.querySelector("[data-radiocheck-group]");
        if (radioCheckGroup) {
          const inputs = radioCheckGroup.querySelectorAll(
            'input[type="radio"], input[type="checkbox"]'
          );
          const checkedInputs = radioCheckGroup.querySelectorAll("input:checked");
          fieldGroup.classList.toggle("is--filled", checkedInputs.length > 0);
          const valid = isValid(fieldGroup);
          if (valid) {
            fieldGroup.classList.add("is--success");
            fieldGroup.classList.remove("is--error");
          } else {
            fieldGroup.classList.remove("is--success");
            const started = Array.from(inputs).some(
              (input) => input.__validationStarted
            );
            fieldGroup.classList.toggle("is--error", started);
          }
          return;
        }
        const input = fieldGroup.querySelector("input, textarea, select");
        if (!input) return;
        const value = input.value.trim();
        fieldGroup.classList.toggle("is--filled", Boolean(value));
        const valid = isValid(fieldGroup);
        if (valid) {
          fieldGroup.classList.add("is--success");
          fieldGroup.classList.remove("is--error");
        } else {
          fieldGroup.classList.remove("is--success");
          fieldGroup.classList.toggle("is--error", Boolean(input.__validationStarted));
        }
      }

      function validateAndStartLiveValidationForAll() {
        let allValid = true;
        let firstInvalidField = null;
        validateFields.forEach(function (fieldGroup) {
          const input = fieldGroup.querySelector("input, textarea, select");
          const radioCheckGroup = fieldGroup.querySelector(
            "[data-radiocheck-group]"
          );
          if (!input && !radioCheckGroup) return;
          if (input) input.__validationStarted = true;
          if (radioCheckGroup) {
            radioCheckGroup.__validationStarted = true;
            radioCheckGroup
              .querySelectorAll('input[type="radio"], input[type="checkbox"]')
              .forEach(function (radioInput) {
                radioInput.__validationStarted = true;
              });
          }
          updateFieldStatus(fieldGroup);
          if (!isValid(fieldGroup)) {
            allValid = false;
            if (!firstInvalidField) {
              firstInvalidField =
                input || radioCheckGroup.querySelector("input");
            }
          }
        });
        if (!allValid && firstInvalidField) firstInvalidField.focus();
        return allValid;
      }

      validateFields.forEach(function (fieldGroup) {
        const input = fieldGroup.querySelector("input, textarea, select");
        const radioCheckGroup = fieldGroup.querySelector("[data-radiocheck-group]");
        if (radioCheckGroup) {
          radioCheckGroup
            .querySelectorAll('input[type="radio"], input[type="checkbox"]')
            .forEach(function (radioInput) {
              radioInput.__validationStarted = false;
              radioInput.addEventListener("change", function () {
                requestAnimationFrame(function () {
                  if (!radioInput.__validationStarted) {
                    const checkedCount = radioCheckGroup.querySelectorAll(
                      "input:checked"
                    ).length;
                    const min = parseInt(radioCheckGroup.getAttribute("min")) || 1;
                    if (checkedCount >= min) radioInput.__validationStarted = true;
                  }
                  if (radioInput.__validationStarted) updateFieldStatus(fieldGroup);
                });
              });
              radioInput.addEventListener("blur", function () {
                radioInput.__validationStarted = true;
                updateFieldStatus(fieldGroup);
              });
            });
        } else if (input) {
          input.__validationStarted = false;
          if (input.tagName.toLowerCase() === "select") {
            input.addEventListener("change", function () {
              input.__validationStarted = true;
              updateFieldStatus(fieldGroup);
            });
          } else {
            input.addEventListener("input", function () {
              const value = input.value.trim();
              const length = value.length;
              const min = parseInt(input.getAttribute("min")) || 0;
              const max = parseInt(input.getAttribute("max")) || Infinity;
              if (!input.__validationStarted) {
                if (input.type === "email") {
                  if (isValid(fieldGroup)) input.__validationStarted = true;
                } else if (
                  (input.hasAttribute("min") && length >= min) ||
                  (input.hasAttribute("max") && length <= max)
                ) {
                  input.__validationStarted = true;
                }
              }
              if (input.__validationStarted) updateFieldStatus(fieldGroup);
            });
            input.addEventListener("blur", function () {
              input.__validationStarted = true;
              updateFieldStatus(fieldGroup);
            });
          }
        }
      });

      function submitWhenReady() {
        const needsToken = Boolean(form.getAttribute("data-turnstile-sitekey"));
        const blocked = () =>
          realSubmitInput.disabled ||
          form.closest(".w-form")?.classList.contains("w-form-loading") ||
          (needsToken && !turnstileTokenFor(form));
        const send = () => {
          try {
            form.requestSubmit(realSubmitInput);
          } catch (err) {
            form.requestSubmit();
          }
        };
        if (!blocked()) {
          send();
          return;
        }
        let tries = 0;
        const wait = () => {
          tries += 1;
          if (!blocked() || tries > 80) {
            send();
            return;
          }
          if (tries % 8 === 0) injectTurnstileForWebflow();
          setTimeout(wait, 100);
        };
        injectTurnstileForWebflow();
        wait();
      }

      dataSubmit.addEventListener("click", function (event) {
        event.preventDefault();
        if (!validateAndStartLiveValidationForAll()) return;
        if (isSpam()) {
          alert("Form submitted too quickly. Please try again.");
          return;
        }
        submitWhenReady();
      });

      form.addEventListener("keydown", function (event) {
        if (event.key === "Enter" && event.target.tagName !== "TEXTAREA") {
          event.preventDefault();
          if (!validateAndStartLiveValidationForAll()) return;
          if (isSpam()) {
            alert("Form submitted too quickly. Please try again.");
            return;
          }
          submitWhenReady();
        }
      });
    });
  }

  /**
   * Osmo Accordion CSS Animation
   * https://www.osmo.supply/resource/accordion-css-animation
   */
  function syncFaqMarks(accordion) {
    accordion.querySelectorAll("[data-accordion-status]").forEach((item) => {
      const mark = item.querySelector(".faq_icon p, .faq_mark");
      if (!mark) return;
      const active = item.getAttribute("data-accordion-status") === "active";
      mark.textContent = active ? "−" : "+";
    });
  }

  function initAccordionCSS(root) {
    const scope = root && root.querySelectorAll ? root : document;
    scope.querySelectorAll("[data-accordion-css-init]").forEach((accordion) => {
      if (accordion.dataset.osmoAccordionReady === "true") return;
      accordion.dataset.osmoAccordionReady = "true";
      const firstItem = accordion.querySelector("[data-accordion-status]");
      if (firstItem && !accordion.querySelector('[data-accordion-status="active"]')) {
        firstItem.setAttribute("data-accordion-status", "active");
      }
      syncFaqMarks(accordion);
      const closeSiblings =
        accordion.getAttribute("data-accordion-close-siblings") === "true";
      accordion.addEventListener("click", (event) => {
        const toggle = event.target.closest("[data-accordion-toggle]");
        if (!toggle) return;
        const singleAccordion = toggle.closest("[data-accordion-status]");
        if (!singleAccordion) return;
        const isActive =
          singleAccordion.getAttribute("data-accordion-status") === "active";
        singleAccordion.setAttribute(
          "data-accordion-status",
          isActive ? "not-active" : "active"
        );
        if (closeSiblings && !isActive) {
          accordion
            .querySelectorAll('[data-accordion-status="active"]')
            .forEach((sibling) => {
              if (sibling !== singleAccordion) {
                sibling.setAttribute("data-accordion-status", "not-active");
              }
            });
        }
        syncFaqMarks(accordion);
      });
    });
  }

  /**
   * Osmo Tab System with Autoplay Option
   * https://www.osmo.supply/resource/tab-system-with-autoplay-option
   */
  let tabSystemCleanups = [];

  function destroyTabSystem() {
    tabSystemCleanups.forEach((fn) => {
      try {
        fn();
      } catch (err) {
        /* wrapper already gone with Barba */
      }
    });
    tabSystemCleanups = [];
    document.querySelectorAll('[data-tabs="wrapper"]').forEach((wrapper) => {
      delete wrapper.dataset.osmoTabsReady;
    });
  }

  function initTabSystem(root) {
    if (typeof gsap === "undefined") return;
    const scope = root && root.querySelectorAll ? root : document;
    const wrappers = scope.querySelectorAll('[data-tabs="wrapper"]');

    wrappers.forEach((wrapper) => {
      if (wrapper.dataset.osmoTabsReady === "true") return;
      wrapper.dataset.osmoTabsReady = "true";

      const contentItems = wrapper.querySelectorAll('[data-tabs="content-item"]');
      const visualItems = wrapper.querySelectorAll('[data-tabs="visual-item"]');
      const autoplay = wrapper.dataset.tabsAutoplay === "true";
      const autoplayDuration =
        parseInt(wrapper.dataset.tabsAutoplayDuration, 10) || 5000;

      let activeContent = null;
      let activeVisual = null;
      let isAnimating = false;
      let progressBarTween = null;

      function startProgressBar(index) {
        if (progressBarTween) progressBarTween.kill();
        const bar = contentItems[index]?.querySelector(
          '[data-tabs="item-progress"]'
        );
        if (!bar) return;
        gsap.set(bar, { scaleX: 0, transformOrigin: "left center" });
        progressBarTween = gsap.to(bar, {
          scaleX: 1,
          duration: autoplayDuration / 1000,
          ease: "power1.inOut",
          onComplete: () => {
            if (!isAnimating) {
              const nextIndex = (index + 1) % contentItems.length;
              switchTab(nextIndex);
            }
          },
        });
      }

      function switchTab(index) {
        if (isAnimating || contentItems[index] === activeContent) return;
        isAnimating = true;
        if (progressBarTween) progressBarTween.kill();

        const outgoingContent = activeContent;
        const outgoingVisual = activeVisual;
        const outgoingBar = outgoingContent?.querySelector(
          '[data-tabs="item-progress"]'
        );
        const incomingContent = contentItems[index];
        const incomingVisual = visualItems[index];
        const incomingBar = incomingContent.querySelector(
          '[data-tabs="item-progress"]'
        );

        outgoingContent?.classList.remove("active");
        outgoingVisual?.classList.remove("active");
        incomingContent.classList.add("active");
        incomingVisual?.classList.add("active");

        const tl = gsap.timeline({
          defaults: { duration: 0.65, ease: "power3" },
          onComplete: () => {
            activeContent = incomingContent;
            activeVisual = incomingVisual;
            isAnimating = false;
            if (autoplay) startProgressBar(index);
          },
        });

        if (outgoingContent) {
          outgoingContent.classList.remove("active");
          outgoingVisual?.classList.remove("active");
          tl.set(outgoingBar, { transformOrigin: "right center" })
            .to(outgoingBar, { scaleX: 0, duration: 0.3 }, 0)
            .to(outgoingVisual, { autoAlpha: 0, xPercent: 3 }, 0)
            .to(
              outgoingContent.querySelector('[data-tabs="item-details"]'),
              { height: 0 },
              0
            );
        }

        incomingContent.classList.add("active");
        incomingVisual?.classList.add("active");
        tl.fromTo(
          incomingVisual,
          { autoAlpha: 0, xPercent: 3 },
          { autoAlpha: 1, xPercent: 0 },
          0.3
        )
          .fromTo(
            incomingContent.querySelector('[data-tabs="item-details"]'),
            { height: 0 },
            { height: "auto" },
            0
          )
          .set(incomingBar, { scaleX: 0, transformOrigin: "left center" }, 0);
      }

      switchTab(0);
      contentItems.forEach((item, i) =>
        item.addEventListener("click", (event) => {
          event.preventDefault();
          if (item === activeContent) return;
          switchTab(i);
        })
      );

      tabSystemCleanups.push(() => {
        if (progressBarTween) progressBarTween.kill();
        gsap.killTweensOf(wrapper.querySelectorAll("*"));
      });
    });
  }

  /**
   * Osmo Masked Text Reveal (line split)
   * https://www.osmo.supply/resource/masked-text-reveal
   * Skip Home video hero (.h1.is-home / [data-vimeo-bg-init]).
   * Inner-hero headings play on load (after the Barba fade), not on scroll.
   * Line masks use Osmo Solve Cut-off Letters (.line-mask in condition.css).
   */
  const splitConfig = {
    lines: { duration: 0.8, stagger: 0.08 },
    words: { duration: 0.6, stagger: 0.06 },
    chars: { duration: 0.4, stagger: 0.01 },
  };
  let maskTextSplits = [];

  function isHomeHeroHeading(heading) {
    return (
      heading.classList.contains("is-home") ||
      Boolean(heading.closest("[data-vimeo-bg-init]"))
    );
  }

  function isInnerHeroHeading(heading) {
    return Boolean(
      heading.closest(".is-hero") ||
        heading.closest(".hero_inner") ||
        heading.closest(".hero_copy")
    );
  }

  function destroyMaskTextScrollReveal(root) {
    maskTextSplits.forEach((instance) => {
      try {
        instance.revert?.();
      } catch (err) {
        /* SplitText already gone */
      }
    });
    maskTextSplits = [];
    const scope = root && root.querySelectorAll ? root : document;
    scope.querySelectorAll("[data-split-ready]").forEach((el) => {
      el.removeAttribute("data-split-ready");
    });
  }

  function initMaskTextScrollReveal(root) {
    if (!hasSplitText) return;
    const scope = root && root.querySelectorAll ? root : document;
    const run = () => {
      scope.querySelectorAll('[data-split="heading"]').forEach((heading) => {
        if (heading.getAttribute("data-split-ready") === "true") return;
        if (isHomeHeroHeading(heading)) return;
        if (heading.classList.contains("hero_lead")) return;

        heading.setAttribute("data-split-ready", "true");

        if (getReducedMotion()) {
          gsap.set(heading, { autoAlpha: 1 });
          return;
        }

        const type = heading.dataset.splitReveal || "lines";
        const typesToSplit =
          type === "lines"
            ? ["lines"]
            : type === "words"
              ? ["lines", "words"]
              : ["lines", "words", "chars"];
        const playOnLoad = isInnerHeroHeading(heading);

        gsap.set(heading, { autoAlpha: 1 });
        const instance = SplitText.create(heading, {
          type: typesToSplit.join(", "),
          mask: "lines",
          autoSplit: true,
          // linesClass "line" → mask wrappers get .line-mask (Osmo cut-off letters)
          linesClass: "line",
          wordsClass: "word",
          charsClass: "letter",
          onSplit: function (splitInstance) {
            const targets = splitInstance[type];
            const config = splitConfig[type] || splitConfig.lines;
            const tweenVars = {
              yPercent: 110,
              duration: config.duration,
              stagger: config.stagger,
              ease: "expo.out",
            };
            if (!playOnLoad) {
              tweenVars.scrollTrigger = {
                trigger: heading,
                start: "clamp(top 80%)",
                once: true,
              };
            }
            return gsap.from(targets, tweenVars);
          },
        });
        maskTextSplits.push(instance);
      });
    };
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(run);
    } else {
      run();
    }
  }

  function initOsmoPageEffects(root) {
    initFilterBasic(root);
    initAdvancedFormValidation(root);
    initAccordionCSS(root);
    initTabSystem(root);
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
    ensureManchesterHeroVideo(nextPage);
    initVimeoBGVideo(nextPage);
    initLineRevealWhenReady(nextPage);
    initContentRevealScroll(nextPage);
    initScrollRuler(nextPage);
    initParallaxImageSlider(nextPage);
    initParallaxImageGalleryThumbnails(nextPage);
    initOsmoPageEffects(nextPage);
  }

  function initMaskTextAfterTransition(root) {
    initMaskTextScrollReveal(root || nextPage);
  }

  function initBeforeEnterFunctions(next) {
    nextPage = next || document;
    ensureBarbaNamespace(nextPage);
    features.beforeEnter?.(nextPage);
  }

  function initAfterEnterFunctions(next) {
    nextPage = next || document;
    features.afterEnter?.(nextPage);
    initNavLinkStagger();
    closeNavLocation();
    ensureEventsHideEmpty(nextPage);
    syncNavLocation(nextPage);
    initManchesterCurrentSection();
    initButton038();
    ensureManchesterHeroVideo(nextPage);
    initVimeoBGVideo(nextPage);
    initLineRevealWhenReady(nextPage);
    initContentRevealScroll(nextPage);
    initScrollRuler(nextPage);
    initParallaxImageSlider(nextPage);
    initParallaxImageGalleryThumbnails(nextPage);
    initOsmoPageEffects(nextPage);
    initMaskTextAfterTransition(nextPage);
    if (hasLenis) updateLenis();
    if (hasScrollTrigger) refreshScrollTrigger();
  }

  /**
   * Osmo Vimeo Background Video BASIC (no play/pause)
   * https://www.osmo.supply/resource/vimeo-background-video
   *
   * Home markup lives in Designer (`data-vimeo-video-id=1254510058`).
   * Manchester uses the same tree with Jamie’s clip `1259141005`. Designer
   * is the source of truth; GitHub injects that tree on `/manchester` when
   * the canvas does not already have `[data-vimeo-bg-init]`. No play/pause.
   */

  const MANCHESTER_VIMEO_ID = "1259141005";
  const vimeoBgEntries = [];
  let vimeoResizeBound = false;

  function manchesterHeroEnquireOnly(hero) {
    hero.querySelectorAll(".hero_actions a, .hero_actions .w-button").forEach((el) => {
      const href = (el.getAttribute("href") || "").toLowerCase();
      const text = (el.textContent || "").replace(/\s+/g, " ").trim().toLowerCase();
      const enquire =
        href.includes("talk-to-us") || text === "enquire";
      if (enquire) return;
      el.setAttribute("hidden", "");
      el.setAttribute("aria-hidden", "true");
      el.style.setProperty("display", "none", "important");
    });
  }

  function buildManchesterVimeoShell() {
    const bg = document.createElement("div");
    bg.className = "vimeo-bg";
    bg.setAttribute("data-vimeo-bg-init", "");
    bg.setAttribute("data-vimeo-video-id", MANCHESTER_VIMEO_ID);
    bg.setAttribute("data-vimeo-update-size", "true");
    bg.setAttribute("data-vimeo-loaded", "false");
    bg.setAttribute("data-vimeo-activated", "false");

    const iframeWrap = document.createElement("div");
    iframeWrap.className = "vimeo-bg__iframe-wrapper";
    iframeWrap.setAttribute("aria-hidden", "true");

    const before = document.createElement("div");
    before.className = "vimeo-bg__before";

    const iframe = document.createElement("iframe");
    iframe.className = "vimeo-bg__iframe";
    iframe.setAttribute("title", "Condition Gym, Manchester");
    iframe.setAttribute("frameborder", "0");
    iframe.setAttribute("allow", "autoplay; fullscreen");
    iframe.setAttribute("allowfullscreen", "");

    iframeWrap.append(before, iframe);
    bg.append(iframeWrap);
    return bg;
  }

  function decorateManchesterPlaceholder(img) {
    if (!img) return;
    img.classList.add("vimeo-bg__placeholder");
    img.setAttribute("loading", "eager");
    if (!img.getAttribute("alt")) {
      img.setAttribute("alt", "");
    }
  }

  function decorateManchesterVimeoEl(el) {
    el.classList.add("vimeo-bg");
    el.setAttribute("data-vimeo-bg-init", "");
    el.setAttribute("data-vimeo-video-id", MANCHESTER_VIMEO_ID);
    el.setAttribute("data-vimeo-update-size", "true");
    const iframe = el.querySelector("iframe");
    if (iframe && !iframe.getAttribute("title")) {
      iframe.setAttribute("title", "Condition Gym, Manchester");
    }
    decorateManchesterPlaceholder(el.querySelector("img"));
  }

  function ensureManchesterHeroVideo(root) {
    if (!isManchesterPage(root)) return;

    const scope = root && root.querySelectorAll ? root : document;
    const hero =
      (scope.matches?.(".section.is-hero, section.is-hero") && scope) ||
      scope.querySelector(".section.is-hero, section.is-hero");
    if (!hero) return;

    manchesterHeroEnquireOnly(hero);

    const existing = hero.querySelector("[data-vimeo-bg-init]");
    if (existing) {
      decorateManchesterVimeoEl(existing);
      return;
    }

    const media = hero.querySelector(".hero_media");
    const bg = buildManchesterVimeoShell();

    if (media && media.matches("img")) {
      decorateManchesterPlaceholder(media);
      media.parentNode.insertBefore(bg, media);
      bg.classList.add("hero_media");
      media.classList.remove("hero_media");
      bg.append(media);
      return;
    }

    if (media) {
      const placeholder = media.querySelector("img");
      decorateManchesterPlaceholder(placeholder);
      if (placeholder) {
        media.insertBefore(bg, placeholder);
        bg.append(placeholder);
      } else {
        media.prepend(bg);
      }
      return;
    }

    hero.prepend(bg);
  }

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
   * Inner .hero_band and .hero_actions wait for the heading mask
   * (type first, then CTAs + photo). Motion stays Osmo as-is;
   * only the start is sequenced.
   */

  let revealCleanup = null;
  let revealGeneration = 0;

  function destroyContentRevealScroll() {
    revealGeneration += 1;
    if (revealCleanup) {
      revealCleanup();
      revealCleanup = null;
    }
  }

  function isInnerHeroRevealGroup(groupEl) {
    return (
      groupEl.classList.contains("hero_band") ||
      groupEl.classList.contains("hero_actions")
    );
  }

  function markInnerHeroPainted(groupEl) {
    if (isInnerHeroRevealGroup(groupEl)) {
      groupEl.setAttribute("data-revealed", "");
    }
  }

  function playRevealEnter(groupEl, play) {
    if (!isInnerHeroRevealGroup(groupEl)) {
      play();
      return;
    }
    const generation = revealGeneration;
    const start = () => {
      if (generation !== revealGeneration) return;
      gsap.delayedCall(splitConfig.lines.duration, () => {
        if (generation !== revealGeneration) return;
        play();
      });
    };
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(start);
    } else {
      start();
    }
  }

  function initContentRevealScroll(root) {
    destroyContentRevealScroll();
    if (!hasScrollTrigger) return;

    const scope = root && root.querySelectorAll ? root : document;
    const prefersReduced = getReducedMotion();

    const ctx = gsap.context(() => {
      scope.querySelectorAll("[data-reveal-group]").forEach((groupEl) => {
        if (
          groupEl.closest("[data-vimeo-bg-init]") ||
          groupEl.querySelector("[data-vimeo-bg-init]")
        ) {
          return;
        }

        const groupStaggerSec =
          (parseFloat(groupEl.getAttribute("data-stagger")) || 100) / 1000;
        const groupDistance = groupEl.getAttribute("data-distance") || "2em";
        const triggerStart = groupEl.getAttribute("data-start") || "top 80%";
        const animDuration = 0.8;
        const animEase = "power4.inOut";

        if (prefersReduced) {
          gsap.set(groupEl, { clearProps: "all", y: 0, autoAlpha: 1 });
          markInnerHeroPainted(groupEl);
          return;
        }

        const directChildren = [...groupEl.children].filter(
          (el) => el.nodeType === 1
        );

        if (!directChildren.length) {
          gsap.set(groupEl, { y: groupDistance, autoAlpha: 0 });
          markInnerHeroPainted(groupEl);

          ScrollTrigger.create({
            trigger: groupEl,
            start: triggerStart,
            once: true,
            onEnter: () =>
              playRevealEnter(groupEl, () =>
                gsap.to(groupEl, {
                  y: 0,
                  autoAlpha: 1,
                  duration: animDuration,
                  ease: animEase,
                  onComplete: () => gsap.set(groupEl, { clearProps: "all" }),
                })
              ),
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

        markInnerHeroPainted(groupEl);

        ScrollTrigger.create({
          trigger: groupEl,
          start: triggerStart,
          once: true,
          onEnter: () =>
            playRevealEnter(groupEl, () => {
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
                      onComplete: () =>
                        gsap.set(slot.el, { clearProps: "all" }),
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
            }),
        });
      });
    }, scope.nodeType ? scope : undefined);

    revealCleanup = () => ctx.revert();
  }

  /**
   * Scroll Ruler by Osmo [https://osmo.supply/]
   * https://www.osmo.supply/resource/scroll-ruler
   *
   * Algorithm as-is (65 ticks, wave, cursor, parts, labels).
   * Parts are queried inside the ruler's section so the gallery
   * (Smooothy) never shares this motion. Re-inits on Barba enter.
   *
   * Sticky stacking cards share a visual Y once pinned, so measure
   * uses layout top (not getBoundingClientRect). The playhead follows
   * the pin line (--stack-top) instead of viewport mid, so the current
   * tick sits on a card that is fully on screen. Jumps use that same
   * pin offset so labels snap the stack up as well as down.
   */

  const SCROLL_RULER_CLEANUPS = [];

  function destroyScrollRuler() {
    while (SCROLL_RULER_CLEANUPS.length) {
      const cleanup = SCROLL_RULER_CLEANUPS.pop();
      try {
        cleanup();
      } catch (err) {
        /* ruler already gone with the Barba container */
      }
    }
  }

  function initScrollRuler(root) {
    if (typeof gsap === "undefined") return;

    const scope = root && root.querySelectorAll ? root : document;
    const rulers = scope.querySelectorAll("[data-scroll-ruler-init]");
    if (!rulers.length) return;

    rulers.forEach((rulerRoot) => {
      if (rulerRoot.getAttribute("data-scroll-ruler-ready") === "true") return;
      rulerRoot.setAttribute("data-scroll-ruler-ready", "true");

      const tickCount = 65;
      const waveSize = 0.6;
      const waveWidth = 0.035;
      const speedBoost = 1;
      const cursorSize = 1.2;
      const cursorWidth = 0.06;
      const idleDelay = 1.2;

      const list = rulerRoot.querySelector("[data-scroll-ruler-list]");
      const tickBlueprint = list?.querySelector("[data-scroll-ruler-tick]");
      const labelWrap = rulerRoot.querySelector("[data-scroll-ruler-labels]");
      const labelBlueprint = labelWrap
        ? labelWrap.querySelector("[data-scroll-ruler-label]")
        : null;
      if (!list || !tickBlueprint) return;

      const partSelector = rulerRoot.getAttribute("data-scroll-ruler-parts");
      const partRoot = rulerRoot.closest("section") || scope;
      const parts = partSelector
        ? [...partRoot.querySelectorAll(partSelector)]
        : [];
      const usingParts = parts.length > 0;

      if (!usingParts) rulerRoot.setAttribute("aria-hidden", "true");

      tickBlueprint.remove();
      if (labelBlueprint) labelBlueprint.remove();

      const ticks = [];
      for (let i = 0; i < tickCount; i++) {
        const tick = tickBlueprint.cloneNode(true);
        list.appendChild(tick);
        ticks.push(tick);
      }

      const tickSetters = ticks.map((tick) => gsap.quickSetter(tick, "scaleX"));
      const tickPositions = ticks.map((tick, index) => index / (tickCount - 1));
      const tickStatus = ticks.map(() => "");
      const values = ticks.map(() => 0);

      const labels = [];
      if (usingParts && labelBlueprint) {
        parts.forEach((part, partIndex) => {
          const label = labelBlueprint.cloneNode(true);
          label.textContent =
            part.getAttribute("data-scroll-ruler-name") ||
            String(partIndex + 1).padStart(2, "0");
          label.addEventListener("click", (event) => {
            event.preventDefault();
            event.stopPropagation();
            scrollToPart(partIndex);
          });
          labelWrap.appendChild(label);
          labels.push({
            element: label,
            partIndex: partIndex,
            tickIndex: 0,
            tickWidth: 0,
            setX: gsap.quickSetter(label, "x", "px"),
          });
        });
      }

      let rangeStart = 0;
      let rangeLength = 1;
      let partStarts = [];
      let partTops = [];
      let pinOffsetPx = window.innerHeight / 2;
      let lastScroll = window.scrollY;
      let speed = 0;
      let currentIndex = null;
      let activePart = null;
      let pointerPosition = 0.5;
      let cursorTarget = 0;
      let cursorStrength = 0;
      let lastActive = 0;
      let rootStatus = "";
      let reduceMotion = getReducedMotion();

      function gaussian(distance, width) {
        return Math.exp(-(distance * distance) / (2 * width * width));
      }

      /* Sticky cards share a visual Y and Chrome reports the same offsetTop
         for every stuck sibling. Use the non-sticky stack's document Y plus
         each card's grid-row index so measure and jumps stay correct. */
      function layoutTops() {
        const stack = parts[0]?.closest(".card-stack");
        if (stack && parts.length) {
          const stackTop = stack.getBoundingClientRect().top + window.scrollY;
          const row = stack.offsetHeight / parts.length;
          return parts.map((_, index) => stackTop + index * row);
        }
        return parts.map(
          (part) => part.getBoundingClientRect().top + window.scrollY
        );
      }

      function readPinOffset() {
        const stack = parts[0]?.closest(".card-stack");
        if (!stack || !parts[0]) return window.innerHeight / 2;
        const px = parseFloat(getComputedStyle(parts[0]).top);
        return Number.isFinite(px) ? px : window.innerHeight * 0.1;
      }

      function measure() {
        pinOffsetPx = usingParts ? readPinOffset() : window.innerHeight / 2;

        if (usingParts) {
          const tops = layoutTops();
          partTops = tops;
          const lastPart = parts[parts.length - 1];
          const stack = lastPart.closest(".card-stack");
          /* Osmo: first part top → last part bottom. Stack height is the
             grid-row analogue (card offsetHeight is the 80svh face, not the
             100svh row). */
          const end = stack
            ? stack.getBoundingClientRect().top +
              window.scrollY +
              stack.offsetHeight
            : tops[tops.length - 1] + lastPart.offsetHeight;
          rangeStart = Math.max(tops[0], window.innerHeight / 2);
          rangeLength = Math.max(
            Math.min(
              end,
              document.documentElement.scrollHeight - window.innerHeight / 2
            ) - rangeStart,
            1
          );
          partStarts = tops.map((top) =>
            gsap.utils.clamp(0, 1, (top - rangeStart) / rangeLength)
          );
        } else {
          rangeStart = 0;
          rangeLength = Math.max(
            document.documentElement.scrollHeight - window.innerHeight,
            1
          );
        }

        const partTicks = partStarts.map((start) =>
          Math.round(start * (tickCount - 1))
        );

        ticks.forEach((tick, index) => {
          let size = index % 5 === 0 ? "mid" : "minor";
          if (usingParts ? partTicks.includes(index) : index % 10 === 0) {
            size = "major";
          }
          tick.setAttribute("data-scroll-ruler-size", size);
        });

        let lastLabelY = -Infinity;
        labels.forEach((label) => {
          const tick = ticks[partTicks[label.partIndex]];
          if (!tick) return;
          const y = tick.offsetTop + tick.offsetHeight / 2;
          label.element.hidden = false;
          label.tickIndex = partTicks[label.partIndex];
          label.tickWidth = tick.offsetWidth;

          if (y - lastLabelY < label.element.offsetHeight * 1.1) {
            label.element.hidden = true;
            return;
          }

          lastLabelY = y;
          gsap.set(label.element, {
            y: y,
            yPercent: -50,
          });
        });

        currentIndex = null;
      }

      function scrollToPosition(top) {
        const y = Math.max(0, top);
        if (lenis && typeof lenis.scrollTo === "function") {
          repairLenisAnimate(lenis);
          lenis.scrollTo(y, {
            immediate: reduceMotion,
            force: true,
          });
          return;
        }
        window.scrollTo({
          top: y,
          behavior: reduceMotion ? "auto" : "smooth",
        });
      }

      function scrollToPart(partIndex) {
        const tops = partTops.length ? partTops : layoutTops();
        if (tops[partIndex] == null) return;
        /* Pin the card at --stack-top so a fully on-screen card matches
           its ruler tick. Cached/grid tops so this works upward. */
        scrollToPosition(tops[partIndex] - pinOffsetPx);
      }

      function findPart(position) {
        let partIndex = 0;
        partStarts.forEach((start, index) => {
          if (start <= position) partIndex = index;
        });
        return partIndex;
      }

      function update(time) {
        const frame = Math.min(gsap.ticker.deltaRatio(60), 3);
        const scrollY = window.scrollY;
        const scrollDelta = scrollY - lastScroll;
        lastScroll = scrollY;

        const speedNow = reduceMotion
          ? 0
          : Math.min(
              Math.abs(scrollDelta) / window.innerHeight / frame / 0.04,
              1
            );
        const speedEase = speedNow > speed ? 0.3 : 0.05;
        speed += (speedNow - speed) * Math.min(speedEase * frame, 1);

        /* Osmo follows viewport mid. Sticky cards pin at --stack-top, so
           the fully on-screen card is the one on that pin line. */
        const playhead = usingParts
          ? scrollY + pinOffsetPx
          : scrollY + window.innerHeight / 2;
        const rawMarker = usingParts
          ? (playhead - rangeStart) / rangeLength
          : scrollY / rangeLength;
        const marker = gsap.utils.clamp(0, 1, rawMarker);
        const insideRange = rawMarker >= 0 && rawMarker <= 1;

        cursorStrength +=
          (cursorTarget - cursorStrength) * Math.min(0.15 * frame, 1);

        const waveAmount = waveSize * (1 + speedBoost * speed);
        const waveSpread = waveWidth * (1 + speedBoost * 0.8 * speed);
        const follow = reduceMotion ? 1 : Math.min(0.2 * frame, 1);

        for (let i = 0; i < tickCount; i++) {
          let target = waveAmount * gaussian(tickPositions[i] - marker, waveSpread);
          if (cursorSize > 0) {
            target +=
              cursorSize *
              cursorStrength *
              gaussian(tickPositions[i] - pointerPosition, cursorWidth);
          }
          values[i] += (target - values[i]) * follow;
          tickSetters[i](1 + values[i]);
        }

        const nextIndex = insideRange ? Math.round(marker * (tickCount - 1)) : -1;
        if (nextIndex !== currentIndex) {
          currentIndex = nextIndex;
          ticks.forEach((tick, index) => {
            let status = "upcoming";
            if (index === currentIndex) status = "current";
            else if (rawMarker > 0 && tickPositions[index] <= marker) {
              status = "passed";
            }
            if (tickStatus[index] === status) return;
            tickStatus[index] = status;
            tick.setAttribute("data-scroll-ruler-status", status);
          });
        }

        const nextPart = usingParts && insideRange ? findPart(marker) : -1;
        if (nextPart !== activePart) {
          activePart = nextPart;
          labels.forEach((label) => {
            label.element.setAttribute(
              "data-scroll-ruler-status",
              label.partIndex === activePart ? "active" : "inactive"
            );
          });
        }

        labels.forEach((label) =>
          label.setX(values[label.tickIndex] * label.tickWidth)
        );

        if (
          speed > 0.02 ||
          cursorStrength > 0.1 ||
          rulerRoot.matches(":focus-within")
        ) {
          lastActive = time;
        }
        const nextStatus =
          time - lastActive < idleDelay ? "active" : "idle";
        if (nextStatus !== rootStatus) {
          rootStatus = nextStatus;
          rulerRoot.setAttribute("data-scroll-ruler-status", rootStatus);
        }
      }

      function onPointerMove(event) {
        if (event.pointerType !== "mouse") return;
        const rect = list.getBoundingClientRect();
        const reach = rect.height * 0.25;
        const distance = Math.max(
          event.clientX - rect.left - rulerRoot.offsetWidth * 0.5,
          0
        );
        cursorTarget = gsap.utils.clamp(0, 1, 1 - distance / reach);
        pointerPosition = (event.clientY - rect.top) / rect.height;
      }

      function onPointerLeave() {
        cursorTarget = 0;
      }

      function onRootClick(event) {
        const rect = list.getBoundingClientRect();
        const position = gsap.utils.clamp(
          0,
          1,
          (event.clientY - rect.top) / rect.height
        );
        if (usingParts) scrollToPart(findPart(position));
        else scrollToPosition(position * rangeLength);
      }

      window.addEventListener("pointermove", onPointerMove);
      document.documentElement.addEventListener("pointerleave", onPointerLeave);
      rulerRoot.addEventListener("click", onRootClick);

      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: reduce)", () => {
        reduceMotion = true;
        return () => {
          reduceMotion = getReducedMotion();
        };
      });

      let resizeTimer;
      const resizeObserver = new ResizeObserver(() => {
        clearTimeout(resizeTimer);
        resizeTimer = setTimeout(measure, 100);
      });
      resizeObserver.observe(document.body);
      resizeObserver.observe(rulerRoot);

      measure();
      requestAnimationFrame(() => {
        measure();
        requestAnimationFrame(measure);
      });
      gsap.ticker.add(update);

      SCROLL_RULER_CLEANUPS.push(() => {
        gsap.ticker.remove(update);
        window.removeEventListener("pointermove", onPointerMove);
        document.documentElement.removeEventListener(
          "pointerleave",
          onPointerLeave
        );
        rulerRoot.removeEventListener("click", onRootClick);
        resizeObserver.disconnect();
        clearTimeout(resizeTimer);
        mm.revert();
      });
    });
  }

  /**
   * Parallax Image Slider (Smooothy) by Osmo [https://osmo.supply/]
   * https://www.osmo.supply/resource/parallax-image-slider-smooothy
   *
   * Algorithm as-is (Smooothy + gsap.ticker + parallaxValues).
   * Collection List IS the track ([data-parallax-slider] on .w-dyn-items).
   * Re-inits on Barba enter; destroy() on leave.
   *
   * Osmo's resource ships six slides in markup. Smooothy infinite does not
   * duplicate nodes — it teleports the same children with symmetricMod at
   * n/2 slide-widths. A 3-item CMS list wraps on-screen: empty slot on the
   * far side, then the next photo pops in when that threshold is crossed.
   * After CMS renders, clone slides (resolved img src, not empty srcset)
   * until the track matches Osmo's count / fills past the wrap.
   */

  const PARALLAX_SLIDER_CLEANUPS = [];
  const PARALLAX_CLONE_ATTR = "data-parallax-clone";
  const PARALLAX_OSMO_SLIDE_COUNT = 6;

  function hasSmooothy() {
    return typeof window.Smooothy === "function";
  }

  function destroyParallaxImageSlider() {
    while (PARALLAX_SLIDER_CLEANUPS.length) {
      const cleanup = PARALLAX_SLIDER_CLEANUPS.pop();
      try {
        cleanup();
      } catch (err) {
        /* slider already gone with the Barba container */
      }
    }
  }

  /**
   * Parallax Image Gallery with Thumbnails by Osmo [https://osmo.supply/]
   * https://www.osmo.supply/resource/parallax-image-gallery-with-thumbnails
   *
   * Motion as-is (slideshow-wipe, xPercent + inner parallax, thumb clicks).
   * Jamie: no wheel / scroll control (Lenis jerk). Autoplay + grab (Observer
   * touch/pointer onLeft/onRight) + thumbnail clicks. Right peek only: slides
   * sit on a clipped track (current | gap | peek | next-peek off-canvas).
   * Peek is already in the track and translates with the current slide —
   * it must not pop in after the wipe. Never park a slide on the left.
   * Re-inits on Barba enter; destroy() on leave.
   */

  const PARALLAX_GALLERY_CLEANUPS = [];
  const SLIDESHOW_AUTOPLAY_MS = 4500;

  function destroyParallaxImageGalleryThumbnails() {
    while (PARALLAX_GALLERY_CLEANUPS.length) {
      const cleanup = PARALLAX_GALLERY_CLEANUPS.pop();
      try {
        cleanup();
      } catch (err) {
        /* already torn down */
      }
    }
  }

  function initSlideShow(el) {
    const ui = {
      el,
      slides: Array.from(el.querySelectorAll('[data-slideshow="slide"]')),
      thumbs: Array.from(el.querySelectorAll('[data-slideshow="thumb"]')),
    };
    ui.inner = ui.slides.map((slide) =>
      slide.querySelector('[data-slideshow="parallax"]')
    );

    let current = 0;
    const length = ui.slides.length;
    let animating = false;
    let observer;
    let animationDuration = 0.9;
    let autoplayTimer = null;
    const prefersReduced = getReducedMotion();

    if (!length) {
      return {
        destroy: function () {},
      };
    }

    ui.slides.forEach((slide, index) => {
      slide.setAttribute("data-index", index);
    });
    ui.thumbs.forEach((thumb, index) => {
      thumb.setAttribute("data-index", index);
    });

    ui.slides[current].classList.add("is--current");
    if (ui.thumbs[current]) {
      ui.thumbs[current].classList.add("is--current");
    }

    function stopAutoplay() {
      if (autoplayTimer) {
        clearTimeout(autoplayTimer);
        autoplayTimer = null;
      }
    }

    function startAutoplay() {
      stopAutoplay();
      if (prefersReduced || length < 2) return;
      autoplayTimer = setTimeout(() => {
        navigate(1);
      }, SLIDESHOW_AUTOPLAY_MS);
    }

    function wrappedIndex(index) {
      return ((index % length) + length) % length;
    }

    function peekGapPx() {
      const raw = getComputedStyle(el).getPropertyValue("--types-peek-gap");
      const n = parseFloat(raw);
      return Number.isFinite(n) ? n : 12;
    }

    function offsetFrom(origin, index) {
      return wrappedIndex(index - origin);
    }

    function poseAt(offset) {
      const gap = peekGapPx();
      return { xPercent: offset * 100, x: offset * gap };
    }

    function innerAt(offset) {
      return { xPercent: offset === 0 ? 0 : -50 };
    }

    function markTrackClasses(origin) {
      const peekIndex = length > 1 ? wrappedIndex(origin + 1) : origin;
      ui.slides.forEach((slide, i) => {
        slide.classList.toggle("is--current", i === origin);
        slide.classList.toggle("is--peek", i === peekIndex && i !== origin);
      });
    }

    function parkPeek() {
      ui.slides.forEach((slide, i) => {
        const offset = offsetFrom(current, i);
        gsap.set(slide, poseAt(offset));
        const inner = ui.inner[i];
        if (inner) gsap.set(inner, innerAt(offset));
      });
      markTrackClasses(current);
    }

    function signedStep(fromIdx, toIdx) {
      let delta = toIdx - fromIdx;
      if (delta > length / 2) delta -= length;
      if (delta < -length / 2) delta += length;
      return delta;
    }

    function navigate(direction, targetIndex = null) {
      if (animating) return;
      animating = true;
      stopAutoplay();
      if (observer) observer.disable();

      const previous = current;
      current =
        targetIndex !== null && targetIndex !== undefined
          ? targetIndex
          : direction === 1
            ? current < length - 1
              ? current + 1
              : 0
            : current > 0
              ? current - 1
              : length - 1;

      const outgoingSlide = ui.slides[previous];
      const upcomingSlide = ui.slides[current];
      const peekIndex = length > 1 ? wrappedIndex(current + 1) : current;
      const step = signedStep(previous, current);

      upcomingSlide.classList.add("is--current");
      upcomingSlide.classList.remove("is--peek");
      ui.slides.forEach((slide, i) => {
        slide.classList.toggle("is--peek", i === peekIndex && i !== current);
      });

      const tl = gsap.timeline({
        defaults: {
          duration: animationDuration,
          ease: "slideshow-wipe",
        },
        onStart: function () {
          if (ui.thumbs[previous]) {
            ui.thumbs[previous].classList.remove("is--current");
          }
          if (ui.thumbs[current]) {
            ui.thumbs[current].classList.add("is--current");
          }
        },
        onComplete: function () {
          outgoingSlide.classList.remove("is--current");
          parkPeek();
          animating = false;
          startAutoplay();
          if (observer) {
            setTimeout(() => observer.enable(), animationDuration);
          }
        },
      });

      ui.slides.forEach((slide, i) => {
        const start = offsetFrom(previous, i);
        let fromPose = start;
        let toPose = start - step;
        if (step < 0 && i === current) {
          fromPose = -1;
          toPose = 0;
        }
        gsap.set(slide, poseAt(fromPose));
        tl.to(slide, poseAt(toPose), 0);
        const inner = ui.inner[i];
        if (inner) {
          tl.to(inner, innerAt(toPose), 0);
        }
      });
    }

    function onClick(event) {
      const targetIndex = parseInt(
        event.currentTarget.getAttribute("data-index"),
        10
      );
      if (targetIndex === current || animating) return;
      const direction = targetIndex > current ? 1 : -1;
      navigate(direction, targetIndex);
    }

    ui.thumbs.forEach((thumb) => {
      thumb.addEventListener("click", onClick);
    });

    parkPeek();

    function onResize() {
      if (!animating) parkPeek();
    }
    window.addEventListener("resize", onResize);

    if (hasObserver) {
      observer = Observer.create({
        target: el,
        type: "touch,pointer",
        onPress: stopAutoplay,
        onRelease: function () {
          if (!animating) startAutoplay();
        },
        onLeft: () => {
          if (!animating) navigate(1);
        },
        onRight: () => {
          if (!animating) navigate(-1);
        },
        ignore: '[data-slideshow="thumb"], a, button',
        tolerance: 10,
      });
    }

    startAutoplay();

    return {
      destroy: function () {
        stopAutoplay();
        window.removeEventListener("resize", onResize);
        if (observer) observer.kill();
        ui.thumbs.forEach((thumb) => {
          thumb.removeEventListener("click", onClick);
        });
        ui.slides.forEach((slide) => {
          slide.classList.remove("is--peek");
        });
      },
    };
  }

  function initParallaxImageGalleryThumbnails(root) {
    if (typeof gsap === "undefined") return;

    const scope = root && root.querySelectorAll ? root : document;
    const wrappers = scope.querySelectorAll('[data-slideshow="wrap"]');
    if (!wrappers.length) return;

    wrappers.forEach((wrap) => {
      if (wrap.getAttribute("data-slideshow-ready") === "true") return;
      if (!wrap.querySelector('[data-slideshow="slide"]')) return;

      eagerLoadParallaxImages(wrap);
      wrap.setAttribute("data-slideshow-ready", "true");
      const instance = initSlideShow(wrap);
      PARALLAX_GALLERY_CLEANUPS.push(() => {
        instance.destroy();
        wrap.removeAttribute("data-slideshow-ready");
        wrap.querySelectorAll(".is--current, .is--peek").forEach((node) => {
          node.classList.remove("is--current");
          node.classList.remove("is--peek");
        });
      });
    });
  }

  function resolvedParallaxSrc(img) {
    return img.currentSrc || img.getAttribute("src") || "";
  }

  function hydrateParallaxImage(img, resolvedSrc) {
    img.loading = "eager";
    img.setAttribute("fetchpriority", "high");
    img.decoding = "async";
    img.removeAttribute("srcset");
    img.removeAttribute("sizes");
    img.removeAttribute("data-src");
    img.removeAttribute("data-srcset");
    if (resolvedSrc) img.src = resolvedSrc;
  }

  function eagerLoadParallaxImages(wrapper) {
    wrapper.querySelectorAll("img").forEach((img) => {
      hydrateParallaxImage(img, resolvedParallaxSrc(img));
    });
  }

  function clearParallaxClones(wrapper) {
    wrapper.querySelectorAll(`[${PARALLAX_CLONE_ATTR}]`).forEach((node) => {
      node.remove();
    });
  }

  function cloneParallaxSlide(source) {
    const clone = source.cloneNode(true);
    clone.setAttribute(PARALLAX_CLONE_ATTR, "true");
    clone.setAttribute("aria-hidden", "true");
    clone.removeAttribute("id");
    clone.querySelectorAll("[id]").forEach((el) => el.removeAttribute("id"));
    const sourceImgs = source.querySelectorAll("img");
    clone.querySelectorAll("img").forEach((img, i) => {
      hydrateParallaxImage(img, resolvedParallaxSrc(sourceImgs[i] || img));
    });
    return clone;
  }

  function fillParallaxTrack(wrapper) {
    clearParallaxClones(wrapper);
    const originals = [...wrapper.children];
    const count = originals.length;
    if (!count) return originals;

    const itemWidth = originals[0].getBoundingClientRect().width;
    const viewport = wrapper.clientWidth || window.innerWidth || 1440;
    const slideW = itemWidth > 1 ? itemWidth : Math.max(viewport / 3, 1);
    const minForWrap = Math.ceil(viewport / slideW + 2);
    let target = Math.max(PARALLAX_OSMO_SLIDE_COUNT, minForWrap, count);
    const remainder = target % count;
    if (remainder) target += count - remainder;
    target = Math.min(target, count * 6);

    while (wrapper.children.length < target) {
      const source = originals[wrapper.children.length % count];
      wrapper.appendChild(cloneParallaxSlide(source));
    }
    return [...wrapper.children];
  }

  function initParallaxImageSlider(root) {
    if (!hasSmooothy() || typeof gsap === "undefined") return;

    const scope = root && root.querySelectorAll ? root : document;
    const groups = scope.querySelectorAll("[data-parallax-init]");
    if (!groups.length) return;

    groups.forEach((groupEl) => {
      if (groupEl.getAttribute("data-parallax-ready") === "true") return;

      const wrapper = groupEl.querySelector("[data-parallax-slider]");
      if (!wrapper || !wrapper.children.length) return;

      const amountAttr = wrapper.getAttribute("data-parallax-amount");
      const amount = amountAttr !== null ? parseFloat(amountAttr) : 12;
      const snap = wrapper.getAttribute("data-parallax-snap") !== "false";
      const infinite =
        wrapper.getAttribute("data-parallax-infinite") !== "false";
      const lerpAttr = wrapper.getAttribute("data-parallax-lerp");
      const lerp = lerpAttr !== null ? parseFloat(lerpAttr) : 0.3;
      const maxOffset = 25;

      eagerLoadParallaxImages(wrapper);
      if (infinite) fillParallaxTrack(wrapper);
      groupEl.setAttribute("data-parallax-ready", "true");

      const parallaxItems = [...wrapper.children].map((slide) =>
        slide.querySelector("[data-parallax-inner]")
      );

      const slider = new window.Smooothy(wrapper, {
        infinite,
        snap,
        lerpFactor: lerp,
        onUpdate: ({ parallaxValues }) => {
          parallaxItems.forEach((item, i) => {
            if (!item) return;
            const offset = gsap.utils.clamp(
              -maxOffset,
              maxOffset,
              parallaxValues[i] * amount
            );
            item.style.transform = `translateX(${offset}%)`;
          });
        },
      });

      const tick = () => slider.update();
      gsap.ticker.add(tick);

      PARALLAX_SLIDER_CLEANUPS.push(() => {
        gsap.ticker.remove(tick);
        try {
          slider.destroy();
        } catch (err) {
          /* already torn down */
        }
        clearParallaxClones(wrapper);
        groupEl.removeAttribute("data-parallax-ready");
        parallaxItems.forEach((item) => {
          if (item) item.style.transform = "";
        });
      });
    });
  }

  /**
   * PAGE TRANSITIONS — Osmo Barba fade (container only, nav persists)
   * https://www.osmo.supply/resource/shutter-page-transition boilerplate fade
   */

  function timelineToPromise(tl) {
    return new Promise((resolve) => {
      tl.eventCallback("onComplete", resolve);
      if (!tl.duration()) resolve();
    });
  }

  function runPageOnceAnimation(next) {
    const tl = gsap.timeline();
    tl.call(() => resetPage(next), null, 0);
    return timelineToPromise(tl);
  }

  function runPageLeaveAnimation(current, next) {
    const tl = gsap.timeline({
      onComplete: () => {
        parkIncomingInFlow(next);
        current.remove();
      },
    });

    holdPersistentFooter();
    if (next) tl.set(next, { autoAlpha: 0 }, 0);

    if (getReducedMotion()) {
      return tl.set(current, { autoAlpha: 0 });
    }

    tl.to(current, {
      autoAlpha: 0,
      duration: FADE_LEAVE_DURATION,
      ease: "osmo",
    });

    return tl;
  }

  function runPageEnterAnimation(next) {
    const tl = gsap.timeline();

    if (getReducedMotion()) {
      tl.call(() => {
        parkIncomingInFlow(next);
        resetScrollWhileHidden(next);
      });
      tl.set(next, { autoAlpha: 1 });
      tl.add("pageReady");
      tl.call(() => {
        resetPage(next);
        releasePersistentFooter();
      }, null, "pageReady");
      return new Promise((resolve) => {
        tl.call(resolve, null, "pageReady");
      });
    }

    tl.add("startEnter", FADE_ENTER_AT);

    tl.call(
      () => {
        parkIncomingInFlow(next);
        resetScrollWhileHidden(next);
        closeNavLocation();
      },
      null,
      "startEnter"
    );

    tl.fromTo(
      next,
      { autoAlpha: 0 },
      {
        autoAlpha: 1,
        duration: 0.6,
        ease: "osmo",
      },
      "startEnter"
    );

    tl.add("pageReady");
    tl.call(() => {
      resetPage(next);
      releasePersistentFooter();
    }, null, "pageReady");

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

  function urlPathname(value) {
    const raw =
      typeof value === "string"
        ? value
        : value && typeof value === "object"
          ? value.href || value.path || ""
          : "";
    if (!raw) return "";
    try {
      const url = new URL(raw, window.location.origin);
      const path = url.pathname.replace(/\/+$/, "");
      return path || "/";
    } catch (err) {
      return "";
    }
  }

  /**
   * Privacy / Cookies have data-barba-update; Terms / Member policies do not.
   * Index-sync cannot see the latter in next HTML. Match internal credits
   * links by path so current stays teal across Barba. Stagger uses href^="/"
   * so all four legal credits split the same way.
   */
  function syncFooterCreditsCurrent(nextUrl) {
    const nextPath = urlPathname(nextUrl) || urlPathname(window.location.href);
    if (!nextPath) return;

    document.querySelectorAll("a.footer_credits-item[href]").forEach((link) => {
      if (link.classList.contains("is-score")) return;
      const href = link.getAttribute("href") || "";
      if (!href || href.startsWith("#") || href.startsWith("mailto:") || href.startsWith("tel:")) {
        return;
      }
      let linkPath = "";
      try {
        const url = new URL(href, window.location.origin);
        if (url.origin !== window.location.origin) return;
        linkPath = url.pathname.replace(/\/+$/, "") || "/";
      } catch (err) {
        return;
      }
      const current = linkPath === nextPath;
      link.classList.toggle("w--current", current);
      link.classList.toggle("is-active", current);
      if (current) link.setAttribute("aria-current", "page");
      else link.removeAttribute("aria-current");
    });
  }

  function initBarbaNavUpdate(data) {
    const tpl = document.createElement("template");
    tpl.innerHTML = data.next.html.trim();
    syncBarbaUpdate(tpl.content, "nav [data-barba-update]");
    syncBarbaUpdate(tpl.content, "footer [data-barba-update]");
    const nextUrl =
      (data.next && (data.next.url?.href || data.next.url)) ||
      window.location.href;
    syncFooterCreditsCurrent(nextUrl);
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
          autoAlpha: 0,
        });
        stopLenis();
      }
      closeNavChrome({ resumeScroll: false });
      initBeforeEnterFunctions(data.next.container);
      applyThemeFrom(data.next.container);
      resetWebflow(data);
    });

    barba.hooks.beforeLeave((data) => {
      destroyVimeoBGVideo(data.current.container);
      destroyLineRevealTestimonials(data.current.container);
      destroyContentRevealScroll();
      destroyScrollRuler();
      destroyParallaxImageSlider();
      destroyParallaxImageGalleryThumbnails();
      destroyTabSystem();
      destroyMaskTextScrollReveal(data.current.container);
    });

    barba.hooks.afterLeave(() => {
      killAllScrollTriggers();
    });

    barba.hooks.enter((data) => {
      initBarbaNavUpdate(data);
      syncNavLocation(data.next.container);
    });

    barba.hooks.afterEnter((data) => {
      resetPage(data.next.container);
      releasePersistentFooter();
      initAfterEnterFunctions(data.next.container);
      initWebflowFormsAndTurnstile(data);
      bindManchesterHashLinks();
      requestAnimationFrame(scrollToLocationHash);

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
      prevent: ({ href }) => {
        try {
          const url = new URL(href, window.location.href);
          return (
            Boolean(url.hash) &&
            samePath(url.pathname, window.location.pathname)
          );
        } catch (err) {
          return false;
        }
      },
      transitions: [
        {
          name: "default",
          sync: true,

          async once(data) {
            initOnceFunctions();
            await runPageOnceAnimation(data.next.container);
            initMaskTextAfterTransition(data.next.container);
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
    if (hasObserver) {
      gsap.registerPlugin(Observer);
    }
    CustomEase.create("osmo", "0.625, 0.05, 0, 1");
    CustomEase.create("slideshow-wipe", "0.6, 0.08, 0.02, 0.99");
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

    disableShutterOverlay();
    initGSAP();
    ensureBarbaNamespace(document);
    bindNativeGetGuard();
    ensureFormSuccessWrappers(document);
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