/* Scrollytelling: the active step drives the sticky stage, the rail and the travelling guide icon.
   Phone and console frames are drawn by the same render functions as the prototype. */
(function () {
  "use strict";
  var A = window.ARV, I = A.I;
  var steps = Array.prototype.slice.call(document.querySelectorAll(".step"));
  var dotsEl = document.getElementById("rail-dots");
  var guide = document.getElementById("guide");
  var orb = document.getElementById("guide-orb");
  var fill = document.getElementById("rail-fill");
  var a = document.getElementById("stage-a");
  var b = document.getElementById("stage-b");
  var front = a, back = b;
  var active = -1;
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function st(fn) { var s = A.load(); s.clock = 0; fn(s); return s; }
  var STATES = {
    wake: st(function () {}),
    comfort: st(function (s) { s.screen = "comfort"; }),
    home: st(function (s) { s.screen = "home"; }),
    pick: st(function (s) { s.screen = "id-pick"; }),
    fail: st(function (s) { s.screen = "id-fail"; }),
    "cs-identity": st(function (s) { s.human = { reason: "identity", via: "face", at: -96, status: "waiting" }; s.selected = "c-maya"; }),
    money: st(function (s) { s.screen = "money"; s.tasks.identity = "done"; }),
    around: st(function (s) { s.screen = "around"; s.tasks.identity = "done"; s.tasks.money = "done"; }),
    guide: st(function (s) {
      s.screen = "guide"; s.tasks.identity = "done"; s.tasks.money = "done";
      s.chat.push({ from: "me", text: "How do I pay for food?" }, { from: "guide", text: A.answer("pay").text });
    }),
    distress: st(function (s) {
      s.screen = "guide"; s.tasks.identity = "done"; s.tasks.money = "done";
      s.chat.push({ from: "me", text: "I want to go back. Everyone I knew is gone." },
        { from: "guide", text: "Thank you for telling me. I'm getting a person for you right now. You're not alone, and you don't have to decide anything today." },
        { from: "system", text: "The guide has stopped. Lena from the Arrival team is joining now." });
      s.guideMode = "human"; s.human = { reason: "distress", at: -42, status: "waiting", trigger: "I want to go back. Everyone I knew is gone." };
    }),
    "cs-distress": st(function (s) {
      s.tasks.identity = "done"; s.tasks.money = "done";
      s.chat.push({ from: "me", text: "I want to go back. Everyone I knew is gone." },
        { from: "guide", text: "Thank you for telling me. I'm getting a person for you right now." },
        { from: "lena", text: "Hi Maya, I'm Lena. I'm here with you now. You don't have to decide anything today." });
      s.guideMode = "human"; s.human = { reason: "distress", at: -130, status: "joined", trigger: "I want to go back. Everyone I knew is gone." }; s.selected = "c-maya";
    }),
    done: st(function (s) { s.screen = "home"; Object.keys(s.tasks).forEach(function (k) { s.tasks[k] = "done"; }); })
  };

  steps.forEach(function (s, i) {
    var li = document.createElement("li");
    var title = s.querySelector("h2").textContent;
    li.innerHTML = '<button type="button" class="rail-dot" aria-label="Go to step ' + (i + 1) + ": " + title + '"><span>' + (i + 1) + "</span></button>";
    li.querySelector("button").addEventListener("click", function () {
      s.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "center" });
      var h = s.querySelector("h2"); h.setAttribute("tabindex", "-1");
      setTimeout(function () { h.focus({ preventScroll: true }); }, reduce ? 0 : 600);
    });
    dotsEl.appendChild(li);
  });
  var dots = Array.prototype.slice.call(dotsEl.querySelectorAll(".rail-dot"));

  function panel(kind) {
    if (kind === "pilot") {
      return '<div class="wt-panel stack-200"><p class="caption-3 eyebrow">Pilot Support Log, First 30 Days</p><p class="wt-big">492</p><p class="caption-2 muted">Contacts from 12 people. 41 each.</p>' +
        '<div class="bar-split in" aria-hidden="true"><span class="b1" style="width:62%"></span><span class="b2" style="width:23%"></span><span class="b3" style="width:15%"></span></div>' +
        '<ul class="legend"><li><i style="background:var(--accent-bg)"></i>62% Help me do X</li><li><i style="background:var(--violet-bg)"></i>23% Help me understand X</li><li><i style="background:var(--rose-bg)"></i>15% Distress</li></ul>' +
        '<p class="caption-5 muted">Invented pilot data, assumptions A1 and A2.</p></div>';
    }
    if (kind === "scale") {
      var dotsRed = "", dotsGreen = "";
      for (var i = 0; i < 92; i++) dotsRed += '<i style="--i:' + i + '"></i>';
      for (var j = 0; j < 18; j++) dotsGreen += '<i style="--i:' + j + '"></i>';
      return '<div class="wt-panel stack-200"><p class="caption-3 eyebrow">Agents Needed At 300 Revivals A Day</p><div class="wt-vs">' +
        '<div><p class="title-4 muted">People Only</p><p class="wt-big" style="color:var(--rose)">460</p><p class="caption-5 muted">About €2.3M a month</p></div>' +
        '<div><p class="title-4 muted">With Arrival</p><p class="wt-big" style="color:var(--lime)">90</p><p class="caption-5 muted">About €630k a month, guide included</p></div></div>' +
        '<div class="wt-people" aria-hidden="true">' + dotsRed + '</div><div class="wt-people small" aria-hidden="true">' + dotsGreen + "</div>" +
        '<p class="caption-5 muted">Each square is 5 agents. Invented numbers, assumptions A4 to A8.</p></div>';
    }
    return '<div class="wt-panel stack-200"><p class="caption-3 eyebrow">North Star</p><p class="title-2">Self Sufficient By Day 30</p>' +
      '<div class="wt-vs"><div><p class="title-4 muted">Pilot</p><p class="wt-big">17%</p><p class="caption-5 muted">2 of 12 people</p></div><div><p class="title-4 muted">Target, Month 4</p><p class="wt-big" style="color:var(--accent)">60%</p><p class="caption-5 muted">5 tasks done, no escort in 7 days</p></div></div>' +
      '<div class="wt-row"><span class="icon-tile tone-rose">' + I("shield-check") + '</span><div><p class="title-3">Guardrail</p><p class="caption-2 muted">Zero missed distress handoffs, audited weekly.</p></div></div>' +
      '<div class="wt-row"><span class="icon-tile tone-cyan">' + I("timer") + '</span><div><p class="title-3">Distress To A Person</p><p class="caption-2 muted">p95 under 5 minutes.</p></div></div></div>';
  }

  function fit(el) {
    var c = el.firstElementChild; if (!c) return;
    c.style.setProperty("--k", 1);
    var w = c.offsetWidth, h = c.offsetHeight, cw = el.clientWidth, ch = el.clientHeight;
    var k = Math.min(1, (cw - 8) / w, (ch - 8) / h);
    c.style.setProperty("--k", Math.max(0.3, k).toFixed(3));
  }

  function render(i) {
    var s = steps[i], html;
    if (s.dataset.panel) html = panel(s.dataset.panel);
    else if (s.dataset.console) html = A.consoleHTML(STATES[s.dataset.console]);
    else html = '<div class="phone static">' + A.phoneHTML(STATES[s.dataset.screen]) + "</div>";
    back.innerHTML = html;
    back.querySelectorAll("button, a, input").forEach(function (el) { el.tabIndex = -1; });
    back.querySelectorAll("[id]").forEach(function (el) { el.removeAttribute("id"); });
    back.querySelectorAll("[aria-live], [role=status], [role=alert]").forEach(function (el) { el.removeAttribute("aria-live"); el.removeAttribute("role"); });
    back.classList.add("on");
    front.classList.remove("on");
    var t = front; front = back; back = t;
    fit(front);
  }

  function setActive(i) {
    if (i === active) return;
    active = i;
    steps.forEach(function (s, j) { s.classList.toggle("active", j === i); });
    dots.forEach(function (d, j) {
      d.classList.toggle("done", j < i);
      if (j === i) d.setAttribute("aria-current", "step"); else d.removeAttribute("aria-current");
    });
    var s = steps[i];
    guide.dataset.tone = s.dataset.tone || "accent";
    orb.innerHTML = I(s.dataset.iconName);
    if (!reduce) { orb.classList.remove("pop"); void orb.offsetWidth; orb.classList.add("pop"); }
    var dot = dots[i];
    var y = dot.offsetTop + dot.offsetHeight / 2;
    if (window.matchMedia("(min-width: 1024px)").matches) guide.style.transform = "translateY(" + (y - 28) + "px)";
    else guide.style.transform = "";
    fill.style.transform = "scaleY(" + (steps.length > 1 ? i / (steps.length - 1) : 1) + ")";
    render(i);
  }

  if ("IntersectionObserver" in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { if (en.isIntersecting) setActive(steps.indexOf(en.target)); });
    }, { rootMargin: window.matchMedia("(max-width: 1023px)").matches ? "-62% 0px -28% 0px" : "-45% 0px -45% 0px", threshold: 0 });
    steps.forEach(function (s) { io.observe(s); });
  }
  setActive(0);
  window.addEventListener("resize", function () { var i = active; active = -1; setActive(i); });
  document.addEventListener("arv-theme", function () { var i = active; active = -1; setActive(i); });
  window.ARVWalk = { setActive: setActive, get active() { return active; } };
})();
