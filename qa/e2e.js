/* Browser QA for the Arrival showcase. Load on any page, then: await TPQA.run()
   Checks the rendered page: title case, dashes and hyphens in visible text, contrast, target size,
   accessible names, one h1, horizontal overflow. Returns a list of problems. */
(function () {
  "use strict";
  var SMALL = ["a", "an", "the", "and", "but", "or", "for", "nor", "on", "at", "to", "by", "in", "of", "vs", "via", "per", "as"];

  function visible(el) {
    var r = el.getBoundingClientRect();
    var cs = getComputedStyle(el);
    return r.width > 0 && r.height > 0 && cs.visibility !== "hidden" && cs.display !== "none" && !el.closest("[hidden], .visually-hidden, [aria-hidden='true'] .notes");
  }
  function titleCaseIssue(text) {
    var words = text.split(/\s+/).filter(function (w) { return w && !/[a-z]\.[a-z]/i.test(w); }).join(" ").replace(/[\u201C\u201D"(),:.?!]/g, " ").split(/\s+/).filter(Boolean);
    var bad = [];
    words.forEach(function (w, i) {
      if (/[._@#$€%0-9]/.test(w) || /[a-z][A-Z]/.test(w)) return;
      if (/^[a-z]/.test(w) && (i === 0 || SMALL.indexOf(w) === -1)) bad.push(w);
    });
    return bad;
  }
  function parse(c) {
    var m = c.match(/rgba?\(([^)]+)\)/); if (!m) return null;
    var p = m[1].split(",").map(parseFloat); return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 };
  }
  function lum(c) {
    function f(v) { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }
    return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b);
  }
  function blend(fg, bg) { var a = fg.a; return { r: fg.r * a + bg.r * (1 - a), g: fg.g * a + bg.g * (1 - a), b: fg.b * a + bg.b * (1 - a), a: 1 }; }
  function bgOf(el) {
    var layers = [];
    for (var n = el; n && n.nodeType === 1; n = n.parentElement) {
      var c = parse(getComputedStyle(n).backgroundColor);
      if (c && c.a > 0) { layers.push(c); if (c.a >= 0.99) break; }
    }
    var base = { r: 0, g: 0, b: 0, a: 1 };
    if (document.documentElement.dataset.theme === "light") base = { r: 255, g: 255, b: 255, a: 1 };
    for (var i = layers.length - 1; i >= 0; i--) base = blend(layers[i], base);
    return base;
  }
  function opacityChain(el) { var o = 1; for (var n = el; n && n.nodeType === 1; n = n.parentElement) o *= parseFloat(getComputedStyle(n).opacity); return o; }

  async function run() {
    var problems = [];
    var h1s = document.querySelectorAll("h1");
    if (h1s.length !== 1) problems.push("h1 count " + h1s.length);

    document.querySelectorAll("h1, h2, h3, h4, h5, h6, .btn, button, .nav-links a, .title-1, .title-2, .title-3, .ph-h, .rail-dot").forEach(function (el) {
      if (!visible(el) || el.closest("[data-verbatim], code") || el.hasAttribute("data-verbatim") || el.matches(".ph-chip, .ph-msg, .cs-chip, .ph-btn.chip, .faq summary *")) return;
      var t = (el.innerText || "").trim().split("\n")[0].trim(); if (!t || t.length > 90) return;
      var bad = titleCaseIssue(t);
      if (bad.length) problems.push("title case: '" + t + "' (" + bad.join(", ") + ")");
    });

    var walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    var node;
    while ((node = walker.nextNode())) {
      var p = node.parentElement; if (!p || p.closest("script, style, code, kbd")) continue;
      var t = node.nodeValue;
      if (/[\u2014\u2013]/.test(t)) problems.push("dash in text: " + t.trim().slice(0, 60));
      var m = t.replace(/\b(check-ins?|one-to-one)\b/gi, "").match(/[A-Za-z]-[A-Za-z]/);
      if (m && visible(p)) problems.push("hyphen in text: " + t.trim().slice(0, 60));
    }

    var seen = 0;
    document.querySelectorAll("body *").forEach(function (el) {
      if (seen > 4000) return; seen++;
      var hasText = Array.prototype.some.call(el.childNodes, function (n) { return n.nodeType === 3 && n.nodeValue.trim(); });
      if (!hasText || !visible(el) || el.closest("svg, .hero-title, .phone.static, .stage-item:not(.on)")) return;
      var cs = getComputedStyle(el);
      if (cs.webkitBackgroundClip === "text" || cs.backgroundClip === "text") return;
      var fg = parse(cs.color); if (!fg) return;
      var bg = bgOf(el);
      var o = opacityChain(el);
      if (o < 0.05) return;
      var eff = blend({ r: fg.r, g: fg.g, b: fg.b, a: fg.a * o }, bg);
      var L1 = lum(eff), L2 = lum(bg);
      var ratio = (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05);
      var size = parseFloat(cs.fontSize), weight = parseInt(cs.fontWeight, 10);
      var large = size >= 24 || (size >= 18.66 && weight >= 700);
      var need = large ? 3 : 4.5;
      if (ratio < need) problems.push("contrast " + ratio.toFixed(2) + " < " + need + ": '" + el.textContent.trim().slice(0, 40) + "' (" + el.className + ")");
    });

    document.querySelectorAll("button, .btn, .nav-links a, .footer-links a, .toc a, .rail-dot, input[type=radio] + label").forEach(function (el) {
      if (!visible(el) || el.closest("[inert], [aria-hidden='true']")) return;
      var r = el.getBoundingClientRect();
      if (r.width < 24 || r.height < 24) problems.push("target " + Math.round(r.width) + "x" + Math.round(r.height) + ": " + (el.innerText || el.getAttribute("aria-label") || "").trim().slice(0, 30));
      if (el.tagName === "BUTTON" && !(el.innerText.trim() || el.getAttribute("aria-label"))) problems.push("button without name");
    });

    if (document.documentElement.scrollWidth > window.innerWidth + 1) problems.push("horizontal overflow " + document.documentElement.scrollWidth + " > " + window.innerWidth);
    return problems;
  }
  window.ARVQA = { run: run };
})();
