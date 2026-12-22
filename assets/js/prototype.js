/* Prototype controller: one shared state drives Maya's phone and Lena's console. */
(function () {
  "use strict";
  var A = window.ARV;
  var phoneEl = document.getElementById("phone");
  var consoleEl = document.getElementById("console");
  var noteEl = document.getElementById("screen-note");
  var s = A.load();
  var lastScreen = null;
  var timers = [];
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  var NOTES = {
    wake: ["Wake Up", "Calm first. No task, no data, no choice that matters. A person is one tap away before anything else."],
    comfort: ["Comfort Setup", "Voice on by default and large text, because 2021 habits are the only habits Maya has. Captions stay on screen."],
    home: ["Week One Checklist", "Five tasks from the pilot ticket tags. Money stays locked until identity, because the Returnee Office ID is what unlocks the trust account."],
    "id-intro": ["Confirm Who You Are", "Recognise, don't recall: WCAG 2.2 criterion 3.3.8. Recall questions and a person stay available as alternatives."],
    "id-face": ["Face Match", "Turn on Face Match Fails in the controls to see the failure path. Two unclear results go to a person, never a third try."],
    "id-pick": ["Recognition", "Personal content Maya chose in 2021: a photo, then her trusted contact. Two misses go to a person."],
    "id-questions": ["Recall Alternative", "Kept for people who prefer it. Paste and voice input allowed, spelling forgiven. Still two tries, then a person."],
    "id-done": ["Identity Confirmed", "The Returnee Office issues the ID through an API (assumption A10). This unlocks money."],
    "id-fail": ["Identity Handoff", "Plain words, no blame, a named person with a time, and a list of what she already has, so Maya repeats nothing."],
    money: ["Get Your Money", "Teaches only what the task needs: the Money Since 2021 card sits inside the task, not in a course."],
    around: ["Get Around", "An escort for the first trip is on by default: 9 of 12 pilot people needed one."],
    health: ["Health Check", "Medicine names mapped from 2021, nurse reviewed. Ask A Nurse is a direct handoff; the guide never answers medical questions."],
    people: ["Find Your People", "The heaviest task, so it can wait and can be done with a person. Both sides opted in before anything is shown."],
    guide: ["Guide", "Answers routine how and what questions. Hands to a person on distress, family news, medical or legal topics, or after two answers it can't give."]
  };

  function log(text) { s.log.push({ t: A.clock(s), text: text }); }
  function later(fn, ms) { var id = setTimeout(fn, ms); timers.push(id); return id; }
  function clearTimers() { timers.forEach(clearTimeout); timers = []; }
  function toast(m) { if (window.tpToast) window.tpToast(m); }

  /* ---------- Render with focus kept in place ---------- */
  function keyOf(el) {
    if (!el || !el.closest) return null;
    if (el.id) return { id: el.id };
    var act = el.getAttribute("data-act");
    if (act) return { act: act, arg: el.getAttribute("data-arg") };
    return null;
  }
  function find(root, k) {
    if (!k) return null;
    if (k.id) return root.querySelector("#" + CSS.escape(k.id));
    var sel = '[data-act="' + k.act + '"]' + (k.arg != null ? '[data-arg="' + CSS.escape(k.arg) + '"]' : "");
    return root.querySelector(sel);
  }

  function render() {
    var active = document.activeElement;
    var inPhone = phoneEl.contains(active), inConsole = consoleEl.contains(active);
    var k = keyOf(active);
    var chatOld = phoneEl.querySelector(".ph-chat");
    var stick = !chatOld || chatOld.scrollTop + chatOld.clientHeight >= chatOld.scrollHeight - 40;
    var bodyOld = phoneEl.querySelector(".ph-body");
    var bodyTop = bodyOld ? bodyOld.scrollTop : 0;
    var detailOld = consoleEl.querySelector(".cs-detail");
    var detailTop = detailOld ? detailOld.scrollTop : 0;

    phoneEl.innerHTML = A.phoneHTML(s);
    consoleEl.innerHTML = A.consoleHTML(s);

    var changed = s.screen !== lastScreen;
    var chat = phoneEl.querySelector(".ph-chat");
    if (chat && (stick || changed)) chat.scrollTop = chat.scrollHeight;
    if (!changed) { var b = phoneEl.querySelector(".ph-body"); if (b) b.scrollTop = bodyTop; }
    var d = consoleEl.querySelector(".cs-detail"); if (d) d.scrollTop = detailTop;

    if (changed && lastScreen !== null && inPhone) {
      var h = phoneEl.querySelector(".ph-body h2"); if (h) h.focus({ preventScroll: true });
    } else if (inPhone || inConsole) {
      var target = find(inPhone ? phoneEl : consoleEl, k);
      if (target) target.focus({ preventScroll: true });
      else if (inConsole) { var ch = consoleEl.querySelector("#cs-case-h"); if (ch) ch.focus({ preventScroll: true }); }
      else { var h2 = phoneEl.querySelector(".ph-body h2"); if (h2) h2.focus({ preventScroll: true }); }
    }
    lastScreen = s.screen;
    s.animFrom = s.chat.length;
    s.arrive = false;

    var n = NOTES[s.screen] || NOTES.home;
    noteEl.innerHTML = '<p class="caption-3 eyebrow">On Screen Now</p><p class="title-2">' + n[0] + '</p><p class="body-6 muted">' + n[1] + "</p>";
    var badge = document.getElementById("tab-badge");
    if (badge) {
      var waiting = s.human && s.human.status === "waiting";
      badge.hidden = !waiting;
    }
  }

  /* ---------- Phone actions ---------- */
  function go(screen) {
    s.screen = screen;
    if (screen === "id-intro") { s.face = "idle"; s.qError = null; }
    if (screen === "id-pick") { s.pick = 0; s.wrong = 0; }
  }

  function handoff(reason, o) {
    o = o || {};
    if (s.human && s.human.status !== "resolved") { s.screen = "guide"; return; }
    if (s.human && s.human.status === "resolved") {
      var old = A.allCases(s)[0]; old.live = false; old.id = "c-maya-" + s.log.length; old.transcript = []; old.waited = 0; s.cases.push(old);
    }
    s.human = { reason: reason, at: s.clock, status: "waiting", trigger: o.trigger, via: o.via, whyText: o.why, video: false };
    if (reason === "identity") s.tasks.identity = "human";
    s.guideMode = "human";
    s.chat.push({ from: "system", text: reason === "distress" ? "The guide has stopped. Lena from the Arrival team is joining now." : "Connecting you with Lena from the Arrival team." });
    s.selected = "c-maya";
    s.arrive = true;
    s.screen = "guide";
    log("New " + (reason === "distress" ? "P1 distress" : "P" + (reason === "identity" ? 2 : 3)) + " case: Maya Lindqvist");
    toast(reason === "distress" ? "P1 case sent to Lena's console. A person must join within 5 minutes." : "New case in Lena's console.");
    var wait = reason === "distress" ? 9000 : 14000;
    later(function () {
      if (s.human && s.human.status === "waiting") {
        take(true);
        toast("Lena took the case automatically. Open Lena's Console to reply as her.");
        render();
      }
    }, wait);
  }

  function take(auto) {
    s.human.status = "joined"; s.human.auto = !!auto;
    s.chat.push({ from: "system", text: "Lena joined the chat." });
    log("Lena took Maya's case" + (auto ? " (auto in this demo)" : ""));
    if (auto) {
      var q = { distress: "Hi Maya, I'm Lena. I'm here with you now. You don't have to decide anything today.", identity: "Hi Maya, I'm Lena. This happens a lot after a long sleep. Can we do a short video call?", medical: "Hi Maya, I'm Lena. I'm passing this to our nurse, Jonas. He'll call you within the hour.", people: "Hi Maya, I'd be glad to sit with you. Would tomorrow at 11:00 work?" }[s.human.reason] || "Hi Maya, I'm Lena. What can I help with?";
      s.chat.push({ from: "lena", text: q });
    }
  }

  function lenaSay(text) {
    if (!text.trim() || !s.human || s.human.status !== "joined") return;
    s.chat.push({ from: "lena", text: text.trim() });
    log("Lena replied to Maya");
  }

  function guideBack() {
    s.guideMode = "ai";
    s.chat.push({ from: "system", text: "Lena closed the chat. Your guide is back, and Lena is one tap away." });
  }

  function send(text) {
    text = String(text || "").trim();
    if (!text) return;
    s.chat.push({ from: "me", text: text });
    s.draft = "";
    if (s.guideMode !== "ai") {
      if (s.human && s.human.auto && s.human.status === "joined") {
        later(function () { s.chat.push({ from: "lena", text: "I'm reading this. Take your time, I'm not going anywhere." }); render(); }, 1400);
      }
      return;
    }
    var r = A.answer(text);
    s.typing = true;
    later(function () {
      s.typing = false;
      if (r.kind === "distress") {
        s.chat.push({ from: "guide", text: "Thank you for telling me. I'm getting a person for you right now. You're not alone, and you don't have to decide anything today." });
        log("Guide stopped answering: distress signal");
        handoff("distress", { trigger: text });
      } else if (r.kind === "family") {
        s.chat.push({ from: "guide", text: "News about family should come from a person, not from me. I'm getting someone from the team who can be with you for this." });
        handoff("people", { why: "Maya asked the guide about family: “" + A.esc(text) + "”. News about family always comes from a person." });
      } else if (r.kind === "medical") {
        s.chat.push({ from: "guide", text: "That's a medical question, so a nurse should answer it, not me. I'm passing it to a person now." });
        handoff("medical", { trigger: text });
      } else if (r.kind === "legal") {
        s.chat.push({ from: "guide", text: "That's a legal question, so a person should answer it. I'm passing it on now." });
        handoff("task", { why: "Maya asked a legal question: “" + A.esc(text) + "”. The guide doesn't answer legal questions." });
      } else if (r.kind === "person") {
        s.chat.push({ from: "guide", text: "Of course. I'm getting a person for you." });
        handoff("task", { why: "Maya asked the guide for a person." });
      } else if (r.kind === "ok") {
        s.unknown = 0;
        s.chat.push({ from: "guide", text: r.text });
      } else {
        s.unknown++;
        if (s.unknown >= 2) {
          s.chat.push({ from: "guide", text: "I'm not sure, and I don't want to guess. I'll get a person who can help." });
          handoff("task", { why: "The guide couldn't answer Maya twice in a row, so it handed over instead of guessing." });
        } else s.chat.push({ from: "guide", text: "I'm not sure I understood. Can you say it another way? Or I can get a person." });
      }
      render();
    }, reduce ? 200 : 900);
  }

  function face() {
    s.face = "scanning"; render();
    later(function () {
      if (s.screen !== "id-face") return;
      if (s.faceFail) {
        s.faceTries++;
        if (s.faceTries >= 2) { s.lastVia = "face"; s.face = "idle"; s.screen = "id-fail"; log("Identity: face match unclear twice"); }
        else s.face = "unclear";
      } else s.face = "ok";
      render();
    }, reduce ? 300 : 2200);
  }

  function identityDone(via) {
    s.tasks.identity = "done"; s.screen = "id-done";
    log("Returnee Office issued Maya's ID (" + via + ")");
  }

  var ACT = {
    go: function (a) { go(a); },
    task: function (id) {
      var t = A.TASKS.filter(function (x) { return x.id === id; })[0];
      var st = A.taskState(s, t);
      if (st === "locked") { toast("Confirm who you are first. That unlocks your money."); return; }
      if (st === "human") { s.screen = "guide"; return; }
      if (id === "identity" && st === "done") { s.screen = "id-done"; return; }
      go(t.screen);
    },
    call: function (a) { handoff(a || "task", { via: a === "identity" ? "choice" : undefined, why: a ? undefined : "Maya tapped a button to reach a person." }); },
    handoff: function (a) { handoff(a, { via: a === "identity" ? s.lastVia : undefined }); },
    voice: function () { s.voice = !s.voice; },
    escort: function () { s.escort = !s.escort; },
    "id-start": function () { s.screen = "id-face"; s.face = "idle"; },
    "id-questions": function () { s.screen = "id-questions"; s.qError = null; },
    face: face,
    pick: function (a) {
      if (s.pick === 0) {
        var p = A.PHOTOS.filter(function (x) { return x.id === a; })[0];
        if (p.right) { s.pick = 1; s.wrong = 0; log("Identity: photo recognised"); }
        else s.wrong++;
      } else {
        var c = A.CONTACTS.filter(function (x) { return x.id === a; })[0];
        if (c.right) { identityDone("face and recognition"); return; }
        s.wrong++;
      }
      if (s.wrong >= 2) { s.lastVia = "pick"; s.screen = "id-fail"; log("Identity: two recognition misses"); }
    },
    wallet: function () { s.walletOpen = true; log("Wallet opened, weekly limit €" + s.limit); },
    "money-done": function () { s.tasks.money = "done"; s.screen = "home"; toast("Get Your Money is done."); },
    book: function () { s.booked = true; log("Trip booked" + (s.escort ? " with escort" : "")); },
    "around-done": function () { s.tasks.around = "done"; s.screen = "home"; toast("Get Around is done."); },
    "health-book": function () { if (!s.slot) { s.slotError = true; return; } s.slotError = false; s.healthBooked = true; log("Health check booked: " + s.slot); },
    "health-done": function () { s.tasks.health = "done"; s.screen = "home"; toast("Health Check is done."); },
    "people-ready": function () { s.peopleReady = true; },
    hello: function (a) { s.hellos[a] = true; log("Maya said hello to a family"); },
    "people-done": function () { s.tasks.people = "done"; s.screen = "home"; toast("Find Your People is done."); },
    say: function (a) { send(a); },

    "cs-select": function (a) { s.selected = a; },
    "cs-take": function () { take(false); },
    "cs-quick": function (a) { lenaSay(a); },
    "cs-action": function (a, el) {
      if (el.getAttribute("aria-disabled") === "true") { toast("Start the video check first."); return; }
      var sel = s.selected;
      if (sel !== "c-maya") {
        var c = s.cases.filter(function (x) { return x.id === sel; })[0];
        c.status = "resolved";
        c.outcome = { escort: "Escort booked for tomorrow's first pod trip.", legal: "Sent to the Returnee Office legal desk with her record." }[a] || "Closed by Lena.";
        log(c.name + ": " + c.outcome);
        return;
      }
      var h = s.human;
      if (a === "video") { h.video = true; s.chat.push({ from: "system", text: "Lena started a video call." }); log("Video check started"); return; }
      if (a === "call") { s.chat.push({ from: "system", text: "Lena is calling you." }); log("Lena called Maya"); return; }
      if (a === "counsellor") { s.chat.push({ from: "lena", text: "I've booked Dr. Haddad to come and see you today at 15:00. I'll stay with you until then." }); log("Counsellor booked for 15:00"); return; }
      var outcome = { confirm: "Identity confirmed by video. Money unlocked.", resolve: h.reason === "distress" ? "Marked safe. Check in tomorrow 09:00, counsellor today." : "Resolved with Maya.", nurse: "Passed to nurse Jonas with her medicine list.", visit: "In person visit booked, tomorrow 11:00." }[a];
      if (a === "confirm") { s.tasks.identity = "done"; s.chat.push({ from: "lena", text: "You're confirmed, Maya. Your money is unlocked now." }); log("Returnee Office issued Maya's ID (video check)"); }
      if (a === "visit") s.chat.push({ from: "lena", text: "I'll see you tomorrow at 11:00. We can read Sara's letter together." });
      if (a === "nurse") s.chat.push({ from: "lena", text: "Jonas, our nurse, will call you within the hour." });
      h.status = "resolved"; h.outcome = outcome;
      log("Case resolved: " + outcome);
      guideBack();
    }
  };

  function onAct(el) {
    var a = el.getAttribute("data-act"), fn = ACT[a];
    if (!fn) return;
    if (el.getAttribute("aria-disabled") === "true" && a === "task") { fn(el.getAttribute("data-arg"), el); render(); return; }
    fn(el.getAttribute("data-arg"), el);
    render();
  }

  [phoneEl, consoleEl].forEach(function (root) {
    root.addEventListener("click", function (e) {
      var el = e.target.closest("[data-act]");
      if (!el || el.tagName === "INPUT") return;
      onAct(el);
    });
    root.addEventListener("change", function (e) {
      var el = e.target;
      if (el.name === "ph-size") s.size = el.value;
      else if (el.name === "ph-limit") s.limit = +el.value;
      else if (el.name === "ph-trip") s.trip = el.value;
      else if (el.name === "ph-slot") { s.slot = el.value; s.slotError = false; }
      else return;
      render();
    });
    root.addEventListener("input", function (e) {
      if (e.target.id === "ph-input") s.draft = e.target.value;
      if (e.target.id === "cs-input") s.reply = e.target.value;
      if (e.target.id === "q1" || e.target.id === "q2") s[e.target.id] = e.target.value;
    });
    root.addEventListener("submit", function (e) {
      e.preventDefault();
      var f = e.target.getAttribute("data-form");
      if (f === "chat") send(e.target.msg.value);
      if (f === "reply") { lenaSay(e.target.msg.value); s.reply = ""; }
      if (f === "questions") {
        var q1 = (s.q1 || "").trim(), q2 = (s.q2 || "").trim();
        if (q1.length < 2 || q2.length < 2) s.qError = "Add an answer to both, or pick from photos instead.";
        else if (s.faceFail) {
          s.qTries = (s.qTries || 0) + 1;
          if (s.qTries >= 2) { s.lastVia = "questions"; s.screen = "id-fail"; log("Identity: record questions missed twice"); }
          else s.qError = "These don't match your record yet. One more try, or a person can help.";
        } else { s.qError = null; identityDone("record questions"); }
      }
      render();
    });
  });

  /* ---------- Controls ---------- */
  var PRESETS = {
    happy: ["", "Happy path loaded. Wake up, set comfort, then work through the five tasks."],
    "id-fail": ["id-fail", "Identity fails loaded. Press Start, then Start The Camera twice. The match fails on purpose."],
    distress: ["distress", "Distress loaded. Tap I Want To Go Back, then take the case in Lena's console."]
  };
  document.querySelectorAll("[data-scn]").forEach(function (b) {
    b.addEventListener("click", function () {
      clearTimers();
      var k = b.getAttribute("data-scn");
      s = A.load(PRESETS[k][0] || undefined);
      s.faceFail = k === "id-fail" || ffToggle.checked;
      ffToggle.checked = s.faceFail;
      log("Scenario: " + b.textContent.trim());
      lastScreen = null;
      document.querySelectorAll("[data-scn]").forEach(function (x) { x.setAttribute("aria-pressed", String(x === b)); });
      render();
      toast(PRESETS[k][1]);
      showTab("phone");
      var h = phoneEl.querySelector(".ph-body h2"); if (h) h.focus({ preventScroll: true });
    });
  });
  var ffToggle = document.getElementById("ff-toggle");
  ffToggle.addEventListener("change", function () { s.faceFail = ffToggle.checked; s.faceTries = 0; s.qTries = 0; render(); });

  /* Mobile view switch */
  var tabs = document.querySelectorAll("[data-view]");
  var cols = { phone: document.getElementById("col-phone"), console: document.getElementById("col-console") };
  function showTab(v) {
    tabs.forEach(function (t) { t.setAttribute("aria-pressed", String(t.getAttribute("data-view") === v)); });
    document.getElementById("proto").setAttribute("data-show", v);
  }
  tabs.forEach(function (t) { t.addEventListener("click", function () { showTab(t.getAttribute("data-view")); }); });

  /* Clock: one simulated second per second; only timer text updates, so focus and typing are never disturbed. */
  setInterval(function () {
    s.clock++;
    document.querySelectorAll(".tmr").forEach(function (el) { el.textContent = A.mmss(s.clock - (+el.getAttribute("data-zero"))); });
    document.querySelectorAll("[data-clock]").forEach(function (el) { el.textContent = A.clock(s); });
  }, 1000);

  var q = new URLSearchParams(location.search).get("scenario");
  if (q && PRESETS[q]) { var b0 = document.querySelector('[data-scn="' + q + '"]'); if (b0) b0.click(); else render(); }
  else render();
  window.ARVProto = { get state() { return s; }, render: render, send: send };
})();
