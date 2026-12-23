/* Arrival console: what Lena sees when the guide hands a person over. Pure render from the shared state. */
(function () {
  "use strict";
  var A = window.ARV, I = A.I, esc = A.esc;

  var PRIO = { 1: ["P1 Now", "rose"], 2: ["P2 Today", "amber"], 3: ["P3 This Week", "cyan"] };

  var REASONS = {
    distress: { prio: 1, text: "Asked for someone now",
      next: "Stay with her first. Nothing else matters yet. Offer a call, then bring in the counsellor on site today.",
      quick: ["Hi Maya, I'm Lena. I'm here with you now.", "Would you like me to call, so you can hear a voice?", "You don't have to decide anything today."],
      actions: [["call", "Call Maya Now", "secondary"], ["counsellor", "Bring In Counsellor Today", "secondary"], ["resolve", "She's Safe, Check In Tomorrow", "primary"]] },
    mood: { prio: 2, text: "Feeling low, wants to talk",
      next: "Listen first. Then ask if she would like company tonight. Grace can save her a seat.",
      quick: ["Hi Maya, I'm Lena. Thank you for telling us how today feels.", "Would it help if someone sat with you at tonight's gathering?"],
      actions: [["call", "Call Maya Now", "secondary"], ["seat", "Ask Grace To Save A Seat", "secondary"], ["resolve", "Check In Tomorrow", "primary"]] },
    identity: { prio: 2, text: "Face match didn't work",
      next: "Do a short video check against her record, then confirm her. Her circle and letter open right away.",
      quick: ["Hi Maya, I'm Lena. This happens a lot after a long sleep.", "Can we do a short video call? It takes two minutes."],
      actions: [["video", "Start Video Check", "secondary"], ["confirm", "Confirm It's Maya", "primary"]] },
    heavy: { prio: 2, text: "Carrying something heavy",
      next: "Listen first. If it lasts more than a few days, offer time with the counsellor.",
      quick: ["Hi Maya, I'm Lena. Thank you for saying it out loud. I have time now.", "Would you like to meet our counsellor this week?"],
      actions: [["call", "Call Maya Now", "secondary"], ["counsellor", "Bring In Counsellor Today", "secondary"], ["resolve", "Check In Tomorrow", "primary"]] },
    lonely: { prio: 2, text: "Feels alone, wants to talk",
      next: "Listen first. Then ask if she would like company tonight. Grace can save her a seat.",
      quick: ["Hi Maya, I'm Lena. I'm glad you told us.", "Would it help if someone sat with you at tonight's gathering?"],
      actions: [["call", "Call Maya Now", "secondary"], ["seat", "Ask Grace To Save A Seat", "secondary"], ["resolve", "Check In Tomorrow", "primary"]] },
    medical: { prio: 2, text: "Asked for a nurse",
      next: "Health questions always go to a nurse. Pass her on and tell her when he will call.",
      quick: ["Hi Maya, I'm passing this to our nurse, Jonas. He'll call you within the hour."],
      actions: [["nurse", "Pass To Nurse On Duty", "primary"]] },
    letter: { prio: 3, text: "Wants company for a family letter",
      next: "Offer to sit with her while she reads Sara's letter, or to talk about it afterwards.",
      quick: ["Hi Maya, I'd be glad to sit with you. Would tomorrow at 11:00 work?"],
      actions: [["visit", "Book Time Together", "primary"]] },
    circle: { prio: 3, text: "Wants a different circle",
      next: "Ask what would suit her better. Offer two circles, and keep the reason private.",
      quick: ["Hi Maya, that's completely fine. What kind of company would suit you better?"],
      actions: [["newcircle", "Offer Two Other Circles", "primary"]] },
    task: { prio: 2, text: "Asked for a person",
      next: "Ask what she needs, and stay until it's sorted.",
      quick: ["Hi Maya, I'm Lena. What can I help with?"],
      actions: [["resolve", "Mark Resolved", "primary"]] }
  };

  function why(s) {
    var h = s.human, r = h.reason;
    if (h.whyText) return h.whyText;
    if (r === "distress") return h.trigger ? "Maya wrote “" + esc(h.trigger) + "”. The guide stopped answering and brought you in. Moments like this always go to a person." : "Maya tapped I Need Someone Now on her check-in.";
    if (r === "identity") return h.via === "face" ? "The camera couldn't match Maya twice. That can happen after a long sleep, so a person confirms her instead." : "Maya chose to be confirmed by a person instead of the camera.";
    if (r === "mood") return s.mood === "low" && s.share ? "Maya checked in as Low and asked to talk." : "Maya asked to talk about how she is feeling.";
    if (r === "heavy") return "Maya wrote that things feel heavy, and said yes when the app offered you.";
    if (r === "lonely") return "Maya told the guide she feels alone, and asked to talk to you.";
    if (r === "medical") return "Maya asked for a nurse. Health questions always go to a person.";
    if (r === "letter") return "Maya wants someone with her for a letter from her sister.";
    if (r === "circle") return "Maya's circle doesn't feel right for her. She asked for help finding another.";
    return "Maya tapped a button to reach a person.";
  }

  function mayaCase(s) {
    var h = s.human; if (!h) return null;
    var R = REASONS[h.reason] || REASONS.task;
    return { id: "c-maya", name: "Maya Lindqvist", age: 34, day: 1, prio: R.prio, reason: h.reason, reasonText: R.text, waited: s.clock - h.at, status: h.status, live: true, outcome: h.outcome,
      why: why(s), next: R.next, quick: R.quick, actions: R.actions,
      shared: ["Today's check-in: " + (s.share === false ? "she keeps it to herself" : s.mood && s.share ? A.moodLabel(s) : "not yet"), s.id === "done" ? "Identity confirmed today" : h.via === "face" ? "Two camera tries, no match" : "Identity not confirmed yet",
        s.posted ? "Circle: said hello today" : "Circle: not met yet", "Conversation with the guide, " + s.chat.filter(function (m) { return m.from !== "system"; }).length + " messages"] };
  }

  function allCases(s) {
    var list = s.cases.slice();
    var m = mayaCase(s); if (m) list.unshift(m);
    return list;
  }

  function queueItem(c, s) {
    var p = PRIO[c.prio];
    var sel = s.selected === c.id;
    var waited = c.live ? c.waited : c.waited + s.clock;
    return '<li><button type="button" class="cs-item' + (sel ? " sel" : "") + (c.live && s.arrive ? " arrive" : "") + (c.status === "resolved" ? " resolved" : "") + '" data-act="cs-select" data-arg="' + c.id + '"' + (sel ? ' aria-current="true"' : "") + ">" +
      '<span class="cs-item-top"><b>' + c.name + '</b><span class="badge ' + (c.status === "resolved" ? "lime" : p[1]) + '">' + (c.status === "resolved" ? "Done" : p[0]) + "</span></span>" +
      '<span class="cs-item-sub">Day ' + c.day + " · " + c.reasonText + "</span>" +
      '<span class="cs-item-sub">' + (c.status === "resolved" ? "Closed" : (c.status === "joined" ? "With you · " : "Waiting ") + A.tmr(s, s.clock - waited)) + "</span></button></li>";
  }

  function detail(c, s) {
    if (!c) return '<div class="cs-empty">' + I("headset") + "<p>Pick a person from the list.</p></div>";
    var p = PRIO[c.prio];
    var waited = c.live ? c.waited : c.waited + s.clock;
    var sla = c.prio === 1 ? '<span class="cs-sla' + (waited > 240 ? " late" : "") + '">' + I("timer") + "Waiting " + A.tmr(s, s.clock - waited) + " · target under 5:00</span>" : '<span class="cs-sla">' + I("clock") + "Waiting " + A.tmr(s, s.clock - waited) + "</span>";
    var transcript = c.live ? s.chat.filter(function (m) { return m.from !== "system"; }).slice(-6).map(function (m) { return [m.from, m.text]; }) : c.transcript;
    var tx = transcript.length ? '<ol class="cs-tx">' + transcript.map(function (m) {
      return '<li class="from-' + m[0] + '"><span class="cs-who">' + { me: c.name.split(" ")[0], guide: "Guide", lena: "You" }[m[0]] + "</span>" + esc(m[1]) + "</li>";
    }).join("") + "</ol>" : '<p class="caption-2 muted">No conversation yet.</p>';

    var actions;
    if (c.status === "resolved") {
      actions = '<div class="cs-note ok">' + I("check-circle") + "<span>" + esc(c.outcome || "Case closed.") + "</span></div>";
    } else if (c.live && c.status === "waiting") {
      actions = '<button type="button" class="btn btn-primary button-md" data-act="cs-take">' + I("headset") + "I'll Take This</button>";
    } else {
      actions = '<div class="row">' + c.actions.map(function (a) {
        var dis = a[0] === "confirm" && s.human && !s.human.video;
        return '<button type="button" class="btn btn-' + a[2] + ' btn-sm" data-act="cs-action" data-arg="' + a[0] + '"' + (dis ? ' aria-disabled="true" title="Start the video check first"' : "") + ">" + a[1] + "</button>";
      }).join("") + "</div>" + (dis2(c, s) ? '<p class="caption-2 muted">' + I("info") + " Start the video check before you confirm.</p>" : "");
      if (c.live) {
        actions += '<div class="cs-quick" aria-label="Suggested replies">' + c.quick.map(function (q) {
          return '<button type="button" class="cs-chip" data-act="cs-quick" data-arg="' + esc(q) + '">' + esc(q) + "</button>";
        }).join("") + "</div>" +
          '<form class="cs-reply" data-form="reply"><label for="cs-input" class="visually-hidden">Reply to Maya</label><input id="cs-input" name="msg" autocomplete="off" placeholder="Write to Maya" value="' + esc(s.reply || "") + '">' +
          '<button type="submit" class="btn btn-primary btn-sm">' + I("paper-plane-right") + "Send</button></form>";
      }
    }

    return '<article class="cs-case" aria-labelledby="cs-case-h">' +
      '<header class="cs-case-head"><span class="cs-avatar">' + c.name.split(" ").map(function (w) { return w[0]; }).join("") + '</span><div><h3 id="cs-case-h" class="heading-6" tabindex="-1">' + c.name + '</h3><p class="caption-2 muted">' + c.age + " when frozen · Day " + c.day + "</p></div>" +
      '<span class="badge ' + p[1] + '">' + p[0] + "</span></header>" + sla +
      '<section class="cs-block"><p class="caption-3 eyebrow">Why This Reached You</p><p class="body-6">' + c.why + "</p></section>" +
      '<section class="cs-block"><p class="caption-3 eyebrow">What You Already Know</p><ul class="cs-shared">' + c.shared.map(function (x) { return "<li>" + I("check") + "<span>" + x + "</span></li>"; }).join("") + "</ul></section>" +
      '<section class="cs-block"><p class="caption-3 eyebrow">Conversation So Far</p>' + tx + "</section>" +
      '<section class="cs-block"><p class="caption-3 eyebrow">Suggested Next Step</p><p class="body-6">' + c.next + "</p></section>" +
      '<section class="cs-block cs-actions">' + actions + "</section></article>";
  }
  function dis2(c, s) { return c.live && c.reason === "identity" && s.human && !s.human.video; }

  function consoleHTML(s) {
    var cases = allCases(s);
    var open = cases.filter(function (c) { return c.status !== "resolved"; }).sort(function (a, b) { return a.prio - b.prio; });
    var closed = cases.filter(function (c) { return c.status === "resolved"; });
    var sel = cases.filter(function (c) { return c.id === s.selected; })[0];
    var log = s.log.slice(-5).reverse().map(function (l) { return "<li><span>" + l.t + "</span>" + esc(l.text) + "</li>"; }).join("");
    return '<div class="console">' +
      '<header class="cs-top"><div class="cs-brand"><span class="brand-mark" aria-hidden="true">' + I("sun-horizon") + '</span><div><p class="title-3">Arrival Console</p><p class="caption-2 muted">Lena Okoye · Support Team</p></div></div><span class="cs-online"><i aria-hidden="true"></i>Online</span></header>' +
      '<div class="cs-circles"><div><p class="caption-3 eyebrow">Circle Meeting Tonight</p><p class="title-3">2021 Circle, Hamburg</p><p class="caption-2 muted">18:00, Garden Room. Grace hosts.</p></div><div class="cs-faces" role="img" aria-label="Seven people plus Maya">' +
      A.CIRCLE.map(function (c) { return '<span class="ph-avatar sm av-' + c.id + '" aria-hidden="true">' + c.name[0] + "</span>"; }).join("") + (s.rsvp === "yes" || s.rsvp === "listen" ? '<span class="ph-avatar sm av-maya" aria-hidden="true">M</span>' : "") + "</div>" +
      '<p class="cs-circ-note">' + (s.rsvp === "yes" ? I("check") + "Maya is coming tonight" : s.rsvp === "listen" ? I("check") + "Maya is coming, just to listen" : s.posted ? I("chat-circle-dots") + "Maya said hello today" : I("info") + "Maya hasn't met her circle yet") + "</p></div>" +
      '<div class="cs-grid"><section class="cs-queue" aria-labelledby="cs-q-h"><h3 id="cs-q-h" class="title-3">Who Needs You <span class="badge">' + open.length + " Waiting</span></h3>" +
      '<ul class="cs-list">' + open.map(function (c) { return queueItem(c, s); }).join("") + "</ul>" +
      (closed.length ? '<p class="caption-3 eyebrow cs-closed-h">Looked After Today</p><ul class="cs-list">' + closed.map(function (c) { return queueItem(c, s); }).join("") + "</ul>" : "") +
      '<p class="caption-3 eyebrow cs-closed-h">What Just Happened</p><ol class="cs-log">' + (log || '<li><span>' + A.clock(s) + "</span>Waiting for activity.</li>") + "</ol></section>" +
      '<section class="cs-detail" aria-label="Case detail">' + detail(sel, s) + "</section></div></div>";
  }

  window.ARV.consoleHTML = consoleHTML;
  window.ARV.allCases = allCases;
})();
