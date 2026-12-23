"""Static QA for the Arrival showcase. Run from travel-to-the-future-showcase/: python3 -I qa/check.py"""
import os, re, sys, json
from html.parser import HTMLParser

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PAGES = ["index.html", "prototype.html", "docs.html"]
problems = []

def read(p):
    with open(os.path.join(ROOT, p), encoding="utf-8") as f:
        return f.read()

# 1. No em or en dashes in anything shipped.
for dp, _, files in os.walk(ROOT):
    if os.sep + "fonts" in dp:
        continue
    for fn in files:
        if fn.endswith((".html", ".js", ".css", ".md", ".py")):
            rel = os.path.relpath(os.path.join(dp, fn), ROOT)
            for n, line in enumerate(read(rel).splitlines(), 1):
                if "\u2014" in line or "\u2013" in line:
                    problems.append("dash: %s:%d" % (rel, n))

# 2. Icons referenced vs defined.
icons_js = read("assets/js/icons.js")
defined = set(json.loads(icons_js.split("window.TP_ICONS=", 1)[1].strip().rstrip(";")).keys())
used = set()
for p in PAGES:
    used |= set(re.findall(r'data-icon="([a-z0-9-]+)"', read(p)))
for js in [f for f in os.listdir(os.path.join(ROOT, "assets/js")) if f.endswith(".js")]:
    src = read("assets/js/" + js)
    used |= set(re.findall(r'\bI\("([a-z0-9-]+)"\)', src))
    used |= set(re.findall(r'tpIcon\("([a-z0-9-]+)"\)', src))
    used |= set(re.findall(r'icon: "([a-z0-9-]+)"', src))
for p in PAGES:
    used |= set(re.findall(r'data-icon-name="([a-z0-9-]+)"', read(p)))
for name in sorted(used - defined):
    problems.append("icon missing: %s" % name)

# 3. Ids, links, anchors, assets, alt text, visible hyphens in prose.
class P(HTMLParser):
    def __init__(self):
        super().__init__(); self.ids = []; self.hrefs = []; self.srcs = []; self.skip = 0; self.text = []
    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if "id" in a: self.ids.append(a["id"])
        if tag == "a" and "href" in a: self.hrefs.append(a["href"])
        if tag in ("script", "link") and (a.get("src") or a.get("href")):
            v = a.get("src") or a.get("href")
            if tag == "script" or a.get("rel") in ("stylesheet", "icon"): self.srcs.append(v)
        if tag == "img" and a.get("alt") is None: problems.append("img without alt")
        if tag in ("code", "script", "style", "kbd"): self.skip += 1
    def handle_endtag(self, tag):
        if tag in ("code", "script", "style", "kbd"): self.skip -= 1
    def handle_data(self, d):
        if not self.skip: self.text.append(d)

parsers = {}
for p in PAGES:
    pr = P(); pr.feed(read(p)); parsers[p] = pr
    for d in {i for i in pr.ids if pr.ids.count(i) > 1}:
        problems.append("duplicate id %s in %s" % (d, p))
    for s in pr.srcs:
        if not s.startswith("http") and not os.path.exists(os.path.join(ROOT, s)):
            problems.append("missing asset %s in %s" % (s, p))
    prose = re.sub(r"(?i)\b(check-ins?|one-to-one)\b", "", " ".join(pr.text))
    for m in re.finditer(r"[A-Za-z]-[A-Za-z]", prose):
        ctx = prose[max(0, m.start() - 20): m.end() + 20].replace("\n", " ")
        problems.append("hyphen in prose (%s): ...%s..." % (p, ctx.strip()))
    if "assets/js/site.js" not in read(p):
        problems.append("%s does not load site.js" % p)

for p in PAGES:
    for h in parsers[p].hrefs:
        if h.startswith(("http", "mailto:")):
            continue
        f, _, frag = h.partition("#")
        target = f or p
        if not os.path.exists(os.path.join(ROOT, target)):
            problems.append("broken link %s in %s" % (h, p)); continue
        if frag and target in parsers and frag not in parsers[target].ids and not frag.startswith(("step-", "slide-")):
            problems.append("missing anchor #%s in %s (from %s)" % (frag, target, p))

# 4. Fonts bundled.
for w in (400, 500, 600, 700):
    if not os.path.exists(os.path.join(ROOT, "assets/fonts/figtree-%d.woff2" % w)):
        problems.append("missing font weight %d" % w)

# 5. Banned fonts and icon sets.
css = "".join(read("assets/css/" + c) for c in os.listdir(os.path.join(ROOT, "assets/css")) if c.endswith(".css"))
for bad in ("Inter", "Roboto", "Arial", "Helvetica", "Open Sans", "Material"):
    if re.search(r"\b%s\b" % bad, css):
        problems.append("banned font or icon set in CSS: %s" % bad)
if re.search(r"font-weight:\s*(800|900)", css):
    problems.append("ultra bold weight in CSS")
if re.search(r"font-style:\s*italic", css):
    problems.append("italic in CSS")

# 6. Balanced braces in every stylesheet (a stray brace silently drops the next rule).
for c in [f for f in os.listdir(os.path.join(ROOT, "assets/css")) if f.endswith(".css")]:
    t = read("assets/css/" + c); depth = 0
    for ch in t:
        depth += (ch == "{") - (ch == "}")
        if depth < 0: problems.append("stray closing brace in %s" % c); break
    if depth > 0: problems.append("unclosed brace in %s" % c)

print("\n".join(problems) if problems else "PASS: no static problems found")
sys.exit(1 if problems else 0)
