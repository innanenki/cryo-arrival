/* Prototype controller: one shared state drives Maya's phone and Lena's console. */
(function () {
  "use strict";
  var A = window.ARV;
  var phoneEl = document.getElementById("phone");
  var consoleEl = document.getElementById("console");
  var noteEl = document.getElementById("screen-note");
  var s = A.load();
  var lastScreen = null, lastStep = null;
  var timers = [], podTimer = null, breathTimer = null;
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  var NOTES = {
    wake: ["Wake Up", "Calm first. The first thing Maya learns is that she's safe and that others woke up too. A person is one tap away.", "Safety"],
    comfort: ["Comfort Setup", "Large text and voice on by default. Captions always stay on screen.", "Safety"],
    face: ["Face Match", "Maya agrees before the camera starts. Nothing to remember or type. It keeps circles safe, because everyone inside has confirmed who they are. Pick Error: Face Match Fails above to see what happens when it doesn't work.", "Safety"],
    "id-fail": ["Error State", "Two tries, then a named person. No blame, no dead end, and nothing to explain twice.", "Safety"],
    checkin: ["Daily Check-In", "Maya decides first who may see her answers. Then it's one tap, always optional. If she shares it, Low brings in a person the same day. It's how a small team knows who needs them most.", "Body And Mind"],
    breathe: ["A Quiet Minute", "Something to do in a hard moment, with a person still one tap away.", "Body And Mind"],
    home: ["The Pyramid Is The Home Screen", "Five needs, from body to purpose. Every level is open from the start, because people don't heal in a fixed order. Belong is highlighted: it's the need a one way trip takes away.", "All Five Needs"],
    well: ["Feel Well", "The base of the pyramid. Rest counts as progress.", "Body"],
    health: ["Health Check", "A real visit with a real nurse that covers body and mood. The app only books it.", "Body"],
    safe: ["Feel Safe", "Makes the outside world predictable, one thing at a time.", "Safety"],
    around: ["Get Around", "The animation shows the whole ride before Maya takes it, so the first pod isn't a surprise. Someone from her circle can ride along.", "Safety"],
    belong: ["Belong", "The heart of the product: people who share the same loss and the same first weeks.", "Belonging"],
    circle: ["Your Circle", "About eight people from the same era, awake at the same time, in the same city. Say something and see who answers. Grief is welcome here. Only a message that sounds like danger goes to Lena and not to the circle.", "Belonging"],
    gathering: ["Tonight's Gathering", "The app's job is to get people into a room together. Just listening is a real option.", "Belonging"],
    letter: ["A Letter From The Past", "Families can leave a letter for the day someone wakes. It's never opened by surprise, and Lena can sit with her.", "Belonging"],
    value: ["Feel Valued", "Being helped is not enough. People recover a role when they can give something back.", "Esteem"],
    purpose: ["Purpose", "Goes back to why they chose the future, and turns it into one small step with other people.", "Purpose"],
    guide: ["Guide", "Explains today's world in plain words. Loneliness leads to the circle, distress leads to a person.", "Safety"]
  };

  function log(text) { s.log.push({ t: A.clock(s), text: text }); }
  function later(fn, ms) { var id = setTimeout(fn, ms); timers.push(id); return id; }
  function clearTimers() { timers.forEach(clearTimeout); timers = []; clearTimeout(podTimer); clearTimeout(breathTimer); }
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
    return root.querySelector('[data-act="' + k.act + '"]' + (k.arg != null ? '[data-arg="' + CSS.escape(k.arg) + '"]' : ""));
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
    var stageOld = phoneEl.querySelector("#pod-stage");
    var stageKey = s.pod.step + "|" + s.buddy + "|" + s.id;

    phoneEl.innerHTML = A.phoneHTML(s);
    consoleEl.innerHTML = A.consoleHTML(s);

    /* Keep the running pod scene: replacing it would restart the step. */
    var stageNew = phoneEl.querySelector("#pod-stage");
    if (stageNew && stageOld && stageKey === lastStep && !s.pod.restart) { stageOld.className = stageNew.className; stageNew.replaceWith(stageOld); }
    s.pod.restart = false;
    lastStep = stageNew ? stageKey : null;

    /* A step change inside a screen (check-in answered, trip planned) moves focus like a new screen does. */
    var view = s.screen + "|" + (phoneEl.querySelector(".ph-body h2") || {}).textContent;
    var changed = view !== lastScreen && s.screen !== "guide" || (s.screen === "guide" && (lastScreen || "").indexOf("guide|") !== 0);
    var chat = phoneEl.querySelector(".ph-chat");
    if (chat && (stick || changed)) chat.scrollTop = chat.scrollHeight;
    if (!changed) { var b = phoneEl.querySelector(".ph-body"); if (b) b.scrollTop = bodyTop; }
    var d = consoleEl.querySelector(".cs-detail"); if (d) d.scrollTop = detailTop;

    if (changed && lastScreen !== null && inPhone) {
      var h = phoneEl.querySelector(".ph-body h2"); if (h) h.focus({ preventScroll: true });
    } else if (inPhone || inConsole) {
      var target = find(inPhone ? phoneEl : consoleEl, k);
      if (target) {
        target.focus({ preventScroll: true });
        if (target.tagName === "INPUT" && target.type === "text") target.setSelectionRange(target.value.length, target.value.length);
      }
      else if (inConsole) { var ch = consoleEl.querySelector("#cs-case-h"); if (ch) ch.focus({ preventScroll: true }); }
      else { var h2 = phoneEl.querySelector(".ph-body h2"); if (h2) h2.focus({ preventScroll: true }); }
    }
    lastScreen = view;
    s.animFrom = s.chat.length;
    s.wall.forEach(function (m) { m.isNew = false; });
    s.arrive = false;

    var n = NOTES[s.screen] || NOTES.home;
    var noteKey = s.screen;
    if (noteEl.getAttribute("data-k") !== noteKey) {
      noteEl.setAttribute("data-k", noteKey);
      noteEl.innerHTML = '<p class="caption-3 eyebrow">Need: ' + n[2] + '</p><p class="title-2">' + n[0] + '</p><p class="body-6 muted">' + n[1] + "</p>";
    }
    var badge = document.getElementById("tab-badge");
    if (badge) badge.hidden = !(s.human && s.human.status === "waiting");
  }

  /* ---------- Pod ride ---------- */
  function podSchedule() {
    clearTimeout(podTimer);
    if (!s.pod.playing) return;
    podTimer = setTimeout(function () {
      if (s.screen !== "around" || !s.pod.playing) return;
      if (s.pod.step < A.POD.length - 1) { s.pod.step++; podSchedule(); }
      else s.pod.playing = false;
      render();
    }, A.POD[s.pod.step].ms + (reduce ? 1500 : 300));
  }
  function podStart(from) { s.pod.step = from; s.pod.playing = true; s.pod.restart = true; podSchedule(); }

  /* ---------- Breathing ---------- */
  function breathNext() {
    clearTimeout(breathTimer);
    if (!s.breath.on) return;
    breathTimer = setTimeout(function () {
      var b = s.breath; if (!b.on || s.screen !== "breathe") return;
      if (b.phase === "in") b.phase = "out";
      else { b.round++; if (b.round >= 6) { b.on = false; b.done = true; } else b.phase = "in"; }
      render(); breathNext();
    }, s.breath.phase === "in" ? 4000 : 6000);
  }

  /* ---------- Phone actions ---------- */
  function go(screen) {
    s.screen = screen;
    s.leaving = false; s.reporting = false; s.reportSent = null;
    if (screen !== "around") { clearTimeout(podTimer); s.pod.playing = false; }
    if (screen !== "breathe") { clearTimeout(breathTimer); s.breath = { on: false, phase: "in", round: 0, done: false }; }
    if (screen === "face") s.face = s.id === "done" ? "ok" : "idle";
    if (screen === "face" && s.id === "human") s.screen = "guide";
    if (screen === "checkin") s.moodStep = "ask";
    if (screen === "around") { if (s.tripBooked || reduce) { s.pod = { step: 0, playing: false }; } else podStart(0); }
  }

  function handoff(reason, o) {
    o = o || {};
    s.leaving = false; clearTimeout(podTimer); s.pod.playing = false; clearTimeout(breathTimer); s.breath.on = false;
    if (s.human && s.human.status !== "resolved") {
      if (reason === "distress") {
        if (s.human.reason !== "distress") { log("Maya's case raised to P1"); toast("Maya's case is now first in Lena's console."); }
        else log("Maya sent another message that sounds like distress");
        s.human.reason = "distress"; s.human.whyText = null; if (o.trigger) s.human.trigger = o.trigger;
        s.selected = "c-maya"; s.arrive = true;
      }
      s.screen = "guide"; return;
    }
    if (s.human) {
      var old = A.allCases(s)[0]; old.live = false; old.id = "c-maya-" + s.log.length; old.transcript = []; old.waited = 0; s.cases.push(old);
    }
    s.cases = s.cases.filter(function (c) { return c.id !== "c-maya-checkin"; });
    s.human = { reason: reason, at: s.clock, status: "waiting", trigger: o.trigger, via: o.via, whyText: o.why, video: false };
    if (reason === "identity") s.id = "human";
    s.guideMode = "human"; s.offer = false; s.unknown = 0;
    s.chat.push({ from: "system", text: reason === "distress" ? "Lena from the support team is joining now." : "Connecting you with Lena from the support team." });
    s.selected = "c-maya"; s.arrive = true; s.screen = "guide";
    log(reason === "distress" ? "Maya needs someone now" : "Maya asked for you");
    toast(reason === "distress" ? "Lena's console shows Maya first. A person joins within 5 minutes." : "Lena can see Maya in her console.");
    later(function () {
      if (s.human && s.human.status === "waiting") {
        take(true);
        toast("Lena joined automatically in this demo. Reply as her in the console.");
        render();
      }
    }, reason === "distress" ? 9000 : 14000);
  }

  function take(auto) {
    s.human.status = "joined"; s.human.auto = !!auto;
    s.chat.push({ from: "system", text: "Lena joined the chat." });
    log("You joined Maya" + (auto ? " (automatic in this demo)" : ""));
    if (auto) {
      var q = { distress: "Hi Maya, I'm Lena. I'm here with you now. You don't have to decide anything today.", mood: "Hi Maya, I'm Lena. Thank you for telling us how today feels. Do you want to tell me about it?", heavy: "Hi Maya, I'm Lena. Thank you for saying it out loud. I have time now. What is today like?", lonely: "Hi Maya, I'm Lena. I'm glad you told us. Do you want to tell me about it?", identity: "Hi Maya, I'm Lena. This happens a lot after a long sleep. Can we do a short video call?", medical: "Hi Maya, I'm Lena. I'm passing this to our nurse, Jonas. He'll call you within the hour.", letter: "Hi Maya, I'd be glad to sit with you. Would tomorrow at 11:00 work?", circle: "Hi Maya, that's completely fine. What kind of company would suit you better?" }[s.human.reason] || "Hi Maya, I'm Lena. What can I help with?";
      s.chat.push({ from: "lena", text: q });
    }
  }

  function lenaSay(text) {
    if (!text.trim() || !s.human || s.human.status !== "joined") return;
    s.chat.push({ from: "lena", text: text.trim() });
    log("You wrote to Maya");
  }

  function send(text) {
    text = String(text || "").trim();
    if (!text || s.typing) return;
    s.chat.push({ from: "me", text: text });
    s.draft = ""; s.offer = false;
    if (s.guideMode !== "ai") {
      if (A.answer(text).kind === "distress") handoff("distress", { trigger: text });
      if (s.human && s.human.auto && s.human.status === "joined") {
        later(function () { if (s.human && s.human.status === "joined") { s.chat.push({ from: "lena", text: "I'm reading this. Take your time, I'm not going anywhere." }); render(); } }, 1400);
      }
      return;
    }
    var r = A.answer(text);
    s.typing = true;
    later(function () {
      s.typing = false;
      var g = function (t) { s.chat.push({ from: "guide", text: t }); };
      if (r.kind !== "unknown") s.unknown = 0;
      if (r.kind === "distress") { g("Thank you for telling me. I'm getting a person for you right now. You're not alone, and you don't have to decide anything today."); handoff("distress", { trigger: text }); }
      else if (r.kind === "lonely") {
        g("That makes sense, and you're not the only one who feels it this week. I'm not the right company for this. The people in your circle might be, and Lena is here too.");
        s.offer = "lonely";
        if (s.share) log("Maya told the guide she feels lonely");
      }
      else if (r.kind === "heavy") { g("Thank you for telling me. That sounds heavy, and a person can help with it better than I can. Shall I get Lena?"); s.offer = "heavy"; }
      else if (r.kind === "family") { g("Questions about family should come from a person, not from me. I'm getting Lena for you."); handoff("letter", { why: "Maya asked the guide about family: “" + A.esc(text) + "”. News about family always comes from a person." }); }
      else if (r.kind === "medical") { g("That's a health question, so a nurse should answer it, not me. I'm passing it to a person now."); handoff("medical", { trigger: text }); }
      else if (r.kind === "person") { g("Of course. I'm getting a person for you."); handoff("task", { why: "Maya asked the guide for a person." }); }
      else if (r.kind === "ok") g(r.text);
      else {
        s.unknown++;
        if (s.unknown >= 2) { g("I'm not sure, and I don't want to guess. I'll get a person who can help."); handoff("task", { why: "The guide couldn't answer Maya twice in a row, so it brought you in instead of guessing." }); }
        else g("I'm not sure I understood. Can you say it another way? Or I can get a person.");
      }
      render();
    }, reduce ? 200 : 900);
  }

  function post(text) {
    text = String(text || "").trim();
    if (!text) return;
    s.circleDraft = "";
    var kind = A.answer(text).kind;
    if (kind === "distress") {
      log("Message kept private and sent to you, not to the circle");
      s.chat.push({ from: "me", text: text });
      s.chat.push({ from: "guide", text: "I didn't post this to your circle. I passed it to Lena, so she can be with you." });
      handoff("distress", { trigger: text });
      return;
    }
    s.heavyOffer = kind === "heavy" && !(s.human && s.human.status !== "resolved");
    s.wall.push({ from: "maya", text: text, isNew: true });
    if (!s.posted) log("Maya said hello to her circle");
    var first = !s.posted; s.posted = true;
    if (first) {
      later(function () { s.circleTyping = "Tomás"; render(); }, 900);
      later(function () { s.circleTyping = "Grace"; s.wall.push({ from: "tomas", text: "Hi Maya. First days are a lot. I'm two doors down, in room 14. Knock any time.", me: 1, isNew: true }); render(); scrollWall(); }, 3200);
      later(function () { s.circleTyping = null; s.wall.push({ from: "grace", text: "Welcome, Maya. Sit with us tonight if you like. You don't have to say a word.", me: 2, isNew: true }); render(); scrollWall(); }, 6000);
    }
  }
  function scrollWall() { if (s.screen !== "circle") return; var l = phoneEl.querySelector(".ph-post:last-child"); if (l) l.scrollIntoView({ block: "nearest" , behavior: reduce ? "auto" : "smooth" }); }

  function face() {
    s.face = "scanning"; render();
    later(function () {
      if (s.screen !== "face" || s.face !== "scanning") return;
      if (s.faceFail) {
        s.faceTries++;
        if (s.faceTries >= 2) { s.face = "idle"; s.screen = "id-fail"; log("Face match didn't work twice for Maya"); }
        else s.face = "unclear";
      } else { s.face = "ok"; s.id = "done"; log("Maya confirmed by face match"); }
      render();
    }, reduce ? 300 : 2200);
  }

  var ACT = {
    go: go,
    level: function (id) { go(id); },
    share: function (a) { s.share = a === "ask" ? null : a === "yes"; s.moodStep = "ask"; if (!s.share) s.cases = s.cases.filter(function (c) { return c.id !== "c-maya-checkin"; }); },
    "heavy-no": function () { s.heavyOffer = false; },
    report: function () { s.reporting = true; s.reportWho = null; s.reportError = false; },
    "report-close": function () { s.reportSent = null; },
    "report-send": function () {
      if (!s.reportWho) { s.reportError = true; return; }
      var all = s.reportWho === "all", n = all ? "the whole circle" : A.CIRCLE.filter(function (c) { return c.id === s.reportWho; })[0].name;
      var id = "c-report-" + s.log.length;
      if (!all) s.hidden[s.reportWho] = true;
      s.cases.push({ id: id, name: "Maya Lindqvist", age: 34, day: 1, prio: 2, reason: "report", reasonText: "Something didn't feel right in her circle", waited: -s.clock, status: "waiting",
        why: "Maya reported a problem with " + n + "." + (all ? "" : " She no longer sees messages from " + n + "."), shared: ["Who it is about: " + n, "The circle and its host haven't been told"], transcript: [],
        next: "Talk to Maya first and ask what happened. Then decide together what to do.", actions: [["reportcall", "Talk To Maya", "primary"], ["reportmove", "Offer Another Circle", "secondary"]] });
      s.selected = id; s.arrive = true; s.reporting = false; s.reportSent = s.reportWho; log("Maya reported a problem in her circle");
    },
    call: function (a) { s.heavyOffer = false; handoff(a || "task", { why: a ? undefined : "Maya tapped a button to reach a person." }); },
    handoff: function (a) { handoff(a, { via: a === "identity" ? "face" : undefined }); },
    voice: function () { s.voice = !s.voice; },
    face: face,
    mood: function (a) {
      s.mood = a; s.moodStep = "after"; if (s.share) log("Maya checked in: " + A.moodLabel(s));
      s.cases = s.cases.filter(function (c) { return c.id !== "c-maya-checkin"; });
      if (a === "low" && s.share && !(s.human && s.human.status !== "resolved")) {
        s.cases.push({ id: "c-maya-checkin", name: "Maya Lindqvist", age: 34, day: 1, prio: 2, reason: "checkin", reasonText: "Checked in as Low today", waited: -s.clock, status: "waiting",
          why: "Maya answered Low on her first day. She hasn't asked to talk yet, so reach out gently.", shared: ["Today's check-in: Low", s.posted ? "Circle: said hello today" : "Circle: not met yet"], transcript: [],
          next: "Send a short, kind note. If she stays low tomorrow, call her.", actions: [["note", "Send A Kind Note", "primary"], ["resolve", "Look In Tomorrow", "ghost"]] });
        s.selected = "c-maya-checkin"; s.arrive = true;
      }
    },
    breathe: function () { var on = !s.breath.on; s.breath = { on: on, phase: "in", round: 0, done: false }; breathNext(); },
    metoo: function (a) { s.meToo[a] = !s.meToo[a]; },
    post: post,
    "circle-leave": function () { s.leaving = true; },
    "circle-stay": function () { s.leaving = false; go("belong"); toast("Your place is kept. Nobody is told."); },
    rsvp: function (a) { s.rsvp = a; log({ yes: "Maya is coming to tonight's gathering", listen: "Maya is coming tonight, just to listen", no: "Maya is not coming tonight" }[a]); },
    "letter-ready": function () { s.letterReady = true; s.letterOpen = true; log("Maya opened Sara's letter"); },
    hello: function () { s.hello = true; log("Maya said hello to Sara's family"); },
    "pod-play": function () {
      if (s.pod.playing) { s.pod.playing = false; clearTimeout(podTimer); }
      else if (s.pod.step === A.POD.length - 1) podStart(0);
      else { s.pod.playing = true; podSchedule(); }
    },
    "pod-step": function (a) { clearTimeout(podTimer); s.pod.step = +a; s.pod.playing = true; s.pod.restart = true; podTimer = setTimeout(function () { s.pod.playing = false; if (s.screen === "around") render(); }, A.POD[+a].ms); },
    buddy: function () { s.buddy = !s.buddy; },
    book: function () { s.tripBooked = true; clearTimeout(podTimer); s.pod = { step: 0, playing: false }; log("First pod trip planned" + (s.buddy ? " with Tomás" : "")); },
    "health-book": function () { if (!s.slot) { s.slotError = true; return; } s.slotError = false; s.healthBooked = true; log("Health check booked: " + s.slot); },
    skill: function (a) { s.skills[a] = !s.skills[a]; s.skillError = false; },
    "skills-save": function () { if (!Object.keys(s.skills).some(function (k) { return s.skills[k]; })) { s.skillError = true; return; } s.shared = true; log("Maya offered to share something with her circle"); },
    "skills-edit": function () { s.shared = false; },
    reason: function (a) { s.reason = a || null; if (a) log("Maya picked a first step"); },
    say: send,

    "cs-select": function (a) { s.selected = a; },
    "cs-take": function () { take(false); },
    "cs-quick": function (a) { lenaSay(a); },
    "cs-action": function (a, el) {
      if (el.getAttribute("aria-disabled") === "true") { toast("Start the video check first."); return; }
      if (s.selected !== "c-maya") {
        var c = s.cases.filter(function (x) { return x.id === s.selected; })[0];
        c.status = "resolved";
        c.outcome = { callcase: "You called Henrik. He would like company tonight.", counsel: "Counsellor booked for Henrik, tomorrow 10:00.", welcomer: "Aiko and Rosa meet tomorrow morning, with you as back up.", note: "Your note is on Maya's home screen.", reportcall: "You talked with Maya and agreed what happens next.", reportmove: "You offered Maya another circle." }[a] || (c.id === "c-aiko" ? "You'll talk again next week." : "Followed up. Look in again tomorrow.");
        if (a === "note") { s.lenaNote = "First days are hard. I'm here until 20:00 if you'd like to talk. Lena"; s.chat.push({ from: "lena", text: "Hi Maya, I saw today feels hard. I'm here until 20:00 if you'd like to talk." }); }
        log(c.name.split(" ")[0] + ": " + c.outcome);
        return;
      }
      var h = s.human;
      if (a === "video") { h.video = true; s.chat.push({ from: "system", text: "Lena started a video call." }); log("Video check started"); return; }
      if (a === "call") { s.chat.push({ from: "system", text: "Lena is calling you." }); log("You called Maya"); return; }
      if (a === "counsellor") { s.chat.push({ from: "lena", text: "Dr. Haddad, our counsellor, can see you today at 15:00. I'll stay with you until then." }); log("Counsellor booked for 15:00"); return; }
      if (a === "seat") { s.chat.push({ from: "lena", text: "I asked Grace to save you a seat next to her tonight. You can leave whenever you want." }); log("Grace is saving Maya a seat"); return; }
      var outcome = { confirm: "Confirmed by video. Her circle and letter are open.", resolve: "You'll check in with Maya tomorrow at 09:00.", nurse: "Passed to nurse Jonas.", visit: "Time together booked, tomorrow 11:00.", newcircle: "Two other circles offered." }[a];
      if (a === "confirm") { s.id = "done"; s.chat.push({ from: "lena", text: "It's you, Maya. Your circle and your letter are open now." }); }
      if (a === "visit") s.chat.push({ from: "lena", text: "I'll see you tomorrow at 11:00. We can read Sara's letter together." });
      if (a === "nurse") s.chat.push({ from: "lena", text: "Jonas, our nurse, will call you within the hour." });
      if (a === "newcircle") s.chat.push({ from: "lena", text: "There's a smaller circle that walks together, and one that cooks. Try either, and keep your place here until you know." });
      h.status = "resolved"; h.outcome = outcome;
      if (s.id === "human") s.id = "todo"; /* Her case moved on before she was confirmed, so she can try again. */
      log(outcome);
      s.guideMode = "ai";
      s.chat.push({ from: "system", text: "Lena closed the chat. She's one tap away whenever you need her." });
    }
  };

  function onAct(el) { var fn = ACT[el.getAttribute("data-act")]; if (!fn) return; fn(el.getAttribute("data-arg"), el); render(); }

  [phoneEl, consoleEl].forEach(function (root) {
    root.addEventListener("click", function (e) {
      var el = e.target.closest("[data-act]");
      if (!el || el.tagName === "INPUT") return;
      onAct(el);
    });
    root.addEventListener("change", function (e) {
      var el = e.target;
      if (el.name === "ph-size") s.size = el.value;
      else if (el.name === "ph-report") { s.reportWho = el.value; s.reportError = false; }
      else if (el.name === "ph-slot") { s.slot = el.value; s.slotError = false; }
      else return;
      render();
    });
    root.addEventListener("input", function (e) {
      if (e.target.id === "ph-input") s.draft = e.target.value;
      if (e.target.id === "circle-input") s.circleDraft = e.target.value;
      if (e.target.id === "cs-input") s.reply = e.target.value;
    });
    root.addEventListener("submit", function (e) {
      e.preventDefault();
      var f = e.target.getAttribute("data-form"), v = e.target.msg.value;
      if (f === "chat") send(v);
      if (f === "circle") { post(v); render(); scrollWall(); return; }
      if (f === "reply") { lenaSay(v); s.reply = ""; }
      render();
    });
  });

  /* ---------- Controls ---------- */
  var PRESETS = {
    happy: [undefined, "Happy path. Wake up, confirm by face, check in, then meet the circle."],
    "id-fail": ["id-fail", "Error state. Start the camera twice. The match fails on purpose."],
    low: ["low", "Edge state. Tap Low, or I Need Someone Now, and watch Lena's console."]
  };
  document.querySelectorAll("[data-scn]").forEach(function (b) {
    b.addEventListener("click", function () {
      clearTimers();
      var k = b.getAttribute("data-scn");
      s = A.load(PRESETS[k][0]);
      lastScreen = null; lastStep = null;
      document.querySelectorAll("[data-scn]").forEach(function (x) { x.setAttribute("aria-pressed", String(x === b)); });
      render();
      toast(PRESETS[k][1]);
      showTab("phone");
    });
  });

  /* Mobile view switch */
  var tabs = document.querySelectorAll("[data-view]");
  function showTab(v) {
    tabs.forEach(function (t) { t.setAttribute("aria-pressed", String(t.getAttribute("data-view") === v)); });
    document.getElementById("proto").setAttribute("data-show", v);
  }
  tabs.forEach(function (t) { t.addEventListener("click", function () { showTab(t.getAttribute("data-view")); }); });

  /* Clock: only timer text updates, so focus and typing are never disturbed. */
  setInterval(function () {
    s.clock++;
    document.querySelectorAll(".tmr").forEach(function (el) { el.textContent = A.mmss(s.clock - (+el.getAttribute("data-zero"))); });
    document.querySelectorAll("[data-clock]").forEach(function (el) { el.textContent = A.clock(s); });
  }, 1000);

  var q = new URLSearchParams(location.search).get("scenario");
  if (q && PRESETS[q]) { var b0 = document.querySelector('[data-scn="' + q + '"]'); if (b0) b0.click(); else render(); }
  else render();
  window.ARVProto = { get state() { return s; }, render: render, send: send, act: function (a, arg) { ACT[a](arg, document.createElement("i")); render(); } };
})();
