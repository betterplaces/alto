#!/usr/bin/env python3
"""Fill the release 6.4 methods page (web/v64-methods.html) with the release's measured numbers and texts.

The page is written ahead of the data (tool 0.2.18 ships before release 6.4 goes live). Every number a phase measures is a
placeholder that names its fact, and the release's own lists are placeholders that name their text block:

  <span data-fact="KEY" data-format="n|pct|code|raw" data-pending>…</span>   a fact (P9's gather_facts names)
  <ul data-texts="v64_changes" data-pending>…</ul>                          v64_changes, v64_unchanged, v64_deferred, v64_limits
  <span data-text="planting_method" data-pending>…</span>                   a text one release output states (TEXT_SOURCES)
  <span data-decision="s1" data-pending>…</span>                            the growth-form decision's result (DECISION_KEYS)
  <p data-when="retrain_promoted" data-pending>…</p>                        kept when the fact is true, held when false
  <p data-unless="retrain_promoted" data-pending>…</p>                      kept when the fact is false, held when true
  <section data-unless="planting_held" data-pending id="…">…</section>      the same for a whole section, a <li> or a <span> with no span in it
  <td data-acceptance="A1" data-pending>…</td>                              the growth-form retrain's item A1-A6, from P6

The numbers and texts come from the release's own outputs, never typed here:
  --metadata  <work>/licences/metadata_v64.json (release_tools/v64_licences.py, P9): `facts` and the v64_* text blocks,
              which become release-metadata.json; its `pending` list must be empty (P9's texts final)
  --decision  <work>/growth_form/decision_v64.json (release_tools/growth_form_v64.py, P6): `outcome`, `acceptance`, and when
              promoted `method_id`, `wording` (S1, S2) and `benefit_headline`
  --planting  <the v6.4 tool derived folder>/planting_v1/index.json (release_tools/derived_v64.py, P8): the method text under
              basis.aerial_photos.text, with the run's own lags and test numbers (the text the tree page shows); left out while
              the dates are held (the metadata's fact planting_held: the section stays held, its method unfilled)
So every number of the release text (v64_changes, v64_unchanged, v64_limits, v64_deferred) is on the page, as
docs/v64_plan.md P10 requires: the texts are placed whole. A filled placeholder keeps its data-* attribute and loses
data-pending, so a page can be filled again from newer outputs. A paragraph whose condition is false is held in a comment
(<!--fill-held ...-->) with its placeholders as they were, and restored when a later fill finds its condition true; the
public build leaves held paragraphs out of the page it publishes. A text that breaks the methods pages' glossary (a count of
"trees", "map trees", "AI", "by hand", "laser survey") is refused and named: the release text is fixed at its source.

The public build (build_web_beta.py --public) refuses a methods page that still holds a placeholder (data-pending) outside a
held paragraph.

  python3 pipeline/tool/fill_v64_methods.py --metadata $W/licences/metadata_v64.json --decision $W/growth_form/decision_v64.json \
      --planting $D64/planting_v1/index.json
  python3 pipeline/tool/fill_v64_methods.py --check            # exit 1 while any placeholder is pending
"""
import argparse
import html
import json
import re
import sys
from pathlib import Path

REPO = Path(__file__).resolve().parents[2]
PAGE = REPO / 'web' / 'v64-methods.html'
TEXT_BLOCKS = ('v64_changes', 'v64_unchanged', 'v64_deferred', 'v64_limits')
# Facts the page derives from P9's facts (published October records on existing trees = published - new markers).
DERIVED = {'published_existing': lambda f: f['published_records'] - f['minted']}
PENDING = re.compile(r'\sdata-pending(?:="[^"]*")?')
SPAN = re.compile(r'<span data-fact="([a-z0-9_]+)" data-format="(n|pct|code|raw)"((?:\sdata-pending)?)>(.*?)</span>', re.S)
LIST = re.compile(r'<ul data-texts="([a-z0-9_]+)"((?:\sdata-pending)?)>(.*?)</ul>', re.S)
COND = re.compile(r'<(p|li|span|section) data-(when|unless)="([a-z0-9_]+)"((?:\sdata-pending)?)([^>]*)>(.*?)</\1>\n?', re.S)
CELL = re.compile(r'<td data-acceptance="(A[1-6])"((?:\sdata-pending)?)>(.*?)</td>', re.S)
TEXT = re.compile(r'<span data-text="([a-z0-9_]+)"((?:\sdata-pending)?)>(.*?)</span>', re.S)
DECIDED = re.compile(r'<span data-decision="([a-z0-9_]+)"((?:\sdata-pending)?)>(.*?)</span>', re.S)
# A paragraph whose condition is false, held for a later fill (never shown; the public build drops it).
HELD = re.compile(r'<!--fill-held\n(.*?)\n-->\n?', re.S)
# Texts the page takes whole from a release output other than P9's metadata: key -> (input, how to read it).
TEXT_SOURCES = {'planting_method': ('planting', lambda d: ((d.get('basis') or {}).get('aerial_photos') or {}).get('text'))}
DECISION_KEYS = ('method_id', 'benefit_change', 's1', 's2')
SUBGATE_WORDS = {
    's1': {'pass': 'passed, so palm and cabbage tree are shown as separate calls (“Likely palm (model)” and “Likely cabbage tree (model)”)',
           'fail': 'did not pass, so “Likely palm or cabbage tree (model)” stays',
           'not_assessable': 'could not be assessed (too few crowns), so “Likely palm or cabbage tree (model)” stays'},
    's2': {'pass': 'passed, so the retrained model’s tree-fern calls are used',
           'fail': 'did not pass, so release 6’s tree-fern rule stays',
           'not_assessable': 'could not be assessed (too few crowns), so release 6’s tree-fern rule stays'}}
