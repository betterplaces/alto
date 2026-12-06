"""Offline checks for the release 6.5 methods page and its fill (tool 0.2.19): pipeline/tool/fill_v65_methods.py fills a copy
of the page as written (fixtures/v65-methods.unfilled.html: web/v65-methods.html before the release's own fill) from a synthetic
release (the licences stage's metadata facts and texts, and the unit switches from the layer outcomes), in the case where every
undecided unit ships public and the case where none does; the page as committed is never written. Standard library only.
Usage: python3 pipeline/tool/test_fill_v65_methods.py"""
import hashlib
import re
import subprocess
import sys
import unittest
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import fill_v65_methods as F  # noqa: E402

PAGE = (HERE / 'fixtures' / 'v65-methods.unfilled.html').read_text(encoding='utf-8')
COMMITTED_PATH = HERE.parents[1] / 'web' / 'v65-methods.html'
# Invented numbers of a synthetic release (none is release 6.5's).
FACTS = dict(dataset_version='metro-2026.11.19-pointcloud-v6.5', link_verified=14_001, link_v64_kept=378_002, link_council_point=123,
             corrections_applied=2, ts_visits=57, ts_labels=9, dbh_method_id='dbh_v65_synthetic', dbh_interval_coverage=0.801, dbh_flagged=1_100_000,
             height_method_id='height_v65_synthetic', height_corrected=3_300_000, hb_flagged=4_321, sm1_threshold='0.92', sm1_precision=0.9234,
             sm1_shown=12_345, provenance_fields=490, d6_trees=7, hb_candidates=171, hb_flagged_trees=130)
# hb_candidates is the one fixed figure: Tim's approved M2 says 171 (fill_v65_methods.APPROVED_COUNTS).
TEXTS = {'v65_changes': ['Links confirmed by an independent check: 14,001 records.'], 'v65_unchanged': ['Every release 6.4 tree number continues.'],
         'v65_deferred': ['Planting dates estimated from aerial photographs: held for release 6.6.'], 'v65_limits': ['The estimates are not independently validated.']}
ALL = {k: True for k in F.UNITS}
NONE = {k: False for k in F.UNITS}


def md(facts=None, texts=None):
    return {'facts': dict(FACTS, **(facts or {})), **(TEXTS if texts is None else texts)}


def visible(page):
    t = F.unheld(page)
    t = re.sub(r'<head>[\s\S]*?</head>', ' ', t)
    return re.sub(r'\s+', ' ', re.sub(r'<[^>]+>', ' ', t).replace('&nbsp;', ' '))


class Page(unittest.TestCase):
    def test_the_fixture_is_the_page_as_written(self):
        self.assertEqual(PAGE, COMMITTED_PATH.read_text(encoding='utf-8'), 'refresh fixtures/v65-methods.unfilled.html when the page changes before its fill')

    def test_placeholders_name_known_facts_texts_and_switches(self):
        self.assertEqual(F.facts_used(PAGE), sorted(F.FACTS))
        self.assertEqual(re.findall(r'data-texts="([^"]+)"', PAGE), list(F.TEXT_BLOCKS))
        conds = sorted(set(re.findall(r'data-(?:when|unless)="([^"]+)"', PAGE)))
        self.assertEqual(conds, sorted(F.UNITS))
        self.assertEqual(re.findall(r'<section data-when="([a-z0-9_]+)" data-pending id="([a-z-]+)"', PAGE),
                         [('dbh_public', 'trunk-diameter'), ('height_public', 'height'), ('hb_public', 'height-structure'), ('sm1_public', 'genus-suggestion')])

    def test_wording(self):
        t = visible(PAGE)
        self.assertNotRegex(t, r'\bAI\b|artificial intelligence|\bby hand\b|laser survey')
        self.assertRegex(t, r'Greehill’s 2025 street-tree survey for Auckland Council')
        self.assertRegex(t, r'model \(machine learning\)')
        # D9: the release 6.5 estimate never sits in a sentence with 1.4 m; ALTO's own rule is said beside it.
        for s in re.split(r'(?<=[.;])\s+', t):
            if re.search(r'release 6\.5 estimate|the estimate', s):
                self.assertNotRegex(s, r'1\.4\s*m', s)
        self.assertIn('ALTO’s own rule, for KYTE and field measurements, is 1.4 m above the ground (on a slope, from mid-slope). No conversion is made between the two.', t)
        # HB4: the rule in plain words with its count.
        self.assertRegex(PAGE, r'the rule “structure” beside any earlier rule: <span data-fact="hb_flagged"')
        self.assertFalse(re.search(r'#[0-9a-f]{6}\b', re.sub(r'<head>[\s\S]*?</head>', '', PAGE), re.I), 'no colour literal')


