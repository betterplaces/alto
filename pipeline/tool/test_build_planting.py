"""Offline checks for tool 0.2.18's build of release 6.4's planting dates (build_web_beta.py split_by_number): the derived
product `planting` as release 6.4 writes it (release_tools/derived_v64.py, stage tool_derived: planting_v1/index.json with
`path` planting.json and `shards` 1 over one file of {tree number: entry}) is sharded by tree number as the tree page reads
per-tree products, every field of its index kept, the files it names left as they are; the draft layout (product
tree_planting naming the data file) still builds; and the tree page (web/tree-record.js, through node) reads a tree's date
from the built folder. A small synthetic folder in a temporary directory; nothing else is read.
Usage: python3 pipeline/tool/test_build_planting.py"""
import importlib.util
import json
import shutil
import subprocess
import tempfile
import unittest
from pathlib import Path

HERE = Path(__file__).resolve().parent
WEB = HERE.parents[1] / 'web'
spec = importlib.util.spec_from_file_location('build_web_beta', HERE / 'build_web_beta.py')
B = importlib.util.module_from_spec(spec)
spec.loader.exec_module(B)
DS = 'metro-2026.10.19-pointcloud-v6.4'
INDEX = {'schema': 'alto.tree-planting/1', 'release': DS, 'built_on': DS, 'path': 'planting.json', 'shards': 1, 'key': 'tree number', 'trees': 3,
         'basis': {'aerial_photos': {'text': 'The year a tree first appears in the colour aerial photos of Auckland from 2000 on, less 4 years.',
                                     'line': 'Planted about {planted_about} (±5 years), from aerial photos',
                                     'photos': {'2010': ['Auckland 0.075m Urban Aerial Photos (2010)'], '2015': ['Auckland 0.075m Urban Aerial Photos (2015–2016)'],
                                                '2001': ['Auckland 0.075m SN9998C (2001)', 'Auckland 0.075m SN9999C (2001)']}}}}
TREES = {'TADY8HB7': {'planted_about': 2011, 'first_seen': 2015, 'absent_in': 2010, 'basis': 'aerial_photos'},
         'T3GH0GQC': {'planted_about': 2006, 'first_seen': 2010, 'absent_in': 2004, 'basis': 'aerial_photos'},
         'TW9QK0A0': {'planted_about': 2001, 'first_seen': 2004, 'absent_in': 2001, 'basis': 'aerial_photos'}}
NODE = shutil.which('node')


def p8_folder(root):
    d = root / DS
    (d / 'planting_v1').mkdir(parents=True)
    (d / 'manifest.json').write_text(json.dumps({'release': DS, 'built_on': DS, 'products': {'planting': 'planting_v1/index.json'}}))
    (d / 'planting_v1/index.json').write_text(json.dumps(INDEX, ensure_ascii=False))
    (d / 'planting_v1/planting.json').write_text(json.dumps(TREES))
    return d