# The methods pages' glossary (pipeline/tool/test_methods_pages.cjs): markers, crowns and tree numbers are counted in defined
# terms, never as trees; the public wording rules of docs/v64_plan.md 5.4.
GLOSSARY = [(re.compile(r'\b[\d,]{5,} trees\b', re.I), 'a count of "trees" (say map markers, crowns or tree numbers)'),
            (re.compile(r'\bmap trees\b|\bevery tree on the map\b', re.I), '"map trees"'),
            (re.compile(r'\bAI\b|artificial intelligence|\bby hand\b|\bby eye\b|human-labelled|hand-labelled', re.I), 'banned wording (plan 5.4)'),
            (re.compile(r'laser survey', re.I), '"laser survey" (say LiDAR survey)')]
STATUS_WORDS = {'pass': 'Pass', 'fail': 'Fail', 'not_assessable': 'Not assessable', 'pending': 'Not run'}


def number(v, fmt):
    if fmt == 'n':
        return f'{int(round(float(v))):,}'
    if fmt == 'pct':
        return f'{100 * float(v):.1f}%'
    if fmt == 'code':
        return f'<code>{html.escape(str(v), quote=False)}</code>'
    return html.escape(str(v), quote=False)


def f3(v):
    return '–' if v is None else f'{float(v):.3f}'


def acceptance_text(key, it):
    """One item of the retrain's rule as the page's result cell: the status, the candidate's value(s) against C0's."""
    if not isinstance(it, dict):
        return None
    st = STATUS_WORDS.get(it.get('status'), str(it.get('status') or '').replace('_', ' ').capitalize())
    if it.get('status') == 'pending':
        return f'{st}: the visual check follows only a pass of A1–A5' if key == 'A6' else st
    def pair(c, c0):
        return f'{f3(c)} against C0 {f3(c0)}'
    if key == 'A1' and 'candidate' in it:
        extra = f'; difference {float(it["diff"]):+.3f} (95% interval {f3(it.get("ci_lo"))} to {f3(it.get("ci_hi"))})' if it.get('diff') is not None else ''
        return f'{st}: {pair(it.get("candidate"), it.get("c0"))}{extra}'
    if key in ('A2', 'A4') and 'candidate' in it:
        return f'{st}: {pair(it.get("candidate"), it.get("c0"))}'
    if key == 'A3' and isinstance(it.get('coarse_ba_single'), dict):
        parts = [it.get(k) or {} for k in ('coarse_ba_single', 'shown_accuracy', 'shown_share')]
        return (f'{st}: {", ".join(f3(p.get("candidate")) for p in parts)} against C0 '
                f'{", ".join(f3(p.get("c0")) for p in parts)}')
    if key == 'A5' and 't2b_share' in it:
        return (f'{st}: shown share {f3(it.get("t2b_share"))} (T2b) and {f3(it.get("rtest_share"))} (R-test) against C0 '
                f'{f3(it.get("t2b_share_c0"))} and {f3(it.get("rtest_share_c0"))}; R-test precision {pair(it.get("rtest_precision"), it.get("rtest_precision_c0"))}')
    if key == 'A6' and 'precision' in it:
        return (f'{st}: {f3(it.get("precision"))} overall; {f3(it.get("isthmus_precision"))} on the isthmus and '
                f'{f3(it.get("outside_precision"))} outside it')
    if it.get('crowns') is not None:
        return f'{st} ({int(it["crowns"]):,} crowns)'
    return st


