#!/usr/bin/env python3
"""Fill the release 6.5 methods page (web/v65-methods.html) with the release's measured numbers, texts and unit outcomes.

The page is written ahead of the data (tool 0.2.19 goes live on release 6.4's data first). It uses the placeholders of
fill_v64_methods.py, whose fill it reuses unchanged:

  <span data-fact="KEY" data-format="n|pct|code|raw" data-pending>…</span>   a fact of the release metadata (FACTS below)
  <ul data-texts="v65_changes" data-pending>…</ul>                          v65_changes, v65_unchanged, v65_deferred, v65_limits
  <section data-when="dbh_public" data-pending id="…">…</section>           kept when the unit ships public, held when not
  <p data-unless="species_public" data-pending>…</p>                        kept when the unit is not public

The unit switches (UNITS) say which of the release's undecided units ship public; they come from the release's layer
outcomes (AKL_trees release_tools/tool_v65.py reads gates/layer_outcomes_v65.json and passes them with --units). A section
whose unit does not ship is held in a comment (<!--fill-held ...-->), and the public build leaves it out; its deferred line
is the release's own (v65_deferred). The numbers and texts come from the release metadata (--metadata, the licences stage's
metadata_v65.json: `facts` and the v65_* text blocks), never typed here. A text that breaks the methods pages' glossary
(a count of "trees", "AI", "by hand", "laser survey") is refused and named. Conditions are applied twice, so a condition
inside a kept section is filled too.

  python3 pipeline/tool/fill_v65_methods.py --metadata $W/licences/metadata_v65.json --units units.json [--out page.html]
  python3 pipeline/tool/fill_v65_methods.py --check            # exit 1 while any placeholder is pending
"""
import argparse
import html
import json
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import fill_v64_methods as F64  # noqa: E402

REPO = Path(__file__).resolve().parents[2]
PAGE = REPO / 'web' / 'v65-methods.html'
TEXT_BLOCKS = ('v65_changes', 'v65_unchanged', 'v65_deferred', 'v65_limits')
# The unit switches the page's conditions read, each from one or more outcome units (all must be public), and the
# fact names the page's numbers read (the licences stage's metadata_v65.json `facts`). The last three are the counts of
# Tim's approved sentences M1 and M2 (AKL_trees docs/v65/PUBLIC_SENTENCES_v65.md, his yes of 17 Nov 2026).
UNITS = {'dbh_public': ('dbh_v65.public_genus', 'dbh_v65.genus_withheld'), 'height_public': ('height_v65',),
         'sm1_public': ('sm1.display',), 'species_public': ('species_v65.precedence',), 'hb_public': ('height_evidence',)}
FACTS = ('dataset_version', 'link_verified', 'link_v64_kept', 'link_council_point', 'corrections_applied', 'ts_visits', 'ts_labels',
         'dbh_method_id', 'dbh_interval_coverage', 'dbh_flagged', 'height_method_id', 'height_corrected', 'hb_flagged',
         'sm1_threshold', 'sm1_precision', 'sm1_shown', 'provenance_fields', 'd6_trees', 'hb_candidates', 'hb_flagged_trees')
pending_in = F64.pending_in
unheld = F64.unheld
# Tim's approved P5 and P6 (PUBLIC_SENTENCES_v65.md, his yes of 17 Nov 2026) count trees in five or more figures, which
# fill_v64_methods.GLOSSARY refuses. Where the glossary and an approved sentence conflict the approved sentence wins (AKL_trees
# gate owner, 28 Nov 2026), so exactly these two texts, word for word with their count in figures, are exempt; every other
# text, and any other wording of these two, is checked as before.
COUNT = r'\d{1,3}(?:,\d{3})*'
SCANS = 'Auckland Council 2025 street-tree scans'
APPROVED_TEXTS = (
    ('P5', re.compile(r'Trunk diameters of ' + COUNT + r' trees come from a model trained on the ' + re.escape(SCANS)
                      + r' \(credited to Auckland Council\)\.')),
    ('P6', re.compile(r'Listed heights of ' + COUNT + r' trees carry a correction fitted on the ' + re.escape(SCANS)
                      + r'; the raw height stays in the data\.')),
)


# M2's first count as Tim approved it (AKL_trees docs/v65/PUBLIC_SENTENCES_v65.md M2, his yes of 17 Nov 2026: "picked out 171
# trees"). The page fills it from hb_candidates, so another measured count is refused, never filled into his words
# (gate owner, 28 Nov 2026).
APPROVED_COUNTS = {'hb_candidates': (171, 'hb_public', 'M2')}


