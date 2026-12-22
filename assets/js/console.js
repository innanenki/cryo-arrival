/* Arrival console: what Lena sees when the guide hands a person over. Pure render from the shared state. */
(function () {
  "use strict";
  var A = window.ARV, I = A.I, esc = A.esc;

  var PRIO = { 1: ["P1 Distress", "rose"], 2: ["P2 Task Help", "amber"], 3: ["P3 Question", "cyan"] };

  var REASONS = {
    distress: { prio: 1, text: "Distress message in the guide",
      next: "Stay with her first. Don't fix tasks yet. Offer a call, then book the counsellor on site today.",
      quick: ["Hi Maya, I'm Lena. I'm here with you now.", "Can you tell me where you are right now?", "Would you like me to call you, so you can hear a voice?"],
      actions: [["call", "Call Maya Now", "secondary"], ["counsellor", "Book Counsellor Today", "secondary"], ["resolve", "Mark Safe, Check In Tomorrow", "primary"]] },
    identity: { prio: 2, text: "Identity check failed twice",
      next: "Do a short video check against her 2021 record, then confirm with the Returnee Office.",
      quick: ["Hi Maya, I'm Lena. This happens a lot after a long sleep.", "Can we do a short video call? It takes two minutes."],
      actions: [["video", "Start Video Check", "secondary"], ["confirm", "Confirm Identity", "primary"]] },
    medical: { prio: 3, text: "Asked for a nurse",
      next: "Medical questions never stay with the guide. Pass to the nurse on duty with her medicine list.",
      quick: ["Hi Maya, I'm passing this to our nurse, Jonas. He'll call you within the hour."],
      actions: [["nurse", "Pass To Nurse On Duty", "primary"]] },
    people: { prio: 3, text: "Wants a person for family contact",
      next: "Offer an in person visit so someone sits with her while she reads Sara's letter.",
      quick: ["Hi Maya, I'd be glad to be there. Would tomorrow at 11:00 work?"],
      actions: [["visit", "Book An In Person Visit", "primary"]] },
    task: { prio: 2, text: "Asked for a person",
      next: "Ask what she was trying to do. If a task failed, finish it together.",
      quick: ["Hi Maya, I'm Lena. What can I help with?"],
      actions: [["resolve", "Mark Resolved", "primary"]] }
  };

  function why(s) {
    var h = s.human, r = h.reason;
    if (h.whyText) return h.whyText;
    if (r === "distress") return "Maya wrote “" + esc(h.trigger || "I want to go back") + "”. The guide stopped answering and handed her over. Every distress case goes to a person.";
    if (r === "identity") {
      if (h.via === "questions") return "Maya's answers to two record questions didn't match. She tried twice.";
      if (h.via === "pick") return "Face matched, but Maya picked two items that aren't on her record. A second miss always goes to a person.";
      if (h.via === "face") return "Face match came back unclear twice (62 and 58 percent, needs 90). Normal after long stasis.";
      return "Maya chose to verify with a person instead of the app check.";
    }
    if (r === "medical") return "Maya asked for a nurse. Medical questions always go to a person.";
    if (r === "people") return "Maya asked for a person while she looks at family contacts and a letter from her sister.";
    return "Maya tapped a button to reach a person.";
  }

  function mayaCase(s) {
    var h = s.human; if (!h) return null;
    var R = REASONS[h.reason] || REASONS.task;
    var done = A.doneCount(s);
    return { id: "c-maya", name: "Maya Lindqvist", age: 34, day: 1, prio: R.prio, reason: h.reason, reasonText: R.text, waited: s.clock - h.at, status: h.status, live: true,
      why: why(s), next: R.next, quick: R.quick, actions: R.actions,
      shared: ["2021 record, frozen 3 June 2021", h.reason === "identity" ? "Today's two identity tries, with scores" : "Identity: " + (s.tasks.identity === "done" ? "confirmed today" : "not yet confirmed"), "Checklist: " + done + " of 5 done", "Voice on, text size " + s.size, "Guide conversation, " + s.chat.filter(function (m) { return m.from !== "system"; }).length + " messages"] };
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
      '<span class="cs-item-top"><b>' + c.name + '</b><span class="badge ' + (c.status === "resolved" ? "lime" : p[1]) + '">' + (c.status === "resolved" ? "Resolved" : p[0]) + "</span></span>" +
      '<span class="cs-item-sub">Day ' + c.day + " · " + c.reasonText + "</span>" +
      '<span class="cs-item-sub">' + (c.status === "resolved" ? "Closed" : (c.status === "joined" ? "With you · " : "Waiting ") + A.tmr(s, s.clock - waited)) + "</span></button></li>";
  }

  function detail(c, s) {
    if (!c) return '<div class="cs-empty">' + I("headset") + "<p>Pick a case from the queue.</p></div>";
    var p = PRIO[c.prio];
    var waited = c.live ? c.waited : c.waited + s.clock;
    var sla = c.prio === 1 ? '<span class="cs-sla' + (waited > 240 ? " late" : "") + '">' + I("timer") + "Waiting " + A.tmr(s, s.clock - waited) + " · target under 5:00</span>" : '<span class="cs-sla">' + I("clock") + "Waiting " + A.tmr(s, s.clock - waited) + "</span>";
    var transcript = c.live ? s.chat.filter(function (m) { return m.from !== "system"; }).slice(-6).map(function (m) { return [m.from, m.text]; }) : c.transcript;
    var tx = transcript.length ? '<ol class="cs-tx">' + transcript.map(function (m) {
      return '<li class="from-' + m[0] + '"><span class="cs-who">' + { me: c.name.split(" ")[0], guide: "Guide", lena: "You" }[m[0]] + "</span>" + esc(m[1]) + "</li>";
    }).join("") + "</ol>" : '<p class="caption-2 muted">No guide conversation. She came from a task screen.</p>';

    var actions;
    if (c.status === "resolved") {
      actions = '<div class="cs-note ok">' + I("check-circle") + "<span>Resolved. " + esc(c.outcome || "Case closed.") + "</span></div>";
    } else if (c.live && c.status === "waiting") {
      actions = '<button type="button" class="btn btn-primary button-md" data-act="cs-take">' + I("headset") + "Take This Case</button>";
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
      '<header class="cs-case-head"><span class="cs-avatar">' + c.name.split(" ").map(function (w) { return w[0]; }).join("") + '</span><div><h3 id="cs-case-h" class="heading-6" tabindex="-1">' + c.name + '</h3><p class="caption-2 muted">' + c.age + " at freeze · Day " + c.day + " of 90</p></div>" +
      '<span class="badge ' + p[1] + '">' + p[0] + "</span></header>" + sla +
      '<section class="cs-block"><p class="caption-3 eyebrow">Why It Came To You</p><p class="body-6">' + c.why + "</p></section>" +
      '<section class="cs-block"><p class="caption-3 eyebrow">Already Shared With You</p><ul class="cs-shared">' + c.shared.map(function (x) { return "<li>" + I("check") + "<span>" + x + "</span></li>"; }).join("") + "</ul></section>" +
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
      '<header class="cs-top"><div class="cs-brand"><span class="brand-mark" aria-hidden="true">' + I("sun-horizon") + '</span><div><p class="title-3">Arrival Console</p><p class="caption-2 muted">Lena Okoye · Revival Support</p></div></div><span class="cs-online"><i aria-hidden="true"></i>Online</span></header>' +
      '<dl class="cs-stats"><div><dt>In 90 Day Window</dt><dd>1,240</dd></div><div><dt>Guide Resolved Today</dt><dd>71%</dd></div><div><dt>Distress To Human, p95</dt><dd>2:40</dd></div><div><dt>Agents Online</dt><dd>14</dd></div></dl>' +
      '<p class="caption-5 muted cs-ill">Illustrative numbers for a ramp week.</p>' +
      '<div class="cs-grid"><section class="cs-queue" aria-labelledby="cs-q-h"><h3 id="cs-q-h" class="title-3">Queue <span class="badge">' + open.length + " Open</span></h3>" +
      '<ul class="cs-list">' + open.map(function (c) { return queueItem(c, s); }).join("") + "</ul>" +
      (closed.length ? '<p class="caption-3 eyebrow cs-closed-h">Resolved Today</p><ul class="cs-list">' + closed.map(function (c) { return queueItem(c, s); }).join("") + "</ul>" : "") +
      '<p class="caption-3 eyebrow cs-closed-h">System Events</p><ol class="cs-log">' + (log || '<li><span>' + A.clock(s) + "</span>Waiting for activity.</li>") + "</ol></section>" +
      '<section class="cs-detail" aria-label="Case detail">' + detail(sel, s) + "</section></div></div>";
  }

  window.ARV.consoleHTML = consoleHTML;
  window.ARV.allCases = allCases;
})();
