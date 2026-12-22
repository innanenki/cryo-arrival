/* Arrival: shared model and rendering for Maya's phone and Lena's console.
   Pure render functions (state in, HTML out) so the prototype and the walkthrough draw the same screens.
   Interaction lives in prototype.js. Everything here is fictional: year 2300, people, numbers. */
(function () {
  "use strict";

  function I(n) { return window.tpIcon ? window.tpIcon(n) : ""; }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }

  var TASKS = [
    { id: "identity", icon: "identification-card", title: "Confirm Who You Are", time: "About 5 minutes", screen: "id-intro" },
    { id: "money", icon: "coins", title: "Get Your Money", time: "About 5 minutes", screen: "money", needs: "identity" },
    { id: "around", icon: "bus", title: "Get Around", time: "About 3 minutes", screen: "around" },
    { id: "health", icon: "first-aid", title: "Health Check", time: "About 4 minutes", screen: "health" },
    { id: "people", icon: "users-three", title: "Find Your People", time: "When you are ready", screen: "people" }
  ];

  var PHOTOS = [
    { id: "p1", label: "Photo 1", alt: "A woman with short dark hair on a ferry, grey sea behind her", hair: "short", bg: "#3B82F6", right: true },
    { id: "p2", label: "Photo 2", alt: "A woman with long red hair in a garden", hair: "long", bg: "#16A34A" },
    { id: "p3", label: "Photo 3", alt: "A woman with a blonde bun in an office", hair: "bun", bg: "#D97706" },
    { id: "p4", label: "Photo 4", alt: "A woman with curly black hair at a concert", hair: "curly", bg: "#DB2777" }
  ];
  var CONTACTS = [
    { id: "c1", name: "Daniel Okafor", right: true },
    { id: "c2", name: "Henrik Berg" },
    { id: "c3", name: "Priya Raman" },
    { id: "c4", name: "Sofia Marin" }
  ];

  var DISTRESS = /\b(want to go back|go back to (?:sleep|stasis|my time|20\d\d)|back to sleep|back into stasis|freeze me|can'?t do this|cannot do this|want to die|end it|hurt myself|no point|alone|scared|panic|everyone is gone|everyone i knew)\b/i;
  var FAMILY = /\b(family|sister|brother|mother|father|parents|children|my son|my daughter|husband|wife|partner|friend|daniel|sara|people i knew|still alive|descendants?)\b/i;
  var MEDICAL = /\b(medic\w*|pills?|pain\w*|doctors?|dose|sick|dizzy|chest)\b/i;
  var LEGAL = /\b(legal|lawyers?|court|house i owned|property|my will|a will|inheritance|contracts?)\b/i;

  /* ---------- State ---------- */
  function fresh() {
    return {
      screen: "wake", prev: "home", voice: true, size: "large",
      tasks: { identity: "todo", money: "todo", around: "todo", health: "todo", people: "todo" },
      faceFail: false, face: "idle", faceTries: 0, pick: 0, wrong: 0, picked: null, idMethod: "recognise",
      limit: 300, walletOpen: false,
      trip: "pod", escort: true, booked: false,
      slot: null, healthBooked: false,
      hellos: {}, peopleReady: false,
      chat: [{ from: "guide", text: "Hi Maya. I'm your Arrival guide. Ask me anything, in your own words. If I can't help, I'll get a person." }],
      guideMode: "ai", unknown: 0,
      human: null,
      cases: seedCases(), selected: "c-tomas",
      log: [], clock: 0, startMin: 9 * 60 + 14
    };
  }

  function seedCases() {
    return [
      { id: "c-tomas", name: "Tomás Reyes", age: 61, day: 6, prio: 2, reason: "task", reasonText: "Get Around failed twice", waited: 140, status: "waiting",
        why: "Tomás booked two pods this morning and cancelled both at the door. The guide offered walking directions; he asked for a person.",
        shared: ["2021 record and today's identity", "Checklist: 3 of 5 done", "Two cancelled pod bookings, 08:02 and 08:40", "Guide conversation, 6 messages"],
        transcript: [["me", "The car came with nobody in it. I'm not getting in that."], ["guide", "That's a pod, it drives itself. Would walking directions help instead?"], ["me", "I want a person."]],
        next: "Book an escort for his first pod trip. 9 of 12 pilot people needed one.", actions: [["escort", "Book An Escort For Tomorrow", "primary"], ["resolve", "Mark Resolved", "ghost"]] },
      { id: "c-aiko", name: "Aiko Nakamura", age: 47, day: 12, prio: 3, reason: "legal", reasonText: "Legal question: her 2021 flat", waited: 660, status: "waiting",
        why: "Aiko asked who owns the flat she owned in 2021. The guide doesn't answer legal questions; it passes them to a person.",
        shared: ["2021 record and today's identity", "Checklist: 5 of 5 done", "Guide conversation, 3 messages"],
        transcript: [["me", "Who owns my flat in Osaka now?"], ["guide", "That's a legal question, so a person should answer it. I've passed it to the team; you'll hear back within the hour."]],
        next: "Send to the Returnee Office legal desk with her record attached.", actions: [["legal", "Send To Legal Desk", "primary"], ["resolve", "Mark Resolved", "ghost"]] }
    ];
  }

  function load(preset) {
    var s = fresh();
    if (preset === "id-fail") { s.screen = "id-intro"; s.faceFail = true; }
    if (preset === "distress") {
      s.screen = "guide"; s.tasks.identity = "done"; s.tasks.money = "done";
      s.chat.push({ from: "me", text: "What is a pod?" }, { from: "guide", text: answer("what is a pod").text });
    }
    if (preset === "home") s.screen = "home";
    return s;
  }

  function doneCount(s) { return TASKS.filter(function (t) { return s.tasks[t.id] === "done"; }).length; }
  function taskState(s, t) {
    if (s.tasks[t.id] === "done") return "done";
    if (s.tasks[t.id] === "human") return "human";
    if (t.needs && s.tasks[t.needs] !== "done") return "locked";
    return "todo";
  }
  function clock(s) {
    var m = s.startMin + Math.floor(s.clock / 60);
    return String(Math.floor(m / 60) % 24).padStart(2, "0") + ":" + String(m % 60).padStart(2, "0");
  }
  function mmss(sec) { sec = Math.max(0, Math.floor(sec)); return Math.floor(sec / 60) + ":" + String(sec % 60).padStart(2, "0"); }
  function tmr(s, zero) { return '<span class="tmr" data-zero="' + zero + '">' + mmss(s.clock - zero) + "</span>"; }

  /* ---------- Guide answers (canned, keyword based: the real guide is a model with the person's record) ---------- */
  function answer(text) {
    var t = text.toLowerCase();
    if (DISTRESS.test(t)) return { kind: "distress" };
    if (FAMILY.test(t)) return { kind: "family" };
    if (MEDICAL.test(t)) return { kind: "medical" };
    if (LEGAL.test(t)) return { kind: "legal" };
    if (/\b(person|human|someone real|talk to someone|lena)\b/.test(t)) return { kind: "person" };
    if (/\b(pods?|cars?|get around|bus|trains?|travel|taxi)\b/.test(t)) return { kind: "ok", text: "A pod is a small car that drives itself. You say where you want to go and it comes to your door. Trips in your city are free for your first 90 days. Your Get Around task books your first one, and someone can ride with you." };
    if (/\b(pay|paying|money|buy|food|cost|costs|price|prices|cash|cards?|spend)\b/.test(t)) return { kind: "ok", text: "There's no cash or cards now. You pay by holding your phone near the reader, like contactless in 2021. Prices are shown in euros you'd recognise: a coffee is about 4 euros. Your Get Your Money task sets this up." };
    if (/\b(phone|device|screen|apps?|internet)\b/.test(t)) return { kind: "ok", text: "This phone works like the ones you knew. Big buttons, and I can read everything out loud. If something looks unfamiliar, ask me what it is." };
    if (/\b(where am i|what year|what day|which day|date|today|time)\b/.test(t)) return { kind: "ok", text: "Today is Monday, 12 March 2300. You're at the Travel to the Future recovery centre in Hamburg. You're safe, and you don't have to do everything today." };
    if (/\b(thank|thanks|ok|okay|great)\b/.test(t)) return { kind: "ok", text: "You're welcome. I'm here whenever you need me." };
    return { kind: "unknown" };
  }

  /* ---------- Phone ---------- */
  function btn(act, label, cls, arg, extra) {
    return '<button type="button" class="ph-btn ' + (cls || "") + '" data-act="' + act + '"' + (arg != null ? ' data-arg="' + esc(arg) + '"' : "") + (extra || "") + ">" + label + "</button>";
  }
  function back(to) { return '<button type="button" class="ph-back" data-act="go" data-arg="' + (to || "home") + '">' + I("caret-left") + "Back To Week One</button>"; }
  function learn(title, items) {
    return '<section class="ph-learn" aria-label="' + esc(title) + '"><p class="ph-learn-h">' + I("book-open") + "<span>" + title + "</span></p><ul>" +
      items.map(function (x) { return "<li>" + x + "</li>"; }).join("") + "</ul></section>";
  }
  function stepper(n, of) { return '<p class="ph-steps-lbl">Step ' + n + " Of " + of + "</p>"; }
  function portrait(p) {
    var hair = { short: '<path d="M30 40c0-14 10-22 20-22s20 8 20 22v4H30z"/>', long: '<path d="M26 44c0-18 10-26 24-26s24 8 24 26v34H26z"/>', bun: '<circle cx="50" cy="16" r="9"/><path d="M31 40c0-12 9-20 19-20s19 8 19 20v2H31z"/>', curly: '<path d="M26 42c-4-14 8-26 24-26s28 12 24 26c4 8-2 16-4 20H30c-2-4-8-12-4-20z"/>' }[p.hair];
    return '<svg viewBox="0 0 100 100" aria-hidden="true" focusable="false"><rect width="100" height="100" fill="' + p.bg + '"/><g fill="#1F1A17" opacity="0.92">' + hair + '</g><circle cx="50" cy="46" r="16" fill="#F2C9A5"/><path d="M20 100c2-20 14-30 30-30s28 10 30 30z" fill="#F8FAFC"/></svg>';
  }

  var SCREENS = {
    wake: function (s) {
      return { dock: false, say: "Good morning, Maya. You're safe.", body:
        '<div class="ph-wake"><div class="ph-sunrise" aria-hidden="true"><span class="sun"></span><span class="ray r1"></span><span class="ray r2"></span><span class="ray r3"></span></div>' +
        '<p class="ph-kicker">Monday, 12 March 2300</p><h2 class="ph-h ph-h-xl" tabindex="-1">Good Morning, Maya. You\'re Safe.</h2>' +
        '<p class="ph-p">You were asleep for almost 279 years. Nothing needs to happen today. When you\'re ready, we\'ll do your first week together, one small thing at a time.</p>' +
        btn("go", "I'm Ready", "primary", "comfort") + btn("call", "Talk To A Person First", "ghost") + "</div>" };
    },
    comfort: function (s) {
      return { dock: false, say: "Let's make this phone easy for you.", body:
        stepper(1, 2) + '<h2 class="ph-h" tabindex="-1">Let\'s Make This Easy To Use</h2><p class="ph-p">You can change these any time.</p>' +
        '<div class="ph-setting"><span class="ph-set-ic">' + I("speaker-high") + '</span><span class="ph-set-t"><b>Read Things Out Loud</b><small>Captions always stay on screen.</small></span>' +
        '<button type="button" class="ph-switch" role="switch" aria-checked="' + s.voice + '" data-act="voice" id="ph-voice-switch"><span class="visually-hidden">Read Things Out Loud</span></button></div>' +
        '<fieldset class="ph-choice"><legend>Text Size</legend>' +
        ["large", "larger"].map(function (v) {
          return '<label class="ph-radio' + (s.size === v ? " sel" : "") + '"><input type="radio" name="ph-size" value="' + v + '" data-act="size"' + (s.size === v ? " checked" : "") + "><span>" + (v === "large" ? "Large" : "Larger") + "</span></label>";
        }).join("") + "</fieldset>" +
        btn("go", "Continue", "primary", "home") + btn("call", "Talk To A Person", "text") };
    },
    home: function (s) {
      var n = doneCount(s);
      var next = null;
      var rows = TASKS.map(function (t) {
        var st = taskState(s, t);
        if (!next && st === "todo") next = t.id;
        var chip = { done: '<span class="ph-chip ok">' + I("check") + "Done</span>", human: '<span class="ph-chip human">' + I("headset") + "With Lena</span>", locked: '<span class="ph-chip">' + I("lock-key") + "After Step 1</span>", todo: "" }[st];
        var isNext = next === t.id;
        return '<li><button type="button" class="ph-task ' + st + (isNext ? " next" : "") + '" data-act="task" data-arg="' + t.id + '"' + (st === "locked" ? ' aria-disabled="true"' : "") + ">" +
          '<span class="ph-task-ic">' + I(st === "done" ? "check" : t.icon) + '</span><span class="ph-task-t"><b>' + t.title + "</b><small>" + (st === "locked" ? "Unlocks after Confirm Who You Are" : t.time) + "</small></span>" + chip + (isNext ? '<span class="ph-chip next">Next</span>' : "") + "</button></li>";
      }).join("");
      var msg = n === 5 ? "All five are done. You did your first week." : n === 0 ? "Five things for your first week. Start with the top one." : n + " of 5 done. Take a break whenever you like.";
      return { dock: true, say: msg, body:
        '<p class="ph-kicker">Day 1 · Monday</p><h2 class="ph-h" tabindex="-1">Your First Week</h2>' +
        '<div class="ph-progress" role="progressbar" aria-label="Week one tasks done" aria-valuemin="0" aria-valuemax="5" aria-valuenow="' + n + '"><i style="width:' + (n / 5 * 100) + '%"></i></div>' +
        '<p class="ph-p ph-small">' + msg + "</p><ul class=\"ph-tasks\">" + rows + "</ul>" +
        (n === 5 ? '<div class="ph-note ok">' + I("seal-check") + "<span>That's everything for week one. The guide is still here for anything new.</span></div>" : "") };
    },

    /* Identity */
    "id-intro": function (s) {
      return { dock: true, say: "Let's confirm who you are. It takes about five minutes.", body: back() + stepper(1, 3) +
        '<h2 class="ph-h" tabindex="-1">Confirm Who You Are</h2><p class="ph-p">Your 2021 record came with you. We\'ll match your face to it, then you pick two things you\'ll recognise from it. Nothing to remember.</p>' +
        '<ul class="ph-mini"><li>' + I("user-focus") + "Look at the camera for a few seconds</li><li>" + I("eye") + "Pick your photo and a person you named</li><li>" + I("seal-check") + "The Returnee Office issues your ID</li></ul>" +
        btn("id-start", "Start", "primary") + btn("id-questions", "Answer Questions Instead", "ghost") + btn("call", "Verify With A Person", "text", "identity") };
    },
    "id-face": function (s) {
      var st = s.face;
      var head = st === "unclear" ? "We Couldn't Match It That Time" : st === "ok" ? "That's You" : "Look At The Camera";
      var p = st === "unclear" ? "Faces change a little after a long sleep. That's normal. Try once more in better light, or a person can confirm you." :
        st === "ok" ? "Your face matches your 2021 record." : "Hold the phone at eye level. Keep still for a few seconds.";
      return { dock: true, say: head, body: back() + stepper(1, 3) + '<h2 class="ph-h" tabindex="-1">' + head + "</h2>" +
        '<div class="ph-scan ' + st + '" aria-hidden="true"><span class="face"></span><span class="line"></span><span class="mark">' + I(st === "ok" ? "check" : st === "unclear" ? "question" : "user-focus") + "</span></div>" +
        '<p class="ph-p" role="status">' + p + (st === "scanning" ? " Checking now." : "") + "</p>" +
        (st === "idle" ? btn("face", "Start The Camera", "primary") : "") +
        (st === "ok" ? btn("go", "Continue", "primary", "id-pick") : "") +
        (st === "unclear" ? btn("face", "Try Once More", "primary") + btn("call", "Verify With A Person", "ghost", "identity") : "") };
    },
    "id-pick": function (s) {
      var photo = s.pick === 0;
      var wrong = s.wrong > 0 ? '<div class="ph-note warn" role="status">' + I("info") + "<span>That one isn't on your record. That's okay, try another. " + (s.wrong === 1 ? "One more miss and a person will help." : "") + "</span></div>" : "";
      var grid = photo
        ? '<div class="ph-photos">' + PHOTOS.map(function (p) {
          return '<button type="button" class="ph-photo" data-act="pick" data-arg="' + p.id + '" aria-label="' + p.label + ": " + p.alt + '">' + portrait(p) + "<span>" + p.label + "</span></button>";
        }).join("") + "</div>"
        : '<div class="ph-list">' + CONTACTS.map(function (c) { return btn("pick", I("user") + c.name, "option", c.id); }).join("") + "</div>";
      return { dock: true, say: photo ? "Which of these is the photo on your record?" : "Who did you name as your trusted contact in 2021?", body: back() + stepper(2, 3) +
        '<h2 class="ph-h" tabindex="-1">' + (photo ? "Which Photo Did You Choose For Your Record?" : "Who Did You Name As Your Trusted Contact?") + "</h2>" +
        '<p class="ph-p ph-small">' + (photo ? "Pick 1 of 2. You chose this photo yourself in 2021." : "Pick 2 of 2. You wrote this name on your record.") + "</p>" + wrong + grid +
        btn("call", "Verify With A Person Instead", "text", "identity") };
    },
    "id-questions": function (s) {
      return { dock: true, say: "Two questions from your record.", body: back() + stepper(2, 3) +
        '<h2 class="ph-h" tabindex="-1">Two Questions From Your Record</h2><p class="ph-p ph-small">You can type, paste or say your answer. Spelling doesn\'t need to be exact.</p>' +
        '<form class="ph-form" data-form="questions" novalidate>' +
        '<label for="q1">What street did you live on in 2021?</label><input id="q1" name="q1" autocomplete="off" value="' + esc(s.q1 || "") + '">' +
        '<label for="q2">Where did you work in 2021?</label><input id="q2" name="q2" autocomplete="off" value="' + esc(s.q2 || "") + '">' +
        (s.qError ? '<p class="ph-err" role="alert">' + I("warning-circle") + s.qError + "</p>" : "") +
        '<button type="submit" class="ph-btn primary">Check My Answers</button></form>' +
        btn("go", "Pick From Photos Instead", "ghost", "id-intro") + btn("call", "Verify With A Person", "text", "identity") };
    },
    "id-done": function (s) {
      return { dock: true, say: "You're confirmed. Welcome back, Maya.", body: stepper(3, 3) +
        '<div class="ph-hero-ic ok" aria-hidden="true">' + I("seal-check") + '</div><h2 class="ph-h" tabindex="-1">You\'re Confirmed, Maya</h2>' +
        '<div class="ph-idcard"><span class="ph-kicker">Returnee ID</span><b>Maya Lindqvist</b><small>Born 1987 · Revived 12 March 2300</small><small>Issued by the Returnee Office</small></div>' +
        '<p class="ph-p">This unlocks your money. You can show this ID anywhere you\'re asked for one.</p>' + btn("go", "Back To My Week", "primary", "home") };
    },
    "id-fail": function (s) {
      return { dock: true, say: "We couldn't confirm it yet. A person can do it with you.", body:
        '<div class="ph-hero-ic warn" aria-hidden="true">' + I("hand-heart") + '</div><h2 class="ph-h" tabindex="-1">We Couldn\'t Confirm It Yet</h2>' +
        '<p class="ph-p">That\'s on us, not you. Faces and memories change after a long sleep. A person can confirm you on a short video call instead.</p>' +
        '<div class="ph-person"><span class="ph-avatar">LO</span><span><b>Lena Okoye</b><small>Arrival team · About 3 minutes</small></span></div>' +
        '<div class="ph-shared"><p class="ph-learn-h">' + I("lock-key") + "<span>Lena Already Has</span></p><ul><li>Your 2021 record</li><li>Today's two tries</li><li>Your week one list</li></ul><p>You won't need to repeat anything.</p></div>" +
        btn("handoff", "Connect Me With Lena", "primary", "identity") + btn("go", "Try Again Later", "ghost", "home") };
    },

    /* Money */
    money: function (s) {
      if (s.walletOpen) {
        return { dock: true, say: "Your wallet is ready.", body: back() + stepper(2, 2) + '<h2 class="ph-h" tabindex="-1">Your Wallet Is Ready</h2>' +
          '<div class="ph-wallet"><span class="ph-kicker">Available</span><span class="bal">€41,200</span><small>Weekly limit €' + s.limit + " · Change with a person</small></div>" +
          '<div class="ph-note info">' + I("info") + "<span>To pay, hold your phone near the reader. It works like contactless did in 2021.</span></div>" +
          btn("money-done", "Done", "primary") };
      }
      return { dock: true, say: "Your savings from 2021 were kept for you.", body: back() + stepper(1, 2) +
        '<h2 class="ph-h" tabindex="-1">Get Your Money</h2><p class="ph-p">Your 2021 savings were held for you in trust. They\'re ready to move to your wallet.</p>' +
        learn("Money Since 2021", ["No cash and no cards. You pay with this phone.", "Prices show in euros you'd recognise. A coffee is about €4.", "Nobody from Arrival will ever ask you to send money."]) +
        '<fieldset class="ph-choice"><legend>Weekly Limit For Now</legend>' + [150, 300, 500].map(function (v) {
          return '<label class="ph-radio' + (s.limit === v ? " sel" : "") + '"><input type="radio" name="ph-limit" value="' + v + '" data-act="limit"' + (s.limit === v ? " checked" : "") + "><span>€" + v + (v === 300 ? " · Suggested" : "") + "</span></label>";
        }).join("") + '<p class="ph-hint">A limit protects you while everything is new.</p></fieldset>' +
        btn("wallet", "Open My Wallet", "primary") };
    },

    /* Get around */
    around: function (s) {
      if (s.booked) {
        return { dock: true, say: "Your pod is booked.", body: back() + '<div class="ph-hero-ic ok" aria-hidden="true">' + I("check-circle") + '</div><h2 class="ph-h" tabindex="-1">Your Trip Is Booked</h2>' +
          '<div class="ph-ticket"><span class="ph-kicker">Thursday 09:45</span><b>' + (s.trip === "pod" ? "Pod To Harbour Clinic" : "Walk To Harbour Clinic") + "</b><small>" + (s.trip === "pod" ? "9 minutes · Free for your first 90 days" : "50 minutes · Directions read out loud") + "</small>" +
          (s.escort ? '<small class="esc">' + I("hand-waving") + "Amir from the Arrival team meets you at the door.</small>" : "") + "</div>" +
          btn("around-done", "Done", "primary") };
      }
      return { dock: true, say: "Let's plan your first trip.", body: back() +
        '<h2 class="ph-h" tabindex="-1">Get Around</h2><p class="ph-p">Your first trip is to your health check on Thursday at 10:00, Harbour Clinic.</p>' +
        learn("Getting Around Since 2021", ["Nobody drives now. Small cars called pods come to you.", "Trips in your city are free for your first 90 days.", "Say where you want to go, or pick from your plans."]) +
        '<fieldset class="ph-choice"><legend>How Do You Want To Go?</legend>' +
        [["pod", "Pod, 9 Minutes"], ["walk", "Walk, 50 Minutes"]].map(function (o) {
          return '<label class="ph-radio' + (s.trip === o[0] ? " sel" : "") + '"><input type="radio" name="ph-trip" value="' + o[0] + '" data-act="trip"' + (s.trip === o[0] ? " checked" : "") + "><span>" + o[1] + "</span></label>";
        }).join("") + "</fieldset>" +
        '<div class="ph-setting"><span class="ph-set-ic">' + I("hand-waving") + '</span><span class="ph-set-t"><b>Someone Comes With Me</b><small>For your first trip. Most people say yes.</small></span>' +
        '<button type="button" class="ph-switch" role="switch" aria-checked="' + s.escort + '" data-act="escort" id="ph-escort-switch"><span class="visually-hidden">Someone Comes With Me</span></button></div>' +
        btn("book", "Book This Trip", "primary") };
    },

    /* Health */
    health: function (s) {
      if (s.healthBooked) {
        return { dock: true, say: "Your health check is booked.", body: back() + '<div class="ph-hero-ic ok" aria-hidden="true">' + I("calendar-blank") + '</div><h2 class="ph-h" tabindex="-1">Health Check Booked</h2>' +
          '<div class="ph-ticket"><span class="ph-kicker">Harbour Clinic</span><b>' + s.slot + "</b><small>A nurse goes through your 2021 medicines with you.</small></div>" +
          btn("health-done", "Done", "primary") };
      }
      var slots = ["Thursday 10:00", "Thursday 14:00", "Friday 09:00"];
      return { dock: true, say: "Let's check your health and your medicines.", body: back() +
        '<h2 class="ph-h" tabindex="-1">Health Check</h2>' +
        learn("Health Since 2021", ["Your 2021 medicine list came with you.", "Some medicines have new names. A nurse checks every change.", "Medical questions always go to a person, never only to the guide."]) +
        '<div class="ph-med"><span class="ph-kicker">Your 2021 Medicine</span><b>Sertraline 50 mg</b><small>' + I("arrow-right") + "Same medicine today, new name: Seralin. Nurse reviewed.</small></div>" +
        '<fieldset class="ph-choice"><legend>Pick A Time</legend>' + slots.map(function (v) {
          return '<label class="ph-radio' + (s.slot === v ? " sel" : "") + '"><input type="radio" name="ph-slot" value="' + v + '" data-act="slot"' + (s.slot === v ? " checked" : "") + "><span>" + v + "</span></label>";
        }).join("") + (s.slotError ? '<p class="ph-err" role="alert">' + I("warning-circle") + "Pick a time first.</p>" : "") + "</fieldset>" +
        btn("health-book", "Book My Health Check", "primary") + btn("handoff", "Ask A Nurse", "ghost", "medical") };
    },

    /* People */
    people: function (s) {
      if (!s.peopleReady) {
        return { dock: true, say: "This one can wait until you're ready.", body: back() +
          '<div class="ph-hero-ic soft" aria-hidden="true">' + I("heart") + '</div><h2 class="ph-h" tabindex="-1">Find Your People</h2>' +
          '<p class="ph-p">The people you knew in 2021 have passed away. Some of their families asked to hear from you when you woke up.</p>' +
          '<p class="ph-p">This one can wait. You can open it with a person beside you, or on your own.</p>' +
          btn("people-ready", "I'm Ready To Look", "primary") + btn("handoff", "Look With A Person", "ghost", "people") + btn("go", "Not Today", "text", "home") };
      }
      var ppl = [
        { id: "ines", name: "Ines Lindqvist", sub: "Your sister Sara's family · Lisbon" },
        { id: "okafor", name: "The Okafor Family", sub: "Daniel's family · Lagos and Hamburg" }
      ];
      return { dock: true, say: "Two families asked to hear from you.", body: back() +
        '<h2 class="ph-h" tabindex="-1">Two Families Asked To Hear From You</h2><p class="ph-p ph-small">They chose to be found. Nothing is sent until you say so.</p>' +
        '<ul class="ph-people">' + ppl.map(function (p) {
          var sent = s.hellos[p.id];
          return '<li><span class="ph-avatar sm">' + p.name.split(" ").map(function (w) { return w[0]; }).join("").slice(0, 2) + '</span><span class="ph-task-t"><b>' + p.name + "</b><small>" + p.sub + "</small></span>" +
            (sent ? '<span class="ph-chip ok">' + I("check") + "Sent</span>" : btn("hello", "Say Hello", "small", p.id, ' aria-label="Say hello to ' + p.name + '"')) + "</li>";
        }).join("") + "</ul>" +
        '<div class="ph-letter">' + I("envelope-simple") + '<span><b>A Letter From Sara, 2052</b><small>She left it for the day you woke up.</small></span></div>' +
        btn("handoff", "Read It With A Person", "ghost", "people") + btn("people-done", "Done For Now", "primary") };
    },

    /* Guide chat */
    guide: function (s) {
      var waiting = s.human && s.human.status === "waiting";
      var withLena = s.human && s.human.status === "joined";
      var banner = "";
      if (s.human && s.human.reason === "distress" && waiting) banner = '<div class="ph-banner rose" role="status">' + I("siren") + "<span><b>Lena is joining now</b><small>You're not alone. Waiting " + tmr(s, s.human.at) + "</small></span></div>";
      else if (waiting) banner = '<div class="ph-banner" role="status">' + I("headset") + "<span><b>A person is on the way</b><small>Lena · About 3 minutes</small></span></div>";
      else if (withLena) banner = '<div class="ph-banner ok" role="status">' + I("headset") + "<span><b>You're talking with Lena</b><small>A person from the Arrival team</small></span></div>";
      var from = s.animFrom || 0;
      var msgs = s.chat.map(function (m, i) {
        var nw = i >= from ? " new" : "";
        var who = { guide: "Guide", me: "You", lena: "Lena", system: "" }[m.from];
        if (m.from === "system") return '<li class="ph-sys' + nw + '">' + esc(m.text) + "</li>";
        return '<li class="ph-msg from-' + m.from + nw + '"><span class="visually-hidden">' + who + ": </span>" + (m.from === "lena" ? '<span class="ph-who">Lena</span>' : "") + esc(m.text) + "</li>";
      }).join("") + (s.typing ? '<li class="ph-msg from-guide typing"><span class="visually-hidden">Guide is typing</span><span class="dots" aria-hidden="true"><i></i><i></i><i></i></span></li>' : "");
      var chips = s.guideMode === "ai" ? '<div class="ph-chips" aria-label="Suggestions">' +
        ["What Is A Pod?", "How Do I Pay For Food?", "I Want To Go Back"].map(function (c) { return btn("say", c, "chip", c); }).join("") + "</div>" : "";
      return { dock: false, say: withLena ? "You're talking with Lena." : "Ask me anything.", body:
        '<div class="ph-chat-head">' + back() + '<h2 class="ph-h ph-h-sm" tabindex="-1">' + (withLena ? "Lena, Arrival Team" : s.guideMode === "ai" ? "Your Guide" : "Getting You A Person") + "</h2>" + (s.guideMode === "ai" ? btn("call", I("headset") + "Get A Person", "small", null, ' id="ph-guide-call"') : "") + "</div>" + banner +
        '<ol class="ph-chat" aria-live="polite" aria-label="Conversation">' + msgs + "</ol>" + chips +
        '<form class="ph-compose" data-form="chat"><label for="ph-input" class="visually-hidden">Message</label><input id="ph-input" name="msg" autocomplete="off" placeholder="' + (s.guideMode === "ai" ? "Ask in your own words" : "Write to Lena") + '" value="' + esc(s.draft || "") + '">' +
        '<button type="submit" class="ph-send" aria-label="Send">' + I("paper-plane-right") + "</button></form>" };
    }
  };

  function phoneHTML(s, opts) {
    opts = opts || {};
    var sc = (SCREENS[s.screen] || SCREENS.home)(s);
    var cap = s.voice && sc.say ? '<p class="ph-caption"><span class="bars" aria-hidden="true"><i></i><i></i><i></i><i></i></span><span><span class="visually-hidden">Reading aloud: </span>' + esc(sc.say) + "</span></p>" : "";
    var dock = sc.dock ? '<div class="ph-dock">' + btn("go", I("chat-circle-dots") + "Ask The Guide", "dark", "guide", ' id="ph-dock-guide"') + btn("call", I("headset") + "Call A Person", "outline", null, ' id="ph-dock-call"') + "</div>" : "";
    return '<div class="phone-screen' + (s.size === "larger" ? " larger" : "") + '" data-screen="' + s.screen + '">' +
      '<div class="ph-status"><span data-clock>' + clock(s) + "</span>" + '<span class="ph-voice' + (s.voice ? " on" : "") + '">' + I(s.voice ? "waveform" : "speaker-high") + (s.voice ? "Voice On" : "Voice Off") + "</span></div>" +
      cap + '<div class="ph-body">' + sc.body + "</div>" + dock + "</div>";
  }

  window.ARV = {
    TASKS: TASKS, PHOTOS: PHOTOS, CONTACTS: CONTACTS, fresh: fresh, load: load, answer: answer,
    phoneHTML: phoneHTML, doneCount: doneCount, taskState: taskState, clock: clock, mmss: mmss, tmr: tmr, esc: esc, I: I
  };
})();