def approved_count_problems(facts):
    """A fact whose value is fixed by an approved sentence (APPROVED_COUNTS) and differs, while its section is not held."""
    out = []
    for k, (want, switch, sid) in APPROVED_COUNTS.items():
        v = facts.get(k)
        if v is not None and facts.get(switch) is not False and v != want:
            out.append(f'fact {k} is {v}, not the {want} of the approved sentence {sid}: refused (a new count needs a new yes)')
    return out


def approved_id(text):
    """The id of the approved sentence a text is, word for word ('P5', 'P6'), else None."""
    t = text.strip() if isinstance(text, str) else None
    return next((i for i, rx in APPROVED_TEXTS if t is not None and rx.fullmatch(t)), None)


def _set_aside(md):
    """-> (metadata whose approved texts are stand-ins the glossary passes, {stand-in: the text})."""
    out, held = dict(md), {}
    for name in TEXT_BLOCKS:
        texts = md.get(name)
        if not isinstance(texts, list):
            continue
        new = []
        for t in texts:
            if approved_id(t):
                k = f'approvedtext{len(held)}x'
                held[k] = t
                new.append(k)
            else:
                new.append(t)
        out[name] = new
    return out, held


def fill(page, metadata=None, units=None):
    """-> (page, report). units: {switch: bool} for UNITS' switches (a switch left out stays pending)."""
    md = dict(metadata or {})
    facts = dict(md.get('facts') or {})
    bad = sorted(set(units or {}) - set(UNITS))
    for k, v in (units or {}).items():
        if k in UNITS:
            facts[k] = bool(v)
    md['facts'] = facts
    md, held = _set_aside(md)
    page, rep = F64.fill(page, md)
    page, rep2 = F64.fill(page, md)            # a condition inside a section kept by the first pass
    for k, t in held.items():                  # each stand-in is one whole list item; the fill escapes texts this way
        page = page.replace(f'<li>{k}</li>', f'<li>{html.escape(t.strip(), quote=False)}</li>')
    rep2['problems'] = rep['problems'] + [p for p in rep2['problems'] if p not in rep['problems']]
    rep2['problems'] += [f'unit switch {k!r} is not one of {sorted(UNITS)}' for k in bad]
    rep2['problems'] += approved_count_problems(facts)
    rep2['filled'] = {k: max(rep['filled'].get(k, 0), rep2['filled'].get(k, 0)) for k in rep['filled']}
    rep2['pending'] = pending_in(page)
    rep2['approved_texts'] = sorted({approved_id(t) for t in held.values()})
    return page, rep2


def facts_used(page):
    """The fact names the page reads (for the licences stage's check that it gathers each)."""
    import re
    return sorted(set(re.findall(r'data-fact="([a-z0-9_]+)"', page)))


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__.split('\n')[0])
    ap.add_argument('--page', default=str(PAGE))
    ap.add_argument('--metadata', help='<work>/licences/metadata_v65.json (the licences stage)')
    ap.add_argument('--units', help='a JSON file {switch: true|false} for ' + ', '.join(UNITS))
    ap.add_argument('--out', help='write here (default: the page itself)')
    ap.add_argument('--allow-pending', action='store_true', help='fill what is there even while the metadata lists pending texts (a preview)')
    ap.add_argument('--check', action='store_true', help='report the placeholders still pending; exit 1 if any')
    a = ap.parse_args(argv)
    page = Path(a.page).read_text(encoding='utf-8')
    if a.check:
        left = pending_in(page)
        print(json.dumps({'page': a.page, 'pending': left}, indent=1))
        return 1 if left else 0
    md = json.loads(Path(a.metadata).read_text(encoding='utf-8')) if a.metadata else None
    units = json.loads(Path(a.units).read_text(encoding='utf-8')) if a.units else None
    if md and md.get('pending') and not a.allow_pending:
        print(json.dumps({'refused': 'the release metadata still lists pending texts (not final)', 'pending': md['pending']}, indent=1))
        return 3
    out, rep = fill(page, md, units)
    if rep['problems']:
        print(json.dumps({'refused': 'texts or inputs the page cannot take', **rep}, indent=1, ensure_ascii=False))
        return 3
    if rep['pending'] and not a.allow_pending:
        print(json.dumps({'refused': 'placeholders still pending (pass --allow-pending for a preview)', **rep}, indent=1, ensure_ascii=False))
        return 3
    Path(a.out or a.page).write_text(out, encoding='utf-8')
    print(json.dumps({'page': str(a.out or a.page), **rep}, indent=1, ensure_ascii=False))
    return 0


if __name__ == '__main__':
    sys.exit(main())