class Fill(unittest.TestCase):
    def test_every_unit_public(self):
        out, rep = F.fill(PAGE, md(), ALL)
        self.assertEqual((rep['problems'], rep['pending']), ([], []))
        self.assertEqual(out.count('<!--fill-held'), 1, 'only the species paragraph for the other outcome is held')
        t = visible(out)
        for s in ('14,001 records', '378,002 records', '1,100,000 crowns are outside the range', '80.1% on the test trees', '4,321 crowns', '92.3% of its suggestions',
                  'Where sources name different species for a tree, a reviewer’s correction comes first'):
            self.assertIn(s, t)
        self.assertIn('<code>metro-2026.11.19-pointcloud-v6.5</code>', out)
        self.assertNotIn('Release 6.5 keeps release 6.4’s species order', t)

    def test_no_undecided_unit_public(self):
        out, rep = F.fill(PAGE, md(), NONE)
        self.assertEqual((rep['problems'], rep['pending']), ([], []))
        self.assertEqual(out.count('<!--fill-held'), 9, 'four sections, their four contents lines and one species paragraph held')
        shown = F.unheld(out)
        for anchor in ('trunk-diameter', 'height-structure', 'genus-suggestion'):
            self.assertNotIn(f'id="{anchor}"', shown)
            self.assertNotIn(f'href="#{anchor}"', shown)
        self.assertNotIn('id="height"', shown)
        self.assertIn('Release 6.5 keeps release 6.4’s species order', visible(out))
        self.assertIn('Planting dates estimated from aerial photographs: held for release 6.6.', visible(out))

    def test_a_later_fill_brings_held_sections_back(self):
        first, _ = F.fill(PAGE, md(), NONE)
        again, rep = F.fill(first, md(), ALL)
        direct, _ = F.fill(PAGE, md(), ALL)
        self.assertEqual(rep['pending'], [])
        self.assertEqual(F.unheld(again), F.unheld(direct))

    def test_pending_until_facts_and_switches_exist(self):
        out, rep = F.fill(PAGE, None, None)
        self.assertEqual(len(rep['pending']), len(F.pending_in(PAGE)))
        self.assertTrue(any(p.startswith('condition dbh_public') or p == 'when dbh_public' for p in rep['pending']))

    def test_approved_sentences_m1_and_m2_word_for_word(self):
        t = visible(F.fill(PAGE, md(), ALL)[0])
        self.assertIn("Trunk diameter (DBH): the release 6.5 estimate is shown for street trees (trees on road land) in the "
                      "Albert-Eden local board, where it was tested against Auckland Council's 2025 street-tree scans. Every other "
                      "tree shows the release 6.4 estimate. Outside Albert-Eden street trees only 7 trees have a recorded trunk "
                      "girth to test the estimate against, too few to say how well it does there.", t)
        self.assertIn("Heights resting on a structure. A rule on the 2024 laser data picked out 171 trees whose listed height may "
                      "come from a building or other structure rather than the tree; trees whose height was already marked not "
                      "plausible were not included. Each was reviewed by eye on its laser returns and the aerial photo, and 130 "
                      "were judged not to be the tree. Their heights are marked not plausible and left out of comparisons, "
                      "maxima, the property's tallest tree, estimates and totals; the listed height stays in the data.", t)
        self.assertEqual(visible(PAGE).count('by eye'), 1, 'by eye only in M2')
        none = visible(F.fill(PAGE, md(), NONE)[0])
        self.assertNotIn('Outside Albert-Eden street trees only', none)
        self.assertNotIn('Heights resting on a structure', none)

    def test_approved_p5_and_p6_pass_word_for_word_only(self):
        p5 = 'Trunk diameters of 22,235 trees come from a model trained on the Auckland Council 2025 street-tree scans (credited to Auckland Council).'
        p6 = 'Listed heights of 42,322 trees carry a correction fitted on the Auckland Council 2025 street-tree scans; the raw height stays in the data.'
        out, rep = F.fill(PAGE, md(texts={**TEXTS, 'v65_changes': [p5, p6, 'Two corrections.']}), ALL)
        self.assertEqual((rep['problems'], rep['approved_texts']), ([], ['P5', 'P6']))
        self.assertIn(f'<ul data-texts="v65_changes"><li>{p5}</li><li>{p6}</li><li>Two corrections.</li></ul>', out)
        self.assertNotIn('approvedtext', out)
        for bad in (p5.replace('come from', 'are from'), p6 + ' More.', '22,235 trees have a trunk diameter.'):
            _, rep = F.fill(PAGE, md(texts={**TEXTS, 'v65_changes': [bad]}), ALL)
            self.assertTrue(any('a count of "trees"' in p for p in rep['problems']), bad)

    def test_m2_count_is_the_approved_171(self):
        _, rep = F.fill(PAGE, md(facts={'hb_candidates': 170}), ALL)
        self.assertEqual(rep['problems'], ['fact hb_candidates is 170, not the 171 of the approved sentence M2: refused '
                                           '(a new count needs a new yes)'])
        self.assertEqual(F.fill(PAGE, md(facts={'hb_candidates': 170}), NONE)[1]['problems'], [], 'M2 held: no count shows')
        self.assertEqual(F.fill(PAGE, md(), ALL)[1]['problems'], [])

    def test_s_methods_sentence_word_for_word(self):
        s = ("A species named in Greehill's 2025 street-tree survey for Auckland Council is not shown until the Council gives "
             "its written permission.")
        for units in (ALL, NONE):
            self.assertEqual(visible(F.fill(PAGE, md(), units)[0]).count(s), 1)

    def test_p7_as_tim_worded_it_passes_the_fill(self):
        p7 = ('122,446 street and park trees with no recorded species show a genus suggestion, "Possibly <genus> (model)", from '
              'a model trained on the Auckland Council 2025 street-tree scans.')
        out, rep = F.fill(PAGE, md(texts={**TEXTS, 'v65_changes': [p7]}), ALL)
        self.assertEqual(rep['problems'], [])
        self.assertIn('122,446 street and park trees with no recorded species show a genus suggestion, "Possibly &lt;genus&gt; '
                      '(model)", from a model trained on the Auckland Council 2025 street-tree scans.', out)

    def test_refusals(self):
        _, rep = F.fill(PAGE, md(texts={**TEXTS, 'v65_changes': ['3,353,386 trees have a trunk diameter.']}), ALL)
        self.assertTrue(any('a count of "trees"' in p for p in rep['problems']))
        _, rep = F.fill(PAGE, md(texts={**TEXTS, 'v65_limits': ['An AI model.']}), ALL)
        self.assertTrue(any('banned wording' in p for p in rep['problems']))
        _, rep = F.fill(PAGE, md(), {**ALL, 'lean_public': True})
        self.assertTrue(any('lean_public' in p for p in rep['problems']))

    def test_cli_check_and_the_committed_page_untouched(self):
        before = hashlib.sha256(COMMITTED_PATH.read_bytes()).hexdigest()
        r = subprocess.run([sys.executable, '-I', str(HERE / 'fill_v65_methods.py'), '--check'], capture_output=True, text=True)
        self.assertEqual(r.returncode, 1 if F.pending_in(COMMITTED_PATH.read_text(encoding='utf-8')) else 0, r.stdout[-300:])
        self.assertEqual(hashlib.sha256(COMMITTED_PATH.read_bytes()).hexdigest(), before)


if __name__ == '__main__':
    unittest.main()
