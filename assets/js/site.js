/* Shared shell: disclaimer, floating nav, mobile panel, theme toggle, footer, icons, reveals, tagline, toast. */
(function () {
  "use strict";

  var PAGES = [
    { href: "index.html", label: "Overview" },
    { href: "walkthrough.html", label: "Walkthrough" },
    { href: "prototype.html", label: "Prototype" },
    { href: "docs.html", label: "Docs" }
  ];

  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function icon(name, label) {
    var inner = (window.TP_ICONS || {})[name];
    if (!inner) { console.warn("Missing icon: " + name); inner = ""; }
    var a11y = label ? 'role="img" aria-label="' + label + '"' : 'aria-hidden="true" focusable="false"';
    return '<span class="icon"><svg viewBox="0 0 256 256" ' + a11y + '>' + inner + "</svg></span>";
  }
  window.tpIcon = icon;

  function renderIcons(root) {
    (root || document).querySelectorAll("[data-icon]").forEach(function (el) {
      if (el.dataset.iconDone) return;
      el.innerHTML = icon(el.dataset.icon, el.dataset.iconLabel);
      el.dataset.iconDone = "1";
      el.classList.add("icon-host");
    });
  }
  window.tpRenderIcons = renderIcons;

  // WCAG 2.1.1: scrollable table wrappers must be reachable by keyboard.
  function scrollRegions(root) {
    (root || document).querySelectorAll(".table-wrap").forEach(function (w) {
      if (w.hasAttribute("tabindex")) return;
      var cap = w.querySelector("caption");
      var sec = w.closest("section");
      var h = sec && sec.querySelector("h2, h3");
      var name = cap ? cap.textContent : h ? h.textContent + " table" : "Table";
      w.setAttribute("tabindex", "0");
      w.setAttribute("role", "region");
      w.setAttribute("aria-label", name.trim() + ", scrolls sideways on small screens");
    });
  }
  window.tpScrollRegions = scrollRegions;

  // Copy buttons: <button data-copy="#id"> copies the text of the target.
  document.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest("[data-copy]");
    if (!b) return;
    var el = document.querySelector(b.getAttribute("data-copy"));
    if (!el) return;
    var say = function (m) { if (window.tpToast) window.tpToast(m); };
    var fallback = function () {
      var ta = document.createElement("textarea");
      ta.value = el.textContent; ta.setAttribute("readonly", "");
      ta.style.cssText = "position:fixed;top:0;left:0;opacity:0";
      document.body.appendChild(ta); ta.select();
      var ok = false;
      try { ok = document.execCommand("copy"); } catch (err) { ok = false; }
      ta.remove(); b.focus();
      if (ok) { say("Copied to the clipboard."); return; }
      var r = document.createRange(); r.selectNodeContents(el);
      var sel = window.getSelection(); sel.removeAllRanges(); sel.addRange(r);
      say("Copy is blocked here. The text is selected; press Command or Control and C.");
    };
    if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(el.textContent).then(function () { say("Copied to the clipboard."); }, fallback);
    else fallback();
  });

  function currentPage() {
    var p = location.pathname.split("/").pop();
    return p === "" ? "index.html" : p;
  }

  function buildHeader() {
    var host = document.getElementById("site-header");
    if (!host) return;
    var cur = currentPage();
    var links = PAGES.map(function (p) {
      var on = p.href === cur ? ' aria-current="page"' : "";
      return '<li><a href="' + p.href + '"' + on + ">" + p.label + "</a></li>";
    }).join("");
    host.innerHTML =
      '<div class="disclaimer" role="note"><strong>Fictional Case Study.</strong> Travel to the Future Cryonics, the year 2300, every person and every number are invented for a product case.</div>' +
      '<div class="nav-wrap"><nav class="nav" aria-label="Main">' +
      '<a class="brand" href="index.html"><span class="brand-mark" aria-hidden="true" data-brand-icon></span><span>Arrival</span></a>' +
      '<ul class="nav-links">' + links + "</ul>" +
      '<div class="nav-tools">' +
      '<button class="icon-btn" type="button" id="theme-toggle" aria-label="Switch to light mode"></button>' +
      '<button class="icon-btn menu-btn" type="button" id="menu-toggle" aria-expanded="false" aria-controls="mobile-panel" aria-label="Open menu"><span class="menu-lines" aria-hidden="true"><span></span><span></span><span></span></span></button>' +
      "</div></nav></div>" +
      '<div class="mobile-panel" id="mobile-panel" hidden><nav aria-label="Mobile"><ul>' + links + "</ul></nav></div>";
  }

  function buildFooter() {
    var host = document.getElementById("site-footer");
    if (!host) return;
    host.className = "footer";
    host.innerHTML =
      '<div class="container footer-grid">' +
      '<p class="caption-2 muted">Arrival, a product case for Travel to the Future Cryonics. Fictional company, fictional year 2300. Built 17 December 2026.</p>' +
      '<ul class="footer-links caption-1">' +
      '<li><a href="docs.html#assumptions">Assumptions</a></li>' +
      '<li><a href="docs.html#help">Help</a></li>' +
      '<li><a href="docs.html#sources">Sources</a></li>' +
      "</ul></div>";
  }

  function applyThemeButton() {
    var btn = document.getElementById("theme-toggle");
    if (!btn) return;
    var dark = document.documentElement.dataset.theme !== "light";
    btn.innerHTML = icon(dark ? "sun" : "moon");
    btn.setAttribute("aria-label", dark ? "Switch to light mode" : "Switch to dark mode");
  }

  function setTheme(t) {
    document.documentElement.dataset.theme = t;
    try { localStorage.setItem("arv-theme", t); } catch (e) { /* storage blocked */ }
    applyThemeButton();
    document.dispatchEvent(new CustomEvent("arv-theme", { detail: t }));
  }

  function wireNav() {
    var themeBtn = document.getElementById("theme-toggle");
    if (themeBtn) themeBtn.addEventListener("click", function () {
      setTheme(document.documentElement.dataset.theme === "light" ? "dark" : "light");
    });
    applyThemeButton();

    var menuBtn = document.getElementById("menu-toggle");
    var panel = document.getElementById("mobile-panel");
    if (!menuBtn || !panel) return;
    var items = panel.querySelectorAll("li");
    function open(state) {
      menuBtn.setAttribute("aria-expanded", String(state));
      menuBtn.setAttribute("aria-label", state ? "Close menu" : "Open menu");
      menuBtn.classList.toggle("menu-open", state);
      if (state) {
        panel.hidden = false;
        items.forEach(function (li, i) { li.style.transitionDelay = Math.min(i * 60, 400) + "ms"; });
        requestAnimationFrame(function () { panel.classList.add("open"); });
        document.body.style.overflow = "hidden";
        var first = panel.querySelector("a"); if (first) setTimeout(function () { first.focus(); }, 60);
      } else {
        panel.classList.remove("open");
        items.forEach(function (li) { li.style.transitionDelay = "0ms"; });
        document.body.style.overflow = "";
        setTimeout(function () { if (!panel.classList.contains("open")) panel.hidden = true; }, 500);
      }
    }
    menuBtn.addEventListener("click", function () { open(menuBtn.getAttribute("aria-expanded") !== "true"); });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && menuBtn.getAttribute("aria-expanded") === "true") { open(false); menuBtn.focus(); }
    });
    panel.addEventListener("click", function (e) { if (e.target.closest("a")) open(false); });
    window.addEventListener("resize", function () { if (window.innerWidth > 900 && menuBtn.getAttribute("aria-expanded") === "true") open(false); });
  }

  function reveals() {
    var els = document.querySelectorAll(".reveal");
    if (reduceMotion || !("IntersectionObserver" in window)) { els.forEach(function (e) { e.classList.add("in"); }); return; }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add("in"); io.unobserve(en.target); } });
    }, { rootMargin: "0px 0px -10% 0px", threshold: 0.08 });
    els.forEach(function (e) { io.observe(e); });
  }

  function tagline() {
    document.querySelectorAll("[data-tagline]").forEach(function (el) {
      var lines = el.innerHTML.split(/<br\s*\/?>/i);
      el.innerHTML = lines.map(function (line) {
        return line.trim().split(/\s+/).map(function (w) { return '<span class="word">' + w + "</span>"; }).join(" ");
      }).join("<br>");
      var words = Array.prototype.slice.call(el.querySelectorAll(".word"));
      if (reduceMotion) { words.forEach(function (w) { w.classList.add("on"); }); return; }
      var ticking = false;
      function update() {
        ticking = false;
        var trigger = window.innerHeight * 0.62;
        words.forEach(function (w) {
          if (w.getBoundingClientRect().top < trigger) w.classList.add("on");
        });
      }
      window.addEventListener("scroll", function () {
        if (!ticking) { ticking = true; requestAnimationFrame(update); }
      }, { passive: true });
      update();
    });
  }

  function toast(msg) {
    var region = document.getElementById("toast-region");
    if (!region) {
      region = document.createElement("div");
      region.id = "toast-region"; region.className = "toast-region";
      region.setAttribute("role", "status"); region.setAttribute("aria-live", "polite");
      document.body.appendChild(region);
    }
    var t = document.createElement("div");
    t.className = "toast"; t.textContent = msg;
    region.appendChild(t);
    setTimeout(function () { t.remove(); }, 4200);
  }
  window.tpToast = toast;

  buildHeader();
  buildFooter();
  var bm = document.querySelector("[data-brand-icon]");
  if (bm) bm.innerHTML = icon("sun-horizon");
  renderIcons();
  scrollRegions();
  wireNav();
  reveals();
  tagline();
})();
