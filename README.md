<<<<<<< HEAD
# cryo-arrival
A clickable showcase for the Product People PM case. 
=======
# Arrival, a Travel to the Future case showcase

A clickable showcase for the Product People PM case. Travel to the Future Cryonics, the year 2300 and every number are fictional, set by the case brief. Arrival is a task first companion for a revived person's first week, with an AI guide that hands every hard moment to a named person, so support can scale from 8 agents to hundreds of revivals a day.

## Pages

- `index.html`: the argument in brief: insight, three numbers, the three parts, FAQ.
- `walkthrough.html`: a 14 step scrollytelling tour with a travelling animated guide icon. Phone screens and console frames are drawn by the same render code as the prototype.
- `prototype.html`: Maya's phone and Lena's agent console side by side, sharing one live state. All five week one tasks, identity fail with handoff, distress in the guide, medical, legal and family handoffs. Scenario buttons, a Face Match Fails switch, and a mobile view switch.
- `docs.html`: overview, how to use it, screen by screen, flows, console, escalation rules, design decisions, WCAG 2.2 mapping, metrics, business case, alternatives, a dedicated Assumptions section (A1 to A13, one for one with deck slide 13, and P1 to P14 for the prototype), sources, QA log, help.


## Decisions agreed for this build (17 December 2026)

- Scope: all five tasks plus Lena's console.
- Identity: recognise, don't recall (face match, then the photo and trusted contact Maya chose in 2021), with recall questions and Verify With A Person as alternatives (WCAG 2.2, 3.3.8).
- Voice: shown visually (Voice On pill and captions), no audio.

## Run it

```
python3 -m http.server 4614 --directory travel-to-the-future-showcase
```

Then open `http://localhost:4614/`. There is a `travel-to-the-future-showcase` entry in `.claude/launch.json`. Local only: nothing is published.

## Design system

Dark mode first with a persisted light toggle (`arv-theme` in localStorage). Figtree bundled as woff2. Title case for headings and buttons, sentence case for body and descriptions. No em or en dashes, no hyphens in prose. Tailwind type, spacing and radius scales; Phosphor icons (MIT). Palette "dawn": sunrise orange on deep night, violet for people, rose for distress, lime for done. WCAG 2.2 AA: 4.5 to 1 contrast, 44 pixel targets (56 on the phone), visible and unobscured focus, live regions, consistent help, reduced motion support.

## QA

```
cd travel-to-the-future-showcase && python3 -I qa/check.py
```

Static checks: dashes, hyphens in prose, icons defined, duplicate ids, broken links and anchors, fonts, banned fonts, italics.

`qa/e2e.js` is a browser suite: load it on any page and run `await ARVQA.run()`. It checks title case (first line of each heading or button), dashes, computed contrast, target sizes, button names, one h1 per page and horizontal overflow. The docs QA Log lists every bug found per build stage, its priority and the fix.
>>>>>>> a72f705 (init cryo-arrival)