def glossary_problems(text):
    return [why for rx, why in GLOSSARY if rx.search(text)]


def decision_text(key, d):
    """One result of a promoted growth-form decision as the page words it (None while the decision does not give it)."""
    if not d or d.get('outcome') != 'promoted':
        return None
    if key == 'method_id':
        return f'<code>{html.escape(str(d["method_id"]), quote=False)}</code>' if d.get('method_id') else None
    if key in ('s1', 's2'):
        st = ((d.get('wording') or {}).get(key.upper()))
        words = SUBGATE_WORDS[key].get(st)
        return html.escape(words, quote=False) if words else None
    if key == 'benefit_change':
        bh = d.get('benefit_headline') or {}
        pct, delta = bh.get('change_pct'), bh.get('delta_nzd_y')
        if pct is None or delta is None:
            return None
        if round(float(pct), 1) == 0 and round(float(delta)) == 0:
            return 'the benefit headline is unchanged'
        way = 'rises' if float(delta) > 0 else 'falls'
        return f'the benefit headline {way} by {abs(float(pct)):.1f}% (NZ${abs(float(delta)):,.0f} a year)'
    return None


def outside_held(page, fn):
    """fn applied to the page outside held paragraphs (they keep their placeholders as they were)."""
    out, last = [], 0
    for m in HELD.finditer(page):
        out += [fn(page[last:m.start()]), m.group(0)]
        last = m.end()
    out.append(fn(page[last:]))
    return ''.join(out)


def unheld(page):
    """The page without its held paragraphs (what a reader sees; what the public build publishes)."""
    return HELD.sub('', page)


def fill(page, metadata=None, decision=None, planting=None):
    """-> (page, report). report: filled (counts), pending (what still waits), problems (refused texts)."""
    md = metadata or {}
    inputs = {'planting': planting}
    facts = dict(md.get('facts') or {})
    for k, fn in DERIVED.items():
        try:
            facts.setdefault(k, fn(facts))
        except (KeyError, TypeError):
            pass
    rep = {'filled': {'facts': 0, 'texts': 0, 'conditions': 0, 'acceptance': 0, 'decision': 0}, 'pending': [], 'problems': []}

    # Conditions first, on the page with every held paragraph restored: a paragraph whose condition is false is held (its
    # placeholders stay as they are), so a later fill with another outcome brings it back.
    page = HELD.sub(lambda m: m.group(1) + '\n', page)

    def cond(m):
        tag, kind, key, pend, attrs, inner = m.groups()
        if facts.get(key) is None:
            if pend:
                rep['pending'].append(f'condition {key}')
            return m.group(0)
        keep = bool(facts[key]) == (kind == 'when')
        rep['filled']['conditions'] += 1
        if keep:
            return f'<{tag} data-{kind}="{key}"{attrs}>{inner}</{tag}>\n'
        if '--' in inner:
            rep['problems'].append(f'condition {key}: the paragraph holds "--", which a held comment cannot')
            return m.group(0)
        return f'<!--fill-held\n<{tag} data-{kind}="{key}" data-pending{attrs}>{inner}</{tag}>\n-->\n'
    page = COND.sub(cond, page)

    def span(m):
        key, fmt, pend, inner = m.groups()
        if facts.get(key) is None:
            if pend:
                rep['pending'].append(f'fact {key}')
            return m.group(0)
        rep['filled']['facts'] += 1
        return f'<span data-fact="{key}" data-format="{fmt}">{number(facts[key], fmt)}</span>'
    page = outside_held(page, lambda t: SPAN.sub(span, t))

    def text(m):
        key, pend, inner = m.groups()
        src = TEXT_SOURCES.get(key)
        v = src[1](inputs[src[0]] or {}) if src and inputs.get(src[0]) else None
        if not isinstance(v, str) or not v.strip():
            if pend:
                rep['pending'].append(f'text {key}')
            return m.group(0)
        bad = glossary_problems(v)
        if bad:
            rep['problems'] += [f'{key}: {w}: "{v[:120]}"' for w in bad]
            return m.group(0)
        rep['filled']['texts'] += 1
        return f'<span data-text="{key}">{html.escape(v.strip(), quote=False)}</span>'
    page = outside_held(page, lambda t: TEXT.sub(text, t))

    def decided(m):
        key, pend, inner = m.groups()
        v = decision_text(key, decision) if key in DECISION_KEYS else None
        if v is None:
            if pend:
                rep['pending'].append(f'decision {key}')
            return m.group(0)
        rep['filled']['decision'] += 1
        return f'<span data-decision="{key}">{v}</span>'
    page = outside_held(page, lambda t: DECIDED.sub(decided, t))

    def block(m):
        name, pend, inner = m.groups()
        texts = md.get(name)
        if not isinstance(texts, list) or not texts or not all(isinstance(t, str) and t.strip() for t in texts):
            if pend:
                rep['pending'].append(f'texts {name}')
            return m.group(0)
        bad = [(t, w) for t in texts for w in glossary_problems(t)]
        if bad:
            rep['problems'] += [f'{name}: {w}: "{t[:120]}"' for t, w in bad]
            return m.group(0)
        rep['filled']['texts'] += 1
        items = ''.join(f'<li>{html.escape(t.strip(), quote=False)}</li>' for t in texts)
        return f'<ul data-texts="{name}">{items}</ul>'
    page = outside_held(page, lambda t: LIST.sub(block, t))

    acc = (decision or {}).get('acceptance') if (decision or {}).get('outcome') in ('promoted', 'fallback') else None

    def cell(m):
        key, pend, inner = m.groups()
        text = acceptance_text(key, (acc or {}).get(key)) if acc else None
        if text is None:
            if pend:
                rep['pending'].append(f'acceptance {key}')
            return m.group(0)
        rep['filled']['acceptance'] += 1
        return f'<td data-acceptance="{key}">{html.escape(text, quote=False)}</td>'
    page = outside_held(page, lambda t: CELL.sub(cell, t))
    if decision and decision.get('outcome') not in ('promoted', 'fallback'):
        rep['problems'].append(f'the growth-form decision is {decision.get("outcome")!r}: only a final promoted or fallback decision is read')
    if decision and facts.get('retrain_promoted') is not None and (decision.get('outcome') == 'promoted') != bool(facts['retrain_promoted']):
        rep['problems'].append('the growth-form decision and the release metadata disagree on the retrain\'s outcome')
    return page, rep


