"""Offline checks for the release 6.4 methods page and its fill (tool 0.2.18): pipeline/tool/fill_v64_methods.py fills a copy
of the page as written (fixtures/v64-methods.unfilled.html: web/v64-methods.html before the release's own fill) from a synthetic
release (P9's metadata pieces and P6's decision, in the shapes release_tools/v64_licences.py and growth_form_v64.py write them),
and every placeholder, number, text block, outcome and item lands; the page as committed is never written. Standard library only.
Usage: python3 pipeline/tool/test_fill_v64_methods.py"""
import copy
import json
import re
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import fill_v64_methods as F  # noqa: E402

PAGE = (HERE / 'fixtures' / 'v64-methods.unfilled.html').read_text(encoding='utf-8')
COMMITTED = (HERE.parents[1] / 'web' / 'v64-methods.html').read_text(encoding='utf-8')
FACTS = dict(register_records=392_671, live=356_967, removed=26_287, stump=8_563, dead=720, planting_site=134, held=68, planted_shown=58_262,
             pairs=45_213, june_unpaired=5_098, june_status_pairs=5_666, june_records=50_311, within_1m=32_297, within_5m=40_121,
             june_removed=4_990, june_stump=637, june_dead=39, link_linked_high=51_111, link_linked_medium=52_222, link_needs_review=163_333,
             link_tree_no_crown=5_444, link_no_tree_found=13_555, link_outside_coverage=30_666, link_position_unusable=277, link_held=209,
             link_paired_june=45_188, sim_high=0.98761, sim_high_medium=0.96543, audit_precision=0.93219, audit_decided=187,
             published_records=301_234, minted=212_345, counted=3_612_345, which_crown=171_234, council_removed=3_456, numbers_retired=0,
             numbers_merged=0, numbers_split=0, species_crowns=88_765, species_crowns_v63=23_119, nztr_trees=41, genus_conflicts=2_344, june_status_no_crown=3_308,
             june_status_on_crown=2_358, retrain_promoted=False, planted_trees=239_876, planting_held=False, protected_markers=3_570,
             protected_total=3_510, protected_left_out=60)
TEXTS = {'v64_changes': ['Release 6.4 adds 392,671 records; 45,213 pairs.', 'The tree total is 3,612,345.', '239,876 map markers show a planting date.'],
         'v64_unchanged': ['No map marker moves: 4,200,336 tree numbers stay.'],
         'v64_deferred': ['A refreshed register.'],
         'v64_limits': ['"Council record updated" is the date the Council last edited the record.']}
# P8's planting index (release_tools/derived_v64.py planting_index): the method text with the run's own numbers.
PLANTING = {'schema': 'alto.tree-planting/1', 'path': 'planting.json', 'shards': 1,
            'basis': {'aerial_photos': {'text': ('The year a tree first appears in the colour aerial photos of Auckland from 2000 on, less 3 to 5 years, '
                                                 'by the pair of photos (the usual gap between planting and first appearance on Council trees with recorded '
                                                 'planting dates). Checked on Council trees kept out of the fitting: of the 191 given a date, 88.5% are '
                                                 'within 5 years of the Council\'s planting date (mean absolute error 3.6 years). Other trees show no date.'),
                                        'line': 'Planted about {planted_about} (±5 years), from aerial photos'}}}
PROMOTED = {'outcome': 'promoted', 'method_id': 'growth_form_v64_R1_C1or_R1robust', 'wording': {'S1': 'pass', 'S2': 'not_assessable'},
            'benefit_headline': {'delta_nzd_y': 912_345.4, 'total_v63_nzd_y': 76_700_000.0, 'change_pct': 1.19}}
DECISION = {'outcome': 'fallback', 'method_id': 'growth_form_v6',
            'acceptance': {'A1': {'status': 'fail', 'candidate': 0.612, 'c0': 0.583, 'diff': 0.029, 'ci_lo': -0.011, 'ci_hi': 0.071},
                           'A2': {'status': 'pass', 'candidate': 0.91, 'c0': 0.9}, 'A3': {'status': 'pass', 'coarse_ba_single': {'candidate': 0.72, 'c0': 0.719},
                           'shown_accuracy': {'candidate': 0.94, 'c0': 0.943}, 'shown_share': {'candidate': 0.81, 'c0': 0.808}},
                           'A4': {'status': 'pass', 'candidate': 0.92, 'c0': 0.921},
                           'A5': {'status': 'not_assessable', 'crowns': 12}, 'A6': {'status': 'pending'}}}


