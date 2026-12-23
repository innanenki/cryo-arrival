/* Arrival v2: shared model and rendering for Maya's phone and Lena's console.
   Pure render functions (state in, HTML out). Interaction lives in prototype.js.
   The home screen follows Maslow's pyramid. Everything here is fictional: year 2300, people, messages. */
(function () {
  "use strict";

  function I(n) { return window.tpIcon ? window.tpIcon(n) : ""; }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }

  /* Top of the pyramid first, the way it is drawn. */
  var LEVELS = [
    { id: "purpose", icon: "compass", title: "Purpose", need: "Self Actualisation" },
    { id: "value", icon: "hand-heart", title: "Feel Valued", need: "Esteem" },
    { id: "belong", icon: "users-three", title: "Belong", need: "Love And Belonging" },
    { id: "safe", icon: "shield-check", title: "Feel Safe", need: "Safety" },
    { id: "well", icon: "heartbeat", title: "Feel Well", need: "Body" }
  ];

  var MOODS = [
    { id: "good", icon: "smiley", label: "Good" },
    { id: "okay", icon: "sun", label: "Okay" },
    { id: "unsettled", icon: "question", label: "Unsettled" },
    { id: "low", icon: "heart", label: "Low" }
  ];

  var CIRCLE = [
    { id: "grace", name: "Grace", host: true, sub: "Host · Woke 4 months ago" },
    { id: "tomas", name: "Tomás", sub: "Woke 6 days ago" },
    { id: "aiko", name: "Aiko", sub: "Woke 12 days ago" },
    { id: "henrik", name: "Henrik", sub: "Woke 9 days ago" },
    { id: "priya", name: "Priya", sub: "Woke 3 days ago" },
    { id: "samuel", name: "Samuel", sub: "Woke 8 days ago" },
    { id: "rosa", name: "Rosa", sub: "Woke today" }
  ];

  var SKILLS = ["Cooking", "Music", "Gardening", "Fixing Things", "Languages", "Listening"];
  var REASONS_TO_WAKE = [
    { id: "space", icon: "sparkle", label: "See The New Worlds", step: "Watch Friday's launch from the harbour with Samuel and Priya. 20:00." },
    { id: "learn", icon: "book-open", label: "Learn Something New", step: "Join Aiko at the open library on Wednesday. 11:00." },
    { id: "make", icon: "note", label: "Make Something", step: "Tomás is starting a small garden behind the centre. Tuesday, 15:00." },
    { id: "unsure", icon: "question", label: "I'm Not Sure Yet", step: "That's fine. Grace asks this question again in a few weeks, over tea." }
  ];

  var POD = [
    { ms: 3000, cap: "Your pod comes to you.", alt: "A small rounded pod rolls up and stops in front of the recovery centre." },
    { ms: 3600, cap: "The door slides open. Step in when you're ready.", alt: "The pod door slides open and the people waiting step inside." },
    { ms: 5200, cap: "It drives itself. Say stop at any time.", alt: "The pod glides past houses, trees and the city skyline." },
    { ms: 3400, cap: "You're there. The door opens for you.", alt: "The pod stops outside Harbour Clinic and the door opens." }
  ];

  /* Three levels, checked in this order. Distress always goes to a person. Heavy feelings offer one. Grief and loneliness belong in the circle. */
  var DISTRESS = new RegExp("\\b(?:" + [
    "want to go back(?! to (?:the|that|our|my room)\\b)", "go back to (?:stasis|my time|20\\d\\d)", "(?:put|send|freeze) me back", "back (?:in|into|to) stasis", "freeze me",
    "(?:want|wanna|going|ready) (?:to )?(?:die|be dead|disappear|end (?:it|my life|everything))", "feel(?:ing)? like dying", "better off (?:dead|without me)",
    "(?:don'?t|do not|didn'?t|never) want(?:ed)? to (?:live|exist|be (?:here|alive|awake)|wake up(?! early)|go on|do this)",
    "wish i (?:was|were|wasn'?t|weren'?t|had not|hadn'?t|had never|never) (?:ever )?(?:dead|gone|alive|here|frozen|asleep|still (?:frozen|asleep)|born|been born|wok(?:en|e))", "wish (?:you|they) (?:had |'?d )?(?:never|left me|let me)",
    "(?:should not|shouldn'?t|should never) have (?:been )?wok(?:en|e)", "(?:not|isn'?t|is not|no longer) worth (?:living|it any ?more)", "no reason to (?:live|go on|stay|be here)",
    "(?:can'?t|cannot|can not) (?:cope|live|go on|do this|carry on|keep going|take (?:it|this|any ?more))", "nothing matters", "end it all", "end my life", "give up on life",
    "(?:kill|hurt|harm|cut)(?:ing)? myself", "suicid\\w*", "overdose",
    "no point (?:in )?(?:living|going on|being here|to any|any ?more)", "(?:no|see the|what'?s the|what is the) point(?= of (?:living|being here|going on|any)|[.!?\\s]*$)"
  ].join("|") + ")(?!\\w)", "i");
  var HEAVY = /\b(?:depress\w*|hopeless|can'?t stop crying|cry(?:ing)? all|panic\w*|feel(?:ing)? (?:so |really |just |completely )?(?:empty|numb|worthless|useless)|falling apart|can'?t sleep)\b/i;
  var LONELY = /\b(?:alone|lonely|loneliness|nobody|no one|no friends|homesick|(?:want to )?go home|scared|afraid|frightened|overwhelmed|griev\w*|grief|everyone (?:i knew|is gone)|miss (?:them|her|him|my|everyone|people))\b/i;
  var FAMILY = /\b(family|sister|brother|mother|father|parents|children|my son|my daughter|husband|wife|partner|sara|still alive|descendants?)\b/i;
  var MEDICAL = /\b(medic\w*|pills?|pain\w*|doctors?|nurse|sick|dizzy|chest)\b/i;

  /* ---------- State ---------- */
  function fresh() {
    return {
      screen: "wake", voice: true, size: "large",
      id: "todo", faceFail: false, face: "idle", faceTries: 0,
      mood: null, lenaNote: null,
      breath: { on: false, phase: "in", round: 0, done: false },
      wall: [
        { from: "tomas", text: "I still reach for my keys every time I leave the room.", me: 4 },
        { from: "aiko", text: "Day 12. The mornings got easier when I stopped trying to catch up on everything.", me: 5 },
        { from: "rosa", text: "Woke up today. Is it normal to miss traffic noise?", me: 3 }
      ],
      meToo: {}, posted: false, circleTyping: null, rsvp: null, leaving: false,
      share: null, heavyOffer: false, reporting: false, reportWho: null, reportError: false, reportSent: null, hidden: {},
      letterReady: false, letterOpen: false, hello: false,
      pod: { step: 0, playing: false }, buddy: true, tripBooked: false,
      slot: null, healthBooked: false,
      skills: {}, shared: false, reason: null,
      chat: [{ from: "guide", text: "Hi Maya. I'm your Arrival guide. Ask me anything about today's world. If you need more than an answer, I'll bring in a person." }],
      guideMode: "ai", unknown: 0, offer: false,
      human: null,
      cases: seedCases(), selected: "c-henrik",
      log: [], clock: 0, startMin: 9 * 60 + 14
    };
  }

  function seedCases() {
    return [
      { id: "c-henrik", name: "Henrik Berg", age: 52, day: 9, prio: 2, reason: "mood", reasonText: "Low check-in, 3 days running", waited: 140, status: "waiting",
        why: "Henrik answered Low three mornings in a row. He still reads his circle but stopped writing on Saturday.",
        shared: ["Check-ins since day 1", "Circle: reads, not writing", "He agreed to share check-ins with you"],
        transcript: [],
        next: "Call him today. If he agrees, book time with the counsellor. Grace can save him a seat tonight.", actions: [["callcase", "Call Henrik", "primary"], ["counsel", "Book Counsellor", "secondary"], ["resolve", "Mark Followed Up", "ghost"]] },
      { id: "c-aiko", name: "Aiko Nakamura", age: 47, day: 12, prio: 3, reason: "offer", reasonText: "Wants to welcome newcomers", waited: 660, status: "waiting",
        why: "Aiko asked if she could look after someone who has just woken. Her check-ins have been steady for a week.",
        shared: ["Check-ins since day 1", "Circle: active, 2 gatherings", "Her offer, in her own words"],
        transcript: [["me", "I'd like to help someone with their first week. Somebody did that for me."]],
        next: "Have a short talk about what helping involves. Pair her with one person, with you as back up.", actions: [["welcomer", "Pair Her With Rosa", "primary"], ["resolve", "Not Yet, Talk Again Next Week", "ghost"]] }
    ];
  }

  function load(preset) {
    var s = fresh();
    if (preset === "id-fail") { s.screen = "face"; s.faceFail = true; }
    if (preset === "low") { s.screen = "checkin"; s.id = "done"; s.share = true; }
    if (preset === "home") { s.screen = "home"; s.id = "done"; s.mood = "unsettled"; s.share = true; }
    return s;
  }

  function clock(s) {
    var m = s.startMin + Math.floor(s.clock / 60);
    return String(Math.floor(m / 60) % 24).padStart(2, "0") + ":" + String(m % 60).padStart(2, "0");
  }
  function mmss(sec) { sec = Math.max(0, Math.floor(sec)); return Math.floor(sec / 60) + ":" + String(sec % 60).padStart(2, "0"); }
  function tmr(s, zero) { return '<span class="tmr" data-zero="' + zero + '">' + mmss(s.clock - zero) + "</span>"; }
  function person(id) { return CIRCLE.filter(function (p) { return p.id === id; })[0]; }
  function moodLabel(s) { var m = MOODS.filter(function (x) { return x.id === s.mood; })[0]; return m ? m.label : ""; }

  /* ---------- Guide answers (canned, keyword based: the real guide is a model with checked content) ---------- */
  function answer(text) {
    var t = text.toLowerCase().replace(/[\u2018\u2019]/g, "'");
    if (DISTRESS.test(t)) return { kind: "distress" };
    if (HEAVY.test(t)) return { kind: "heavy" };
    if (LONELY.test(t)) return { kind: "lonely" };
    if (FAMILY.test(t)) return { kind: "family" };
    if (MEDICAL.test(t)) return { kind: "medical" };
    if (/\b(person|human|someone real|talk to someone|lena|counsellor)\b/.test(t)) return { kind: "person" };
    if (/\b(pods?|cars?|get around|bus|trains?|travel|taxi)\b/.test(t)) return { kind: "ok", text: "A pod is a small car that drives itself. You say where you want to go and it comes to your door. Open Feel Safe, then Get Around, to watch one before you try it. Tomás can ride with you." };
    if (/\b(meet|circle|others|friends?|people|community|gathering)\b/.test(t)) return { kind: "ok", text: "You have a circle: people from your own time who also woke up recently. They meet tonight at 18:00. You can talk, or just sit and listen. Open Belong to say hello." };
    if (/\b(phone|device|screen|apps?|internet)\b/.test(t)) return { kind: "ok", text: "This phone works like the ones you knew. Big buttons, and I can read everything out loud. If something looks unfamiliar, ask me what it is." };
    if (/\b(where am i|what year|what day|which day|date|today|time)\b/.test(t)) return { kind: "ok", text: "Today is Monday, 12 March 2300. You're at the Travel to the Future recovery centre in Hamburg. You're safe, and you don't have to do everything today." };
    if (/\b(thank|thanks|ok|okay|great)\b/.test(t)) return { kind: "ok", text: "You're welcome. I'm here whenever you need me." };
    return { kind: "unknown" };
  }

  /* ---------- Small parts ---------- */
  function btn(act, label, cls, arg, extra) {
    return '<button type="button" class="ph-btn ' + (cls || "") + '" data-act="' + act + '"' + (arg != null ? ' data-arg="' + esc(arg) + '"' : "") + (extra || "") + ">" + label + "</button>";
  }
  function back(to, label) { return '<button type="button" class="ph-back" data-act="go" data-arg="' + (to || "home") + '">' + I("caret-left") + (label || "Back To Today") + "</button>"; }
  function h(t, cls) { return '<h2 class="ph-h ' + (cls || "") + '" tabindex="-1">' + t + "</h2>"; }
  function p(t, cls) { return '<p class="ph-p ' + (cls || "") + '">' + t + "</p>"; }
  function note(kind, icon, t) { return '<div class="ph-note ' + kind + '">' + I(icon) + "<span>" + t + "</span></div>"; }
  function row(act, arg, icon, title, sub, chip) {
    return '<li><button type="button" class="ph-task" data-act="' + act + '" data-arg="' + arg + '"><span class="ph-task-ic">' + I(icon) + '</span><span class="ph-task-t"><b>' + title + "</b><small>" + sub + "</small></span>" + (chip || I("caret-right")) + "</button></li>";
  }
  function rows(list) { return '<ul class="ph-tasks">' + list.join("") + "</ul>"; }
  function okChip(t) { return '<span class="ph-chip ok">' + I("check") + t + "</span>"; }
  function sw(id, act, on, title, sub, icon) {
    return '<div class="ph-setting"><span class="ph-set-ic">' + I(icon) + '</span><span class="ph-set-t"><b>' + title + "</b><small>" + sub + "</small></span>" +
      '<button type="button" class="ph-switch" role="switch" aria-checked="' + on + '" data-act="' + act + '" id="' + id + '"><span class="visually-hidden">' + title + "</span></button></div>";
  }
  function radios(name, act, legend, opts, val, after) {
    return '<fieldset class="ph-choice"><legend>' + legend + "</legend>" + opts.map(function (o) {
      return '<label class="ph-radio' + (val === o[0] ? " sel" : "") + '"><input type="radio" name="' + name + '" value="' + o[0] + '" data-act="' + act + '" data-arg="' + o[0] + '"' + (val === o[0] ? " checked" : "") + "><span>" + o[1] + "</span></label>";
    }).join("") + (after || "") + "</fieldset>";
  }
  function avatar(id, cls) { return '<span class="ph-avatar av-' + id + " " + (cls || "") + '" aria-hidden="true">' + (id === "maya" ? "M" : person(id).name[0]) + "</span>"; }

  /* Tomás can only ride along once Maya is confirmed, and never after she asked for distance from him. */
  function rides(s) { return s.buddy && s.id === "done" && !s.hidden.tomas; }

  /* ---------- Pod scene ---------- */
  function figure(cls, body, hair) {
    return '<g class="fig ' + cls + '"><circle cx="0" cy="-34" r="7" fill="#F2C9A5"/><path d="M-7-36a7 7 0 0 1 14 0z" fill="' + hair + '"/><rect x="-8" y="-26" width="16" height="26" rx="7" fill="' + body + '"/></g>';
  }
  function podScene(s) {
    var st = s.pod.step, two = rides(s);
    var skyline = '<path d="M0 120V82h22V60h18v28h20V46h14v-8h6v8h12v40h24V66h26v26h20V52h20v36h22V70h16v24h24V56h10v-8h8v8h14v34h22V76h22v44z"/>';
    var near = '<g fill="#F7D9B0"><rect x="14" y="92" width="58" height="50" rx="4"/><path d="M8 94l35-24 35 24z" fill="#C2542D"/><rect x="24" y="104" width="14" height="14" rx="2" fill="#7FB4D6"/><rect x="48" y="104" width="14" height="38" rx="2" fill="#8A5A3C"/></g>' +
      '<g><rect x="117" y="116" width="6" height="26" fill="#7A5236"/><circle cx="120" cy="104" r="19" fill="#4E9A5B"/></g>' +
      '<g fill="#E9EEF7"><rect x="170" y="78" width="66" height="64" rx="8"/><g fill="#7FB4D6"><rect x="180" y="88" width="18" height="12" rx="2"/><rect x="207" y="88" width="18" height="12" rx="2"/><rect x="180" y="107" width="18" height="12" rx="2"/><rect x="207" y="107" width="18" height="12" rx="2"/></g></g>' +
      '<g><rect x="279" y="118" width="6" height="24" fill="#7A5236"/><circle cx="282" cy="106" r="17" fill="#5DAA69"/></g>';
    return '<div class="pod-stage s' + st + (s.pod.playing ? " playing" : " still") + '" id="pod-stage" role="img" aria-label="' + esc(POD[st].alt) + '">' +
      '<svg viewBox="0 0 320 200" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">' +
      '<defs><linearGradient id="pod-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8CC7EE"/><stop offset="1" stop-color="#FCE7CB"/></linearGradient></defs>' +
      '<rect width="320" height="200" fill="url(#pod-sky)"/><circle cx="262" cy="38" r="16" fill="#FFD58A"/>' +
      '<g class="far" fill="#7E9CC4"><g>' + skyline + '</g><g transform="translate(320 0)">' + skyline + "</g></g>" +
      '<g class="near"><g>' + near + '</g><g transform="translate(320 0)">' + near + "</g></g>" +
      '<g class="clinic"><rect x="196" y="58" width="118" height="84" rx="8" fill="#FFFFFF"/><rect x="196" y="58" width="118" height="22" rx="8" fill="#0F766E"/><text x="255" y="74" text-anchor="middle" font-size="12" font-weight="700" fill="#FFFFFF" font-family="Figtree, Arial, sans-serif">Harbour Clinic</text><rect x="272" y="98" width="26" height="44" rx="3" fill="#7FB4D6"/><path d="M222 96h10v10h10v10h-10v10h-10v-10h-10v-10h10z" fill="#0F766E"/></g>' +
      '<rect y="142" width="320" height="58" fill="#48506B"/><rect y="142" width="320" height="8" fill="#C9CFDD"/>' +
      '<g class="dash" fill="#F8D27A"><rect x="0" y="186" width="34" height="4" rx="2"/><rect x="80" y="186" width="34" height="4" rx="2"/><rect x="160" y="186" width="34" height="4" rx="2"/><rect x="240" y="186" width="34" height="4" rx="2"/><rect x="320" y="186" width="34" height="4" rx="2"/><rect x="400" y="186" width="34" height="4" rx="2"/></g>' +
      '<g class="pod"><g class="bob"><ellipse cx="70" cy="178" rx="66" ry="5" fill="#1F2438" opacity="0.35"/>' +
      '<path d="M8 160c-4-46 22-70 62-70s66 24 62 70c0 8-5 12-12 12H20c-7 0-12-4-12-12z" fill="#FFFFFF"/><path d="M8 152h124v8c0 8-5 12-12 12H20c-7 0-12-4-12-12z" fill="#F28C38"/>' +
      '<path d="M20 138c0-26 18-40 50-40s50 14 50 40z" fill="#243B5A"/>' +
      '<g class="riders"><circle cx="50" cy="122" r="8" fill="#F2C9A5"/><path d="M42 120a8 8 0 0 1 16 0z" fill="#3A241B"/><rect x="41" y="130" width="18" height="8" rx="4" fill="#7C3AED"/>' + (two ? '<circle cx="92" cy="122" r="8" fill="#D9A07A"/><path d="M84 120a8 8 0 0 1 16 0z" fill="#8A8F9C"/><rect x="83" y="130" width="18" height="8" rx="4" fill="#0F766E"/>' : "") + "</g>" +
      '<g class="inside"><rect x="53" y="99" width="36" height="66" rx="8" fill="#FFE9C7"/></g><g class="door"><rect x="53" y="99" width="36" height="66" rx="8" fill="#E8EDF7"/><rect x="58" y="105" width="26" height="30" rx="5" fill="#35527A"/><rect x="79" y="142" width="4" height="10" rx="2" fill="#8792AB"/></g>' +
      '<g fill="#1F2438"><circle cx="32" cy="172" r="10"/><circle cx="108" cy="172" r="10"/></g><g class="hub" fill="#C9CFDD"><circle cx="32" cy="172" r="4"/><circle cx="108" cy="172" r="4"/></g></g></g>' +
      '<g class="wait"><g transform="translate(246 180)">' + figure("maya", "#7C3AED", "#3A241B") + "</g>" + (two ? '<g transform="translate(274 180)">' + figure("tomas", "#0F766E", "#8A8F9C") + "</g>" : "") + "</g>" +
      "</svg></div>";
  }

  var SCREENS = {
    /* ---------- First minutes ---------- */
    wake: function () {
      return { dock: false, say: "Good morning, Maya. You're safe.", body:
        '<div class="ph-wake"><div class="ph-sunrise" aria-hidden="true"><span class="sun"></span><span class="ray r1"></span><span class="ray r2"></span><span class="ray r3"></span></div>' +
        '<p class="ph-kicker">Monday, 12 March 2300</p>' + h("Good Morning, Maya. You're Safe.", "ph-h-xl") +
        p("You were asleep for almost 279 years. The world changed, and you're not doing this on your own. Other people from your time woke up this week too.") +
        btn("go", "I'm Ready", "primary", "comfort") + btn("call", "Talk To A Person First", "ghost") + "</div>" };
    },
    comfort: function (s) {
      return { dock: false, say: "Let's make this phone easy for you.", body:
        h("Let's Make This Easy To Use") + p("You can change these any time.") +
        sw("ph-voice-switch", "voice", s.voice, "Read Things Out Loud", "Captions always stay on screen.", "speaker-high") +
        radios("ph-size", "size", "Text Size", [["large", "Large"], ["larger", "Larger"]], s.size) +
        btn("go", "Continue", "primary", s.id === "done" ? "checkin" : "face") + btn("call", "Talk To A Person", "text") };
    },
    face: function (s) {
      var st = s.face;
      var head = st === "unclear" ? "We Couldn't Match It That Time" : st === "ok" ? "It's You. Welcome Back" : st === "scanning" ? "Hold Still For A Moment" : "Let's Confirm It's You";
      var t = st === "unclear" ? "Faces change a little after a long sleep. That's normal. Try once more in better light, or a person can confirm you." :
        st === "ok" ? "Your circle and your letter are open now. Everyone in your circle has done this too, so you know who you're talking to." :
        st === "scanning" ? "Checking now. Nothing to remember, nothing to type." :
        "One look at the camera. It keeps your letter private, and keeps your circle safe for everyone in it.";
      return { dock: true, say: head + ".", body: (st === "ok" ? "" : back("home", "Do This Later")) + h(head) +
        '<div class="ph-scan ' + st + '" aria-hidden="true"><span class="face"></span><span class="line"></span><span class="mark">' + I(st === "ok" ? "check" : st === "unclear" ? "question" : "user-focus") + "</span></div>" +
        '<p class="ph-p" role="status">' + t + "</p>" +
        (st === "idle" ? note("info", "lock-key", "If you agree, we compare this look with the photo on your record. We use it only to confirm you. You can say no and do it with a person.") + btn("face", "Agree And Start The Camera", "primary") + btn("call", "Do It With A Person", "ghost", "identity") : "") +
        (st === "ok" ? btn("go", "Continue", "primary", s.mood ? "home" : "checkin") : "") +
        (st === "unclear" ? btn("face", "Try Once More", "primary") + btn("call", "Do It With A Person", "ghost", "identity") : "") };
    },
    "id-fail": function () {
      return { dock: true, say: "We couldn't confirm it yet. A person can do it with you.", body:
        '<div class="ph-hero-ic warn" aria-hidden="true">' + I("hand-heart") + "</div>" + h("Let's Do This Together") +
        p("The camera couldn't match you yet. That's on us, not you. Lena can confirm you on a short video call.") +
        '<div class="ph-person"><span class="ph-avatar">LO</span><span><b>Lena Okoye</b><small>Your support person</small></span></div>' +
        '<div class="ph-shared"><p class="ph-learn-h">' + I("lock-key") + "<span>Lena Already Knows</span></p><ul><li>Who you are, from your record</li><li>That the camera tried twice</li></ul><p>You won't need to explain anything again.</p></div>" +
        btn("handoff", "Connect Me With Lena", "primary", "identity") + btn("go", "Not Now, Take Me To Today", "ghost", "home") };
    },

    /* ---------- Check-in ---------- */
    checkin: function (s) {
      if (s.mood && s.moodStep === "after") {
        var m = s.mood;
        if (m === "low") return { dock: false, say: "Thank you for telling me. You don't have to carry this alone.", body:
          '<div class="ph-hero-ic soft" aria-hidden="true">' + I("heart") + "</div>" + h("Thank You For Telling Me") +
          p("Feeling low after everything you left behind makes sense. You don't have to fix it today, and you don't have to carry it alone.") +
          '<div class="ph-person"><span class="ph-avatar">LO</span><span><b>Lena Can Talk Now</b><small>' + (s.share ? "She has seen your check-in" : "She hasn't seen this. It's your choice to tell her") + '</small></span></div>' +
          btn("call", "Talk To Lena Now", "primary", "mood") + btn("go", "Take A Quiet Minute", "ghost", "breathe") + (s.id === "done" ? btn("go", "Be With My Circle", "ghost", "circle") : "") + btn("go", "Go To Today", "text", "home") };
        if (m === "unsettled") return { dock: false, say: "That makes sense.", body:
          '<div class="ph-hero-ic" aria-hidden="true">' + I("hand-heart") + "</div>" + h("That Makes Sense") +
          p("You woke up in a world you haven't met yet. " + (s.id === "done" ? "Tomás and Rosa in your circle" : "Other people who just woke up") + " said the same thing this week.") +
          (s.id === "done" ? btn("go", "Meet My Circle", "primary", "circle") : btn("go", "Go To Today", "primary", "home")) + btn("go", "Take A Quiet Minute", "ghost", "breathe") + (s.id === "done" ? btn("go", "Go To Today", "text", "home") : "") + btn("call", "Talk To A Person", "text") };
        return { dock: false, say: "Good to hear.", body:
          '<div class="ph-hero-ic ok" aria-hidden="true">' + I("sun") + "</div>" + h(m === "good" ? "Good To Hear" : "Okay Is A Good Place To Start") +
          p("Take today at your own pace. Your circle would love to meet you when you feel like company.") +
          (s.id === "done" ? btn("go", "Meet My Circle", "primary", "circle") + btn("go", "Go To Today", "ghost", "home") : btn("go", "Go To Today", "primary", "home")) + btn("call", "Talk To A Person", "text") };
      }
      if (s.share === null) return { dock: false, say: "Who may see how you feel? You choose.", body:
        h("Who May See How You Feel?") + p("I'd like to ask you once a day how you are. If you share it, Lena can notice when a day is hard.") +
        btn("share", "Share With The Support Team", "primary", "yes") + btn("share", "Keep It To Myself", "ghost", "no") +
        note("info", "lock-key", "Your circle never sees it, and it's never used for sales. You can change this any time.") +
        btn("call", I("lifebuoy") + "I Need Someone Now", "ghost", "distress") + btn("go", "Skip For Today", "text", "home") };
      return { dock: false, say: "How are you feeling right now?", body:
        (s.mood ? back() : "") + h("How Are You Feeling Right Now?") + p("There's no right answer. I'll ask once a day, and you can skip it.", "ph-small") +
        '<div class="ph-moods">' + MOODS.map(function (m) { return '<button type="button" class="ph-mood m-' + m.id + '" data-act="mood" data-arg="' + m.id + '"><span aria-hidden="true">' + I(m.icon) + "</span>" + m.label + "</button>"; }).join("") + "</div>" +
        btn("call", I("lifebuoy") + "I Need Someone Now", "ghost", "distress") +
        '<div class="ph-note info">' + I("lock-key") + "<span>" + (s.share ? "You chose to share this with Lena and the support team. Your circle doesn't see it." : "Only you see this. Lena and your circle don't.") + "</span></div>" +
        btn("share", "Change Who Sees This", "text", "ask") +
        btn("go", "Skip For Today", "text", "home") };
    },
    breathe: function (s) {
      var b = s.breath;
      return { dock: true, say: b.done ? "Well done." : "Follow the circle. In through your nose, out through your mouth.", body: back() + h(b.done ? "That Was A Minute For You" : "A Quiet Minute") +
        '<div class="ph-breath ' + (b.on ? b.phase : "rest") + '" aria-hidden="true"><i></i><b>' + (b.done ? "Done" : b.on ? (b.phase === "in" ? "Breathe In" : "Breathe Out") : "Ready") + "</b></div>" +
        p(b.done ? "You can come back to this whenever you like." : "Slow breaths, four in and six out. Stop whenever you want.") +
        (b.done ? btn("go", "Go To Today", "primary", "home") + btn("breathe", "Once More", "ghost") : btn("breathe", b.on ? "Stop" : "Start", b.on ? "ghost" : "primary")) +
        btn("call", "I'd Rather Talk To A Person", "text", "mood") };
    },

    /* ---------- Today: the pyramid ---------- */
    home: function (s) {
      var ok = s.id === "done";
      var status = {
        purpose: s.reason ? "First step planned" : "What you came to see",
        value: !ok ? "Opens once we know it's you" : s.shared ? "Shared with your circle" : "What you can give",
        belong: !ok ? "Opens once we know it's you" : s.rsvp === "yes" || s.rsvp === "listen" ? "Tonight, 18:00" : s.posted ? "Your circle wrote back" : "7 people from your time",
        safe: s.tripBooked ? "Trip planned for Thursday" : "Get around, a person on call",
        well: s.healthBooked ? "Health check " + s.slot : "Rest, breathe, health check"
      };
      var today = !ok ? (s.id === "human" ? ["go", "guide", "headset", "Lena Is Confirming You", "Open your chat with her"] : ["go", "face", "user-focus", "Confirm It's You", "One look at the camera"]) :
        !s.mood ? ["go", "checkin", "smiley", "How Are You Feeling?", "One tap, once a day"] :
        s.rsvp && s.rsvp !== "no" ? ["go", "gathering", "calendar-blank", "Your Circle Meets At 18:00", "Nothing else needs to happen today"] :
        s.posted && !s.rsvp ? ["go", "gathering", "calendar-blank", "Join Your Circle Tonight?", "18:00, in person or by video"] :
        ["go", "circle", "users-three", "Meet Your Circle", "People who woke up when you did"];
      var focus = s.mood === "low" ? null : ok ? "belong" : "safe";
      return { dock: true, say: "This is your day. Start anywhere.", body:
        '<p class="ph-kicker">Day 1 · Monday</p>' + h("What Do You Need Today?") +
        (s.lenaNote ? '<button type="button" class="ph-lena" data-act="go" data-arg="guide">' + '<span class="ph-avatar sm" aria-hidden="true">LO</span><span class="ph-task-t"><b>A Note From Lena</b><small>' + esc(s.lenaNote) + "</small></span></button>" : "") +
        '<button type="button" class="ph-today" data-act="' + today[0] + '" data-arg="' + today[1] + '"><span class="ph-task-ic">' + I(today[2]) + '</span><span class="ph-task-t"><b>' + today[3] + "</b><small>" + today[4] + "</small></span>" + I("arrow-right") + "</button>" +
        '<ul class="ph-pyr" aria-label="Your needs, from purpose at the top to body at the base">' + LEVELS.map(function (l, i) {
          return '<li class="w' + (i + 1) + '"><button type="button" class="ph-lvl l-' + l.id + (focus === l.id ? " focus" : "") + '" data-act="level" data-arg="' + l.id + '">' + I(l.icon) + "<span><b>" + l.title + "</b><small>" + status[l.id] + "</small></span></button></li>";
        }).join("") + "</ul>" +
        '<p class="ph-small ph-center">Start anywhere. Nothing here is a test.</p>' +
        '<button type="button" class="ph-btn text" data-act="go" data-arg="checkin">' + (s.mood ? "You Said " + moodLabel(s) + ". Check In Again" : "Check In") + "</button>" };
    },

    /* ---------- Feel Well ---------- */
    well: function (s) {
      return { dock: true, say: "Rest first. Everything else can wait.", body: back() + h("Feel Well") + p("Your body slept for a long time. Rest counts as progress.") +
        rows([
          row("go", "health", "first-aid", "Health Check", s.healthBooked ? s.slot + ", Harbour Clinic" : "Meet your nurse", s.healthBooked ? okChip("Booked") : null),
          row("go", "breathe", "heart", "A Quiet Minute", "Slow breathing, together"),
          row("go", "checkin", "smiley", "How Are You Feeling?", s.mood ? "You said " + moodLabel(s) + " today" : "One tap, once a day")
        ]) };
    },
    health: function (s) {
      if (s.healthBooked) return { dock: true, say: "Your health check is booked.", body: back("well", "Back To Feel Well") + '<div class="ph-hero-ic ok" aria-hidden="true">' + I("calendar-blank") + "</div>" + h("Health Check Booked") +
        '<div class="ph-ticket"><span class="ph-kicker">Harbour Clinic</span><b>' + s.slot + "</b><small>Jonas, your nurse, will be there. You can bring someone from your circle.</small></div>" +
        btn("go", "Plan How To Get There", "primary", "around") + btn("go", "Go To Today", "ghost", "home") };
      return { dock: true, say: "Let's find a time for your health check.", body: back("well", "Back To Feel Well") + h("Health Check") +
        p("Jonas, your nurse, checks how your body and your mind are doing after the long sleep. It takes about half an hour.") +
        '<ul class="ph-mini"><li>' + I("heartbeat") + "Heart, balance and energy</li><li>" + I("heart") + "Sleep, mood and worries</li><li>" + I("question") + "Time for anything you want to ask</li></ul>" +
        radios("ph-slot", "slot", "Pick A Time", ["Thursday 10:00", "Thursday 14:00", "Friday 09:00"].map(function (v) { return [v, v]; }), s.slot, s.slotError ? '<p class="ph-err" role="alert">' + I("warning-circle") + "Pick a time first.</p>" : "") +
        btn("health-book", "Book My Health Check", "primary") + btn("call", "Ask A Nurse", "ghost", "medical") };
    },

    /* ---------- Feel Safe ---------- */
    safe: function (s) {
      return { dock: true, say: "The world outside, one thing at a time.", body: back() + h("Feel Safe") + p("You don't need to learn the whole world. Just the next thing in front of you.") +
        rows([
          row("go", "around", "bus", "Get Around", s.tripBooked ? "Thursday 09:45, Harbour Clinic" : "Watch how a pod works", s.tripBooked ? okChip("Planned") : null),
          row("go", "face", "user-focus", "Confirm It's You", s.id === "done" ? "Your letter and circle are open" : s.id === "human" ? "Lena is doing this with you" : "One look at the camera", s.id === "done" ? okChip("Done") : null),
          row("call", "task", "headset", "A Person On Call", "Lena and the team, day and night"),
          row("go", "guide", "chat-circle-dots", "Ask What Something Is", "Plain answers about today's world")
        ]) };
    },
    around: function (s) {
      var pd = s.pod, last = pd.step === POD.length - 1;
      var stage = podScene(s) +
        '<p class="pod-cap" role="status"><b>' + (pd.step + 1) + " Of " + POD.length + "</b><span>" + POD[pd.step].cap + "</span></p>" +
        '<div class="pod-ctl" role="group" aria-label="Pod ride">' +
        '<button type="button" class="ph-btn small" data-act="pod-play" id="pod-play">' + I(pd.playing ? "pause" : "play") + "<span>" + (pd.playing ? "Pause" : last ? "Watch Again" : "Play") + "</span></button>" +
        '<span class="pod-dots">' + POD.map(function (x, i) { return '<button type="button" data-act="pod-step" data-arg="' + i + '" aria-label="Step ' + (i + 1) + ": " + esc(x.cap) + '"' + (i === pd.step ? ' aria-current="step"' : "") + "><i></i></button>"; }).join("") + "</span></div>";
      if (s.tripBooked) return { dock: true, say: "Your trip is planned.", body: back("safe", "Back To Feel Safe") + h("Your First Trip Is Planned") + stage +
        '<div class="ph-ticket"><span class="ph-kicker">Thursday 09:45</span><b>Pod To Harbour Clinic</b><small>9 minutes. It waits until you\'re ready.</small>' +
        (rides(s) ? '<small class="esc">' + I("users-three") + "Tomás from your circle rides with you.</small>" : "") + "</div>" + btn("go", "Go To Today", "primary", "home") };
      return { dock: true, say: "Watch a pod ride before you take one.", body: back("safe", "Back To Feel Safe") + h("Get Around") +
        p("Nobody drives now. A small car called a pod comes to you. Here's what your first ride looks like.") + stage +
        (s.id !== "done" ? note("info", "users-three", "Someone from your circle can ride with you once we know it's you.") : s.hidden.tomas ? "" : sw("ph-buddy-switch", "buddy", s.buddy, "Tomás Rides With Me", "He's in your circle and took his first pod last week.", "users-three")) +
        btn("book", "Plan This Trip For Thursday", "primary") + btn("call", "I'd Rather Go With Lena", "text", "task") };
    },

    /* ---------- Belong ---------- */
    belong: function (s) {
      if (s.id !== "done") return { dock: true, say: "Let's confirm it's you first.", body: back() + '<div class="ph-hero-ic" aria-hidden="true">' + I("users-three") + "</div>" + h("Your Circle Is Waiting For You") +
        p("Everyone in a circle has confirmed who they are, so you always know who you're talking to. It takes one look at the camera.") +
        (s.id === "human" ? btn("go", "Open My Chat With Lena", "primary", "guide") : btn("go", "Confirm It's You", "primary", "face") + btn("call", "Do It With A Person", "ghost", "identity")) };
      return { dock: true, say: "You're not the only one who woke up this week.", body: back() + h("Belong") + p("You're not the only one who woke up this week.") +
        rows([
          row("go", "circle", "users-three", "Your Circle", "7 people from your time"),
          row("go", "gathering", "calendar-blank", "Tonight's Gathering", s.rsvp === "yes" ? "18:00, you're coming" : s.rsvp === "listen" ? "18:00, just listening" : "18:00, in person or by video", s.rsvp && s.rsvp !== "no" ? okChip("Going") : null),
          row("go", "letter", "envelope-simple", "A Letter From Sara, 2052", s.letterOpen ? "Read it again any time" : "She left it for the day you woke up")
        ]) };
    },
    circle: function (s) {
      if (s.id !== "done") return SCREENS.belong(s);
      if (s.reportSent) return { dock: true, say: "Thank you for telling us.", body: back("circle", "Back To Your Circle") + '<div class="ph-hero-ic ok" aria-hidden="true">' + I("shield-check") + "</div>" + h("Thank You For Telling Us") +
        p("Lena will get in touch with you today. Nobody in the circle is told that you wrote.") +
        (s.reportSent === "all" ? "" : note("ok", "check", "You won't see messages from " + person(s.reportSent).name + " any more.")) +
        btn("report-close", "Back To My Circle", "primary") + btn("circle-leave", "Find Another Circle", "ghost") };
      if (s.reporting) return { dock: true, say: "Tell us what didn't feel right.", body: back("circle", "Back To Your Circle") + h("Something Didn't Feel Right?") +
        p("Tell us who it's about. It goes to Lena, not to the circle or its host. You can tell her more when she gets in touch.") +
        radios("ph-report", "reportwho", "Who Is It About?", CIRCLE.filter(function (c) { return !s.hidden[c.id]; }).map(function (c) { return [c.id, c.name]; }).concat([["all", "The whole circle"]]), s.reportWho, s.reportError ? '<p class="ph-err" role="alert">' + I("warning-circle") + "Pick one first.</p>" : "") +
        btn("report-send", "Send To Lena", "primary") };
      if (s.leaving) return { dock: true, say: "That's okay. We can find you another circle.", body: back("circle", "Back To Your Circle") + '<div class="ph-hero-ic warn" aria-hidden="true">' + I("users-three") + "</div>" + h("Not Every Circle Fits") +
        p("That's okay, and nobody in the circle is told why. Lena can find you people who suit you better, or you can take a break and keep your place.") +
        btn("call", "Find Me Another Circle", "primary", "circle") + btn("circle-stay", "Take A Break And Stay", "ghost") };
      var wall = s.wall.map(function (m, i) {
        if (s.hidden[m.from]) return "";
        var me = m.from === "maya", pr = me ? null : person(m.from);
        return '<li class="ph-post' + (me ? " mine" : "") + (m.isNew ? " new" : "") + '">' + avatar(m.from, "xs") + '<div><p class="ph-post-h"><b>' + (me ? "You" : pr.name) + "</b>" + (me ? "" : "<small>" + pr.sub + "</small>") + "</p><p>" + esc(m.text) + "</p>" +
          (me || m.me == null ? "" : '<button type="button" class="ph-metoo" data-act="metoo" data-arg="' + i + '" aria-pressed="' + !!s.meToo[i] + '">' + I("hand-heart") + "Me Too<span>" + (m.me + (s.meToo[i] ? 1 : 0)) + "</span></button>") + "</div></li>";
      }).join("");
      var here = CIRCLE.filter(function (c) { return !s.hidden[c.id]; });
      return { dock: true, say: "This is your circle. Everyone here woke up recently too.", body: back("belong", "Back To Belong") + h("Your Circle") +
        '<div class="ph-faces" role="img" aria-label="People in your circle: ' + here.map(function (c) { return c.name; }).join(", ") + '">' + here.map(function (c) { return avatar(c.id, "sm"); }).join("") + "</div>" +
        p("People who fell asleep around 2021 and woke up in Hamburg. Grace woke up first, and hosts.", "ph-small") +
        '<ol class="ph-wall" aria-label="What people are saying">' + wall + "</ol>" + '<p class="ph-small ph-typing" role="status">' + (s.circleTyping && !(s.hidden.tomas && s.circleTyping === "Tomás") && !(s.hidden.grace && s.circleTyping === "Grace") ? s.circleTyping + " is writing" : "") + "</p>" +
        (s.heavyOffer ? '<div class="ph-shared" role="status"><p>That sounds heavy. Your circle can see your message, and Lena can\'t. Would you like her to talk with you?</p>' + btn("call", "Yes, Ask Lena", "primary", "heavy") + btn("heavy-no", "No, Thanks", "text") + "</div>" : "") +
        (s.posted ? "" : '<div class="ph-chips" aria-label="Easy ways to start">' + ["Hi, I'm Maya. I woke up today.", "I don't know where to start."].map(function (c) { return btn("post", c, "chip", c); }).join("") + "</div>") +
        '<form class="ph-form ph-share" data-form="circle"><label for="circle-input">Say Something, If You Like</label><div><input id="circle-input" name="msg" autocomplete="off" value="' + esc(s.circleDraft || "") + '"><button type="submit" class="ph-send" aria-label="Share with your circle">' + I("paper-plane-right") + "</button></div></form>" +
        btn("go", s.rsvp && s.rsvp !== "no" ? "See Tonight's Gathering" : "Join Them Tonight At 18:00", s.posted ? "primary" : "ghost", "gathering") +
        btn("circle-leave", "This Circle Isn't For Me", "text") + btn("report", "Something Didn't Feel Right", "text") };
    },
    gathering: function (s) {
      if (s.id !== "done") return SCREENS.belong(s);
      var r = s.rsvp;
      return { dock: true, say: r && r !== "no" ? "See you at six." : "Your circle meets tonight.", body: back("belong", "Back To Belong") + h(r === "yes" || r === "listen" ? "See You At Six" : "Tonight With Your Circle") +
        '<div class="ph-ticket"><span class="ph-kicker">Today 18:00, About An Hour</span><b>What Was Strange This Week?</b><small>Garden Room, or by video. Grace hosts, with tea from 2021 recipes.</small></div>' +
        (r === "yes" || r === "listen" ? note("ok", "check", r === "listen" ? "Grace knows you'd like to just listen. Nobody will put you on the spot." : (s.hidden.tomas ? "Lena will walk over with you at 17:50." : "Tomás will walk over with you at 17:50.")) + btn("go", "Go To Today", "primary", "home") + btn("rsvp", "I've Changed My Mind", "text", "no") :
          (r === "no" ? note("info", "info", "That's fine. Your circle meets every Monday, and you can write any time.") : "") +
          btn("rsvp", "I'll Come", "primary", "yes") + btn("rsvp", "I'll Come And Just Listen", "ghost", "listen") + (r === "no" ? "" : btn("rsvp", "Not Tonight", "text", "no"))) };
    },
    letter: function (s) {
      if (s.id !== "done") return SCREENS.belong(s);
      if (!s.letterReady) return { dock: true, say: "This one can wait until you're ready.", body: back("belong", "Back To Belong") + '<div class="ph-hero-ic soft" aria-hidden="true">' + I("envelope-simple") + "</div>" + h("A Letter From Sara, 2052") +
        p("Your sister wrote this for the day you woke up. She lived a long life, and she has passed away.") + p("It can wait. You can read it on your own, or with someone beside you.") +
        btn("letter-ready", "Read It Now", "primary") + btn("handoff", "Read It With Lena", "ghost", "letter") + btn("go", "Not Today", "text", "belong") };
      return { dock: true, say: "A letter from Sara, written in 2052.", body: back("belong", "Back To Belong") + h("A Letter From Sara") +
        '<article class="ph-paper"><p class="ph-kicker">Lisbon, 9 May 2052</p><p>Dear Maya,</p><p>If you\'re reading this, it worked. I always said it would, mostly to annoy you.</p><p>I named my daughter after you. She has your laugh. I told her all about the ferry, and the time you got us lost.</p><p>Don\'t spend your new mornings missing us. Find some people, eat something good, and tell them a story about me.</p><p>Your sister,<br>Sara</p></article>' +
        '<div class="ph-setting"><span class="ph-avatar sm" aria-hidden="true">IL</span><span class="ph-set-t"><b>Ines Lindqvist</b><small>Sara\'s family. She would love to hear from you.</small></span>' + (s.hello ? okChip("Sent") : btn("hello", "Say Hello", "small", null, ' aria-label="Say hello to Ines Lindqvist"')) + "</div>" +
        btn("handoff", "Talk About It With Lena", "ghost", "letter") + btn("go", "Go To Today", "primary", "home") };
    },

    /* ---------- Feel Valued ---------- */
    value: function (s) {
      if (s.id !== "done") return SCREENS.belong(s);
      var n = Object.keys(s.skills).filter(function (k) { return s.skills[k]; });
      if (s.shared) return { dock: true, say: "Your circle knows what you can offer.", body: back() + '<div class="ph-hero-ic ok" aria-hidden="true">' + I("hand-heart") + "</div>" + h("You Have Something To Give") +
        p("Your circle can see that you'd share: <b>" + n.join(", ") + "</b>.") + note("info", "chat-circle-dots", "Rosa asked: could someone show me a 2021 recipe on Saturday?") +
        '<div class="ph-setting"><span class="ph-set-ic">' + I("hand-waving") + '</span><span class="ph-set-t"><b>Welcome Someone New</b><small>Opens when you and Lena agree you\'re ready. Grace started this way.</small></span></div>' +
        btn("go", "Go To Today", "primary", "home") + btn("skills-edit", "Change What I Share", "text") };
      return { dock: true, say: "What you know still matters here.", body: back() + h("Feel Valued") + p("What you know still matters here. Pick anything you'd enjoy sharing with your circle.") +
        '<div class="ph-skills" role="group" aria-label="Things you could share">' + SKILLS.map(function (k) { return '<button type="button" class="ph-btn chip" data-act="skill" data-arg="' + k + '" aria-pressed="' + !!s.skills[k] + '">' + (s.skills[k] ? I("check") : I("plus")) + k + "</button>"; }).join("") + "</div>" +
        (s.skillError ? '<p class="ph-err" role="alert">' + I("warning-circle") + "Pick at least one, or come back another day.</p>" : "") +
        btn("skills-save", "Tell My Circle", "primary") + btn("go", "Another Day", "text", "home") };
    },

    /* ---------- Purpose ---------- */
    purpose: function (s) {
      var r = REASONS_TO_WAKE.filter(function (x) { return x.id === s.reason; })[0];
      return { dock: true, say: r ? "One small step is enough." : "You chose the future for a reason.", body: back() + h("Purpose") +
        '<blockquote class="ph-quote">' + I("quotes") + "<p>I want to see if we made it to another star.</p><small>You, on your 2021 form</small></blockquote>" +
        (r ? '<div class="ph-ticket"><span class="ph-kicker">One Small Step</span><b>' + r.label + "</b><small>" + (s.id === "done" ? r.step : "We'll suggest a first step with your circle once we know it's you.") + "</small></div>" + btn("go", "Go To Today", "primary", "home") + btn("reason", "Pick Something Else", "text", "") :
          p("Does that still feel true? Pick what pulls you now. You can change it any time.") + '<div class="ph-list">' + REASONS_TO_WAKE.map(function (x) { return btn("reason", I(x.icon) + x.label, "option", x.id); }).join("") + "</div>") };
    },

    /* ---------- Guide and Lena ---------- */
    guide: function (s) {
      var waiting = s.human && s.human.status === "waiting";
      var withLena = s.human && s.human.status === "joined";
      var banner = "";
      if (waiting && s.human.reason === "distress") banner = '<div class="ph-banner rose" role="status">' + I("lifebuoy") + "<span><b>Lena is joining now</b><small>You're not alone. Waiting " + tmr(s, s.human.at) + "</small></span></div>";
      else if (waiting) banner = '<div class="ph-banner" role="status">' + I("headset") + "<span><b>Lena is on her way</b><small>A person from the support team</small></span></div>";
      else if (withLena) banner = '<div class="ph-banner ok" role="status">' + I("headset") + "<span><b>You're talking with Lena</b><small>A person from the support team</small></span></div>";
      var from = s.animFrom || 0;
      var msgs = s.chat.map(function (m, i) {
        var nw = i >= from ? " new" : "";
        var who = { guide: "Guide", me: "You", lena: "Lena", system: "" }[m.from];
        if (m.from === "system") return '<li class="ph-sys' + nw + '">' + esc(m.text) + "</li>";
        return '<li class="ph-msg from-' + m.from + nw + '"><span class="visually-hidden">' + who + ": </span>" + (m.from === "lena" ? '<span class="ph-who" aria-hidden="true">Lena</span>' : "") + esc(m.text) + "</li>";
      }).join("") + (s.typing ? '<li class="ph-msg from-guide typing"><span class="visually-hidden">Guide is typing</span><span class="dots" aria-hidden="true"><i></i><i></i><i></i></span></li>' : "");
      var chips = s.guideMode !== "ai" ? "" : '<div class="ph-chips" aria-label="Suggestions">' + (s.offer ?
        btn("call", "Talk To Lena", "chip", s.offer) + btn("go", "Open My Circle", "chip", "circle") :
        ["What Is A Pod?", "How Do I Meet People?", "I Want To Go Back"].map(function (c) { return btn("say", c, "chip", c); }).join("")) + "</div>";
      return { dock: false, say: withLena ? "You're talking with Lena." : "Ask me anything.", body:
        '<div class="ph-chat-head">' + back() + h(withLena ? "Lena, Support Team" : s.guideMode === "ai" ? "Your Guide" : "Getting You A Person", "ph-h-sm") + (s.guideMode === "ai" ? btn("call", I("headset") + "Get A Person", "small", null, ' id="ph-guide-call"') : "") + "</div>" + banner +
        '<ol class="ph-chat" aria-live="polite" aria-label="Conversation">' + msgs + "</ol>" + chips +
        '<form class="ph-compose" data-form="chat"><label for="ph-input" class="visually-hidden">Message</label><input id="ph-input" name="msg" autocomplete="off" placeholder="' + (s.guideMode === "ai" ? "Ask in your own words" : "Write to Lena") + '" value="' + esc(s.draft || "") + '">' +
        '<button type="submit" class="ph-send" aria-label="Send">' + I("paper-plane-right") + "</button></form>" };
    }
  };

  function phoneHTML(s) {
    var sc = (SCREENS[s.screen] || SCREENS.home)(s);
    var cap = s.voice && sc.say ? '<p class="ph-caption"><span class="bars" aria-hidden="true"><i></i><i></i><i></i><i></i></span><span><span class="visually-hidden">Reading aloud: </span>' + esc(sc.say) + "</span></p>" : "";
    var dock = sc.dock ? '<div class="ph-dock">' + btn("go", I("chat-circle-dots") + "Ask The Guide", "dark", "guide", ' id="ph-dock-guide"') + btn("call", I("headset") + "Call A Person", "outline", null, ' id="ph-dock-call"') + "</div>" : "";
    return '<div class="phone-screen' + (s.size === "larger" ? " larger" : "") + '" data-screen="' + s.screen + '">' +
      '<div class="ph-status"><span data-clock>' + clock(s) + "</span>" + '<span class="ph-voice' + (s.voice ? " on" : "") + '">' + I(s.voice ? "waveform" : "speaker-high") + (s.voice ? "Voice On" : "Voice Off") + "</span></div>" +
      cap + '<div class="ph-body">' + sc.body + "</div>" + dock + "</div>";
  }

  window.ARV = {
    LEVELS: LEVELS, CIRCLE: CIRCLE, POD: POD, SCREENS: SCREENS, fresh: fresh, load: load, answer: answer, DISTRESS: DISTRESS,
    phoneHTML: phoneHTML, podScene: podScene, moodLabel: moodLabel, clock: clock, mmss: mmss, tmr: tmr, esc: esc, I: I
  };
})();