class Split(unittest.TestCase):
    def test_p8_layout_is_sharded_by_tree_number(self):
        with tempfile.TemporaryDirectory() as t:
            d = p8_folder(Path(t))
            before = {p.name: p.read_bytes() for p in (d / 'planting_v1').iterdir()}
            products = {'planting': 'planting_v1/index.json'}
            got = B.split_by_number(d, products, 'planting')
            self.assertEqual(got['trees'], 3)
            self.assertEqual(got['shards'], 256)
            self.assertEqual(products['planting'], 'planting_v1/by_number/index.json')
            idx = json.loads((d / 'planting_v1/by_number/index.json').read_text())
            self.assertEqual({k: idx[k] for k in ('schema', 'release', 'built_on', 'key', 'basis')}, {k: INDEX[k] for k in ('schema', 'release', 'built_on', 'key', 'basis')})
            self.assertEqual((idx['shards'], idx['path'], idx['file'], idx['trees']), (256, '{shard}.json', 'planting_v1/planting.json', 3))
            for n, e in TREES.items():
                shard = format(B.fnv1a32(n) % 256, '02x')
                self.assertEqual(json.loads((d / f'planting_v1/by_number/{shard}.json').read_text())[n], e)
            self.assertEqual(len(list((d / 'planting_v1/by_number').glob('??.json'))), 256)
            self.assertEqual({p.name: p.read_bytes() for p in (d / 'planting_v1').iterdir() if p.is_file()}, before, 'release 6.4\'s files stay as they are')
            self.assertIsNone(B.split_by_number(d, products, 'planting'), 'a sharded index is left as it is')

    def test_draft_layout_and_absent_product(self):
        with tempfile.TemporaryDirectory() as t:
            d = Path(t)
            (d / 'planting_v1').mkdir()
            (d / 'planting_v1/planting_dates.json').write_text(json.dumps({'schema': 'alto.tree-planting/1', 'release': DS, 'trees': TREES}))
            products = {'tree_planting': 'planting_v1/planting_dates.json'}
            self.assertEqual(B.split_by_number(d, products, 'tree_planting')['trees'], 3)
            self.assertEqual(products['tree_planting'], 'planting_v1/planting_dates_by_number/index.json')
            self.assertIsNone(B.split_by_number(d, {}, 'planting'))
            self.assertIsNone(B.split_by_number(d, {'planting': 'missing/index.json'}, 'planting'))

    @unittest.skipUnless(NODE, 'node is not on this machine')
    def test_the_tree_page_reads_the_built_folder(self):
        with tempfile.TemporaryDirectory() as t:
            d = p8_folder(Path(t))
            products = {'planting': 'planting_v1/index.json'}
            B.split_by_number(d, products, 'planting')
            (d / 'manifest.json').write_text(json.dumps({'release': DS, 'products': products}))
            js = f"""
globalThis.window=globalThis;const web={json.dumps(str(WEB) + '/')};const fs=require('node:fs'),path=require('node:path');
for(const f of ['alto-format.js','release-fields.js','tree-id.js','sources.js','growth-form.js','tree-summary.js','tree-details.js','species-names.js','credits.js'])require(web+f);
const R=require(web+'tree-record.js');
const root={json.dumps(str(d))};
globalThis.fetch=async url=>{{const p=String(url).replace(/^\\.\\/derived\\//,'').replace(/\\?.*$/,'');const f=path.join(root,p);
  return fs.existsSync(f)?{{ok:true,status:200,arrayBuffer:async()=>new Uint8Array(fs.readFileSync(f)).buffer}}:{{ok:false,status:404,arrayBuffer:async()=>new ArrayBuffer(0)}};}};
(async()=>{{
  const env={{siteRoot:'.',dataBase:'./data',derivedBase:'./derived',datasetVersion:'{DS}',metadata:{{release:{{dataset_version:'{DS}',data_release:'v6.4'}}}}}};
  const out={{}};
  for(const n of ['TADY8HB7','TW9QK0A0','TZZZZZZZ']){{const rec=R.assemble({{id:'akl_tree_x',record:null,schema:{{}},members:[],metadata:env.metadata,env,props:{{tn:n,tree_id:'akl_tree_x'}}}});
    rec.number=n;await R.enrich(rec,env,{{parts:['planting']}});out[n]=rec.planting;}}
  process.stdout.write(JSON.stringify(out));
}})().catch(e=>{{console.error(e);process.exit(1);}});"""
            r = subprocess.run([NODE, '-e', js], capture_output=True, text=True, timeout=60)
            self.assertEqual(r.returncode, 0, r.stderr)
            got = json.loads(r.stdout)
            self.assertEqual(got['TADY8HB7']['status'], 'ready')
            self.assertEqual(got['TADY8HB7']['label'], 'Planted about 2011 (±5 years), from aerial photos')
            # the method is the index's own text (basis.aerial_photos.text, P8's planting_method), never a sentence of the tool's
            self.assertEqual(got['TADY8HB7']['text'], 'First in the 2015 photos: Auckland 0.075m Urban Aerial Photos (2015–2016). Not in the 2010 photos: Auckland 0.075m '
                                                      'Urban Aerial Photos (2010). The year a tree first appears in the colour aerial photos of Auckland from 2000 on, less '
                                                      '4 years.')
            self.assertTrue(got['TW9QK0A0']['text'].startswith('First in the 2004 photos. Not in the 2001 photos: Auckland 0.075m SN9998C (2001); Auckland 0.075m SN9999C (2001).'))
            self.assertEqual(got['TZZZZZZZ']['status'], 'none', 'no entry, no date')


if __name__ == '__main__':
    unittest.main()