def metadata(**over):
    return {'facts': {**FACTS, **over.pop('facts', {})}, **copy.deepcopy(TEXTS), 'pending': [], **over}


def text(html):
    return re.sub(r'\s+', ' ', re.sub(r'<[^>]+>', ' ', html.replace('&nbsp;', ' ')))


class Fill(unittest.TestCase):
    def test_the_page_waits_for_its_release(self):
        left = F.pending_in(PAGE)
        self.assertTrue(left, 'the page as written holds placeholders until the release is final')
        self.assertIn('texts v64_changes', left)
        self.assertIn('acceptance A6', left)

    def test_the_committed_page_has_the_same_placeholders(self):
        """The fill only fills: its keys are the ones the page was written with, whether or not the release has filled them yet."""
        names = lambda html: sorted(re.findall(r'data-(?:fact|texts|text|decision|acceptance|when|unless)="[a-z0-9_A]+"', html))
        self.assertEqual(names(COMMITTED), names(PAGE))

    def test_every_placeholder_is_filled_from_the_release(self):
        out, rep = F.fill(PAGE, metadata(), DECISION, PLANTING)
        self.assertEqual(rep['problems'], [])
        self.assertEqual(F.pending_in(out), [], 'no placeholder left')
        t = text(out)
        for s in ('51,111', '52,222', '163,333', '98.8%', '96.5%', '93.2%', '187', '88,765', '3,612,345', '212,345', '88,889'):
            self.assertIn(s, t)                                              # 88,889 = published_records - minted
        for block in TEXTS.values():                                         # the release text, placed whole
            for s in block:
                self.assertIn(F.html.escape(s, quote=False), out)
        nums = {n for b in TEXTS.values() for s in b for n in re.findall(r'\d[\d,.]*\d|\d', s)}
        self.assertTrue(all(n in t for n in nums), 'every number of the release text is on the page')
        self.assertIn('A retrain on the Council register’s species did not meet its pre-registered test', t)
        self.assertNotIn('met its pre-registered test. Crowns whose growth form changed', t, 'the promoted paragraph is removed')
        self.assertIn('Fail: 0.612 against C0 0.583; difference +0.029 (95% interval -0.011 to 0.071)', t)
        self.assertIn('Not assessable (12 crowns)', t)
        self.assertIn('Not run: the visual check follows only a pass of A1–A5', t)

    def test_a_promoted_retrain_keeps_its_own_paragraph_with_its_results(self):
        d = {**DECISION, **PROMOTED}
        out, rep = F.fill(PAGE, metadata(facts={'retrain_promoted': True}), d, PLANTING)
        self.assertEqual(rep['problems'], [])
        self.assertEqual(F.pending_in(out), [])
        t = text(F.unheld(out))
        self.assertIn('met its pre-registered test; the release uses method growth_form_v64_R1_C1or_R1robust .', t)
        self.assertIn('Crowns whose growth form changed have their benefit estimates recomputed with release 6.3’s rules, and the benefit '
                      'headline rises by 1.2% (NZ$912,345 a year) .', t)
        self.assertIn('The cabbage-tree check (palm-like shown precision 0.80 or more on 20 or more R-test crowns, and 0.80 or more out of fold) '
                      'passed, so palm and cabbage tree are shown as separate calls (“Likely palm (model)” and “Likely cabbage tree (model)”) .', t)
        self.assertIn('could not be assessed (too few crowns), so release 6’s tree-fern rule stays .', t)
        self.assertNotIn('did not meet its pre-registered test; release 6.4 keeps', t)
        # a fall, and no change
        for bh, words in (({'delta_nzd_y': -50_000, 'change_pct': -0.07}, 'the benefit headline falls by 0.1% (NZ$50,000 a year)'),
                          ({'delta_nzd_y': 0.2, 'change_pct': 0.0}, 'the benefit headline is unchanged')):
            o, _ = F.fill(PAGE, metadata(facts={'retrain_promoted': True}), {**d, 'benefit_headline': bh}, PLANTING)
            self.assertIn(words, text(o))
        # a promoted decision without its benefit headline leaves that result pending
        o, rep = F.fill(PAGE, metadata(facts={'retrain_promoted': True}), {k: v for k, v in d.items() if k != 'benefit_headline'}, PLANTING)
        self.assertIn('decision benefit_change', F.pending_in(o))

    def test_a_fill_can_be_redone_when_the_outcome_changes(self):
        """A paragraph whose condition is false is held, not deleted: a later fill with the other outcome brings it back, and
        the paragraph it replaces is held in turn. A reader (and the public build) never sees a held paragraph."""
        first, rep = F.fill(PAGE, metadata(), DECISION, PLANTING)
        self.assertEqual((rep['problems'], F.pending_in(first)), ([], []))
        self.assertIn('<!--fill-held', first)
        self.assertNotIn('met its pre-registered test;', text(F.unheld(first)))
        dropped = re.sub(r'<!--.*?-->', ' ', first, flags=re.S)                # what a parser that drops comments reads
        self.assertNotIn('met its pre-registered test;', text(dropped))
        second, rep = F.fill(first, metadata(facts={'retrain_promoted': True}), {**DECISION, **PROMOTED}, PLANTING)
        self.assertEqual((rep['problems'], F.pending_in(second)), ([], []))
        t = text(F.unheld(second))
        self.assertIn('met its pre-registered test; the release uses method growth_form_v64_R1_C1or_R1robust .', t)
        self.assertNotIn('did not meet its pre-registered test', t)
        third, rep = F.fill(second, metadata(), DECISION, PLANTING)
        self.assertEqual(F.unheld(third), F.unheld(first), 'back to the first outcome, word for word')
        self.assertEqual(third.count('<!--fill-held'), 1, 'one paragraph held at a time')

    def test_the_planting_dates_can_be_held(self):
        """Tim, 1 Nov 2026: held for release 6.5. The section and its contents line go together, the page needs no method, and a later
        fill brings both back."""
        out, rep = F.fill(PAGE, metadata(facts={'planting_held': True}), DECISION, None)
        self.assertEqual((rep['problems'], F.pending_in(out)), ([], []))
        shown = F.unheld(out)
        self.assertNotIn('planting-dates', shown)
        self.assertNotIn('Planted about', shown)
        self.assertIn('id="unchanged"', shown)
        self.assertIn('The headline protected count falls from 3,570 to 3,510 because 60 June register records between crowns are no longer in the '
                      'total; all 3,570 markers stay on the map.', text(shown).replace(' ,', ',').replace('  ', ' '))
        back, rep = F.fill(out, metadata(), DECISION, PLANTING)
        self.assertEqual((rep['problems'], F.pending_in(back)), ([], []))
        self.assertIn('<section data-unless="planting_held" id="planting-dates">', back)
        self.assertIn('<a href="#planting-dates">', F.unheld(back))

    def test_the_planting_method_is_the_release_s_own_text(self):
        out, rep = F.fill(PAGE, metadata(), DECISION, PLANTING)
        t = text(out)
        self.assertIn('The method, as the release’s planting-date file states it with the run’s own numbers: The year a tree first appears in '
                      'the colour aerial photos of Auckland from 2000 on, less 3 to 5 years, by the pair of photos', t)
        self.assertIn('of the 191 given a date, 88.5% are within 5 years', t)
        self.assertNotIn('less 4 years', t)
        _, rep = F.fill(PAGE, metadata(), DECISION, None)
        self.assertIn('text planting_method', rep['pending'])
        bad = {'basis': {'aerial_photos': {'text': 'A model dated 240,895 trees.'}}}
        _, rep = F.fill(PAGE, metadata(), DECISION, bad)
        self.assertTrue(any(p.startswith('planting_method: a count of "trees"') for p in rep['problems']))

    def test_a_refill_takes_newer_numbers(self):
        out, _ = F.fill(PAGE, metadata(), DECISION, PLANTING)
        again, rep = F.fill(out, metadata(facts={'counted': 3_600_001}), DECISION, PLANTING)
        self.assertIn('3,600,001', text(again))
        self.assertNotIn('3,612,345', text(again).replace('The tree total is 3,612,345.', ''))
        self.assertEqual(F.pending_in(again), [])

    def test_missing_facts_stay_pending(self):
        md = metadata()
        del md['facts']['sim_high']
        md.pop('v64_limits')
        out, rep = F.fill(PAGE, md, None)
        self.assertIn('fact sim_high', rep['pending'])
        self.assertIn('texts v64_limits', rep['pending'])
        self.assertIn('acceptance A1', rep['pending'])
        self.assertIn('fact sim_high', F.pending_in(out))

    def test_texts_that_break_the_glossary_are_refused(self):
        md = metadata()
        md['v64_changes'] = ['240,895 trees show "Planted about YEAR (±5 years), from aerial photos".']
        out, rep = F.fill(PAGE, md, DECISION, PLANTING)
        self.assertTrue(any('a count of "trees"' in p for p in rep['problems']))
        self.assertIn('texts v64_changes', F.pending_in(out), 'the block is left as it was')
        md['v64_changes'] = ['Labelled by AI.']
        self.assertTrue(any('banned wording' in p for p in F.fill(PAGE, md, DECISION, PLANTING)[1]['problems']))

    def test_only_a_final_decision_is_read(self):
        _, rep = F.fill(PAGE, metadata(), {**DECISION, 'outcome': 'provisional_pass'})
        self.assertTrue(any('provisional_pass' in p for p in rep['problems']))
        _, rep = F.fill(PAGE, metadata(facts={'retrain_promoted': True}), DECISION)
        self.assertTrue(any('disagree' in p for p in rep['problems']))

    def test_the_command(self):
        with tempfile.TemporaryDirectory() as tmp:
            t = Path(tmp)
            page, md, dec = t / 'v64-methods.html', t / 'metadata_v64.json', t / 'decision_v64.json'
            page.write_text(PAGE, encoding='utf-8')
            md.write_text(json.dumps(metadata(pending=[{'text': 'maxima', 'missing': ['maxima_boards']}])))
            dec.write_text(json.dumps(DECISION))
            run = lambda *a: subprocess.run([sys.executable, '-I', str(HERE / 'fill_v64_methods.py'), '--page', str(page), *a], capture_output=True, text=True)
            pl = t / 'index.json'
            pl.write_text(json.dumps(PLANTING))
            r = run('--metadata', str(md), '--decision', str(dec), '--planting', str(pl))
            self.assertEqual(r.returncode, 3, 'P9 texts still pending: refused')
            self.assertEqual(page.read_text(encoding='utf-8'), PAGE, 'nothing written')
            md.write_text(json.dumps(metadata()))
            self.assertEqual(run('--metadata', str(md), '--decision', str(dec)).returncode, 0)
            self.assertEqual(json.loads(run('--check').stdout)['pending'], ['text planting_method'], 'the planting method waits for P8')
            self.assertEqual(run('--metadata', str(md), '--decision', str(dec), '--planting', str(pl)).returncode, 0)
            self.assertEqual(run('--check').returncode, 0)
            self.assertEqual(json.loads(run('--check').stdout)['pending'], [])
            page.write_text(PAGE, encoding='utf-8')
            self.assertEqual(run('--check').returncode, 1)