def pending_in(page):
    """Every placeholder still pending on a page (its data-* name) outside held paragraphs, for --check and the public build."""
    out = []
    for m in re.finditer(r'<(\w+)\s([^>]*\sdata-pending[^>]*)>', unheld(page)):
        a = re.search(r'data-(fact|texts|text|decision|when|unless|acceptance)="([^"]+)"', m.group(2))
        out.append(f'{a.group(1)} {a.group(2)}' if a else m.group(0)[:60])
    return out


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__.split('\n')[0])
    ap.add_argument('--page', default=str(PAGE))
    ap.add_argument('--metadata', help='<work>/licences/metadata_v64.json (P9)')
    ap.add_argument('--decision', help='<work>/growth_form/decision_v64.json (P6)')
    ap.add_argument('--planting', help='<the v6.4 tool derived folder>/planting_v1/index.json (P8)')
    ap.add_argument('--out', help='write here (default: the page itself)')
    ap.add_argument('--allow-pending', action='store_true', help='fill what is there even while P9 lists pending texts (a preview)')
    ap.add_argument('--check', action='store_true', help='report the placeholders still pending; exit 1 if any')
    a = ap.parse_args(argv)
    page = Path(a.page).read_text(encoding='utf-8')
    if a.check:
        left = pending_in(page)
        print(json.dumps({'page': a.page, 'pending': left}, indent=1))
        return 1 if left else 0
    md = json.loads(Path(a.metadata).read_text(encoding='utf-8')) if a.metadata else None
    dec = json.loads(Path(a.decision).read_text(encoding='utf-8')) if a.decision else None
    pl = json.loads(Path(a.planting).read_text(encoding='utf-8')) if a.planting else None
    if md and md.get('pending') and not a.allow_pending:
        print(json.dumps({'refused': 'the release metadata still lists pending texts (P9 not final)', 'pending': md['pending']}, indent=1))
        return 3
    out, rep = fill(page, md, dec, pl)
    if rep['problems']:
        print(json.dumps({'refused': 'texts or inputs the page cannot take', **rep}, indent=1, ensure_ascii=False))
        return 3
    Path(a.out or a.page).write_text(out, encoding='utf-8')
    rep['pending'] = pending_in(out)
    print(json.dumps({'page': str(a.out or a.page), **rep}, indent=1, ensure_ascii=False))
    return 0


if __name__ == '__main__':
    sys.exit(main())
