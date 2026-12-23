# Arrival, version 2: a Travel to the Future case showcase

A clickable prototype for the PM case in `jobs/travel-to-the-future-case.md`. The company and the year 2300 come from the case brief; the people are invented. Arrival supports revived people in their first months. It's built on Maslow's pyramid and puts belonging first: people who woke up together support each other, and a person steps in when it gets hard.

## Pages

- `index.html`: the idea, the pyramid, the benefits, questions a CPO would ask.
- `prototype.html`: Maya's phone and Lena's console side by side, sharing one live state. Three scenarios: Happy Path, Error: Face Match Fails, Edge: Feeling Low.
- `docs.html`: how to use it, the pyramid, every screen, flows, when a person steps in, design decisions, accessibility, benefits, business case, metrics, assumptions A1 to A11 (same as deck slide 2), sources, QA log.

The deck is `jobs/travel-to-the-future-assets/arrival-deck-v2.pptx`.

## What changed from version 1

- Out: the guided tour, photo and contact verification, recall questions, everything about paying, everything about medicines, invented pilot numbers and console statistics.
- Kept: face match, health check, the letter from the past, the guide with handoffs to a person.
- New: the pyramid as home screen, a circle of fellow revived people, gatherings, a daily check-in, a quiet minute, Feel Valued, Purpose, an animated pod ride.

Version 1 is in `archive/travel-to-the-future-v1/`.

## Run it

```
python3 -m http.server 4614 --directory travel-to-the-future-showcase
```

Then open `http://localhost:4614/`. There is a `travel-to-the-future-showcase` entry in `.claude/launch.json`. Local only: nothing is published.

## Design system

Dark mode first with a light toggle. Figtree bundled as woff2. Title case for headings and buttons, sentence case for body text. No em or en dashes. Phosphor icons (MIT). WCAG 2.2 AA targets: 4.5 to 1 contrast, 44 pixel buttons on the phone, visible focus, live regions, a person reachable from every screen, reduced motion support.

## QA

- `python3 -I qa/check.py`: dashes, icons, ids, links, anchors, fonts.
- `qa/e2e.js`: load on any page and run `await ARVQA.run()`. Title case, contrast, target sizes, button names, overflow.
- `qa/frame.html?s=home&theme=light`: one phone screen at 400 by 806, for the deck images.