class Build(unittest.TestCase):
    """build_web_beta.py: release 6.4's planting dates (one file by tree number) sharded as the tree page reads them, and a
    public build refuses a methods page with numbers to fill."""
    def test_planting_dates_are_sharded_by_tree_number(self):
        sys.path.insert(0, str(HERE))
        import build_web_beta as B
        with tempfile.TemporaryDirectory() as tmp:
            d = Path(tmp) / 'metro-2026.10.19-pointcloud-v6.4'
            (d / 'planting_v1').mkdir(parents=True)
            trees = {'TADY8HB7': {'planted_about': 2012, 'first_seen': 2015, 'absent_in': 2010}, 'T3GH0GQC': [2009, 2010, 2004]}
            (d / 'planting_v1' / 'planting_dates.json').write_text(json.dumps({'schema': 'alto.tree-planting/1', 'release': d.name, 'trees': trees}))
            products = {'tree_planting': 'planting_v1/planting_dates.json'}
            got = B.split_by_number(d, products, 'tree_planting')
            self.assertEqual((got['trees'], got['shards'], got['shards_with_trees']), (2, 256, 2))
            self.assertEqual(products['tree_planting'], 'planting_v1/planting_dates_by_number/index.json')
            idx = json.loads((d / products['tree_planting']).read_text())
            self.assertEqual((idx['shards'], idx['path'], idx['release'], idx['trees']), (256, '{shard}.json', d.name, 2))
            # The shard of each number is FNV-1a 32 mod 256 in hex, as tree-record.js reads it (fnvShard).
            js = ("const R=require(process.argv[1]);process.stdout.write(JSON.stringify(['TADY8HB7','T3GH0GQC'].map(n=>R.fnvShard(n,256))))")
            web = HERE.parents[1] / 'web'
            r = subprocess.run(['node', '-e', f'globalThis.window=globalThis;require(process.argv[1]+"/alto-format.js");{js}', str(web / 'tree-record.js')],
                               capture_output=True, text=True)
            if r.returncode == 0:
                for n, shard in zip(['TADY8HB7', 'T3GH0GQC'], json.loads(r.stdout)):
                    self.assertEqual(json.loads((d / 'planting_v1/planting_dates_by_number' / f'{shard}.json').read_text())[n], trees[n])
            self.assertIsNone(B.split_by_number(d, products, 'tree_planting'), 'an index is left as it is')
            self.assertIsNone(B.split_by_number(d, {}, 'tree_planting'))
            self.assertTrue((d / 'planting_v1' / 'planting_dates.json').exists(), 'the file itself stays')

    def test_public_build_refuses_numbers_to_fill(self):
        self.assertTrue(re.search(r'\sdata-pending[\s>=]', PAGE))
        import build_web_beta as B
        self.assertTrue(B.PENDING_PLACEHOLDER.search(PAGE))
        out, _ = F.fill(PAGE, metadata(), DECISION, PLANTING)
        self.assertTrue(B.PENDING_PLACEHOLDER.search(out), 'the held paragraph keeps its placeholders')
        self.assertIsNone(B.PENDING_PLACEHOLDER.search(B.HELD_PARAGRAPH.sub('', out)), 'a filled page passes: held paragraphs are left out')
        self.assertEqual(B.HELD_PARAGRAPH.pattern, F.HELD.pattern, 'the build and the fill read held paragraphs alike')

    def test_a_preview_build_cannot_be_published(self):
        """--allow-pending-methods: tool-build.json says what is pending and that the build is not for upload, and no
        MANIFEST.sha256 is written (publish_tool_vm.py reads it before it sends anything)."""
        with tempfile.TemporaryDirectory() as tmp:
            out = Path(tmp) / 'b'
            r = subprocess.run([sys.executable, str(HERE / 'build_web_beta.py'), '--out', str(out), '--version', '0.0.0-test', '--public',
                                '--site-root', '.', '--allow-pending-methods'], capture_output=True, text=True)
            self.assertEqual(r.returncode, 0, r.stderr[-800:])
            meta = json.loads((out / 'tool-build.json').read_text())
            left = len(F.pending_in(COMMITTED))
            # Tool 0.2.19: release 6.5's page (fill_v65_methods.py) is pending until its release's outputs are final, too.
            left65 = len(F.pending_in((HERE.parents[1] / 'web' / 'v65-methods.html').read_text(encoding='utf-8')))
            if left or left65:
                self.assertFalse(meta['preview']['upload'])
                self.assertEqual(meta['preview']['methods_pending'].get('v64-methods.html', 0), left)
                self.assertEqual(meta['preview']['methods_pending'].get('v65-methods.html', 0), left65)
                left = left + left65
            else:
                self.assertNotIn('preview', meta, 'a filled page has nothing to mark')
            self.assertEqual((out / 'MANIFEST.sha256').exists(), not left)
            self.assertEqual((out / 'PREVIEW-NOT-FOR-UPLOAD.txt').exists(), bool(left))


if __name__ == '__main__':
    unittest.main()
