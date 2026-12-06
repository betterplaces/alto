#!/usr/bin/env python3
"""Build a self-contained copy of the interface (web/) to serve at a sub-path of the live site, e.g. /beta/.

The copy reads the live site's data from the parent folder (same origin, no data copy):
  - data from ../data, the data release's metadata from ../release-metadata.json, KYTE from ../kyte;
  - the tile cache stamp is taken at run time from the live metadata (assembly.tile_version), so the
    copy follows the live data from one release to the next (v5.2 -> v6) without a rebuild and never
    reuses a cached tile from an earlier release;
  - the v6 growth form, the Council recorded positions layer and other optional products are switched
    on only when the live metadata lists them.

It writes its own release-metadata.json describing the tool build (not the data), a MANIFEST.sha256 and
UPLOAD.md. Nothing is uploaded.

Usage: build_web_beta.py --out <folder>/beta [--version 0.2.0-beta] [--channel beta] [--force]
"""
import argparse
import hashlib
import json
import re
import shutil
import subprocess
import sys
from datetime import datetime, timezone
from pathlib import Path

REPO = Path(__file__).resolve().parents[2]
WEB = REPO / 'web'
# Files the live site already serves from its root, or that describe a data release.
SKIP = {'release-metadata.json', 'v5-methods.html', 'v51-methods.html', 'v52-methods.html', 'v6-methods.html', 'v61-methods.html', 'v62-methods.html', 'v63-methods.html',
        'v64-methods.html', 'v65-methods.html', 'methods.html', 'methods-index.js', 'how-alto-is-made.html', 'htaccess.example'}
PAGES = ('index.html', 'tree.html', 'maxima.html')
METHODS_PAGES = ('v5-methods.html', 'v51-methods.html', 'v52-methods.html', 'v6-methods.html', 'v61-methods.html', 'v62-methods.html', 'v63-methods.html',
                 'v64-methods.html', 'v65-methods.html', 'methods.html', 'how-alto-is-made.html')
# The fill script of each page written ahead of its data (tool 0.2.19 adds release 6.5's).
FILL_SCRIPT = {'v64-methods.html': 'pipeline/tool/fill_v64_methods.py', 'v65-methods.html': 'pipeline/tool/fill_v65_methods.py'}
# A methods page written ahead of its data release holds placeholders for the numbers its phases measure (data-pending;
# pipeline/tool/fill_v64_methods.py fills them from the release's own outputs). The public build refuses such a page.
PENDING_PLACEHOLDER = re.compile(r'<\w+\s[^>]*\sdata-pending[\s>=]')
# A paragraph the fill holds for a later fill (its condition is false: fill_v64_methods.py HELD). The public build leaves it
# out of the page it publishes, and its placeholders are not pending.
HELD_PARAGRAPH = re.compile(r'<!--fill-held\n(.*?)\n-->\n?', re.S)
# A preview build made with --allow-pending-methods: never uploaded. It writes no MANIFEST.sha256 (publish_tool_vm.py reads
# the manifest before anything is sent, so it cannot push one) and says so in this file and in tool-build.json.
PREVIEW_NOTE = 'PREVIEW-NOT-FOR-UPLOAD.txt'
# The ALTO pages menu (web/site-nav.css, UX-01) as every page carries it; the changelog gets it too. A build under a
# subfolder (beta) points its Methods and KYTE links at the site root, where those pages live.
SITE_NAV = ('<nav class="site-nav" aria-label="ALTO pages"><ul><li><a href="./">Map</a></li><li><a href="./maxima.html">Species maxima</a></li>'
            '<li><a href="./methods.html">Methods</a></li><li><a href="./credits.html">Sources and credits</a></li><li><a href="./kyte/">KYTE</a></li></ul></nav>')


SITE_CONFIG_TAG = re.compile(r'<script src="\./site-config\.js\?v=[^"]*"></script>')
SITE_CONFIG_NOTE = ('/* Site settings for the map, the tree page and Species maxima, written by pipeline/tool/build_web_beta.py for this\n'
                    ' * build: the data base, "auto" (the tiles\' cache stamp is read from release-metadata.json), the site root and\n'
                    ' * the channel. */\n')
INLINE_SCRIPT = re.compile(r'<script\b(?![^>]*\bsrc=)[^>]*>', re.I)
INLINE_HANDLER = re.compile(r'<[a-z][^>]*\son[a-z]+\s*=', re.I)


def site_links(html, root):
    if root in ('', '.'):
        return html
    return re.sub(r'href="\./(v\d+-methods\.html)', lambda m: f'href="{root}/{m.group(1)}', html.replace('href="./methods.html', f'href="{root}/methods.html')
                  .replace('href="./kyte/"', f'href="{root}/kyte/"').replace('href="./how-alto-is-made.html', f'href="{root}/how-alto-is-made.html'))
CREDITS_PAGE = 'credits.html'
# Every page's own scripts, styles and stamped images (the wordmark, the About lockup) carry the build's stamp
# (?v=tool-<version>), whatever stamp the source page had, so a browser never pairs a new page with a cached file from
# an earlier build.
LOCAL_ASSET = re.compile(r'(["\'](?:\./)?[\w./-]+\.(?:js|mjs|css|png|svg))\?v=[^"\'&#]*')


def stamp_assets(html, stamp):
    return LOCAL_ASSET.sub(lambda m: f'{m.group(1)}?v={stamp}', html)


def git(*args):
    try:
        return subprocess.run(['git', '-C', str(REPO), *args], capture_output=True, text=True, check=True).stdout.strip()
    except Exception:
        return None


def changelog_html(md, version):
    """CHANGELOG.md as a plain page the build can link to (the repository copy is not public yet)."""
    import html as h
    def inline(t):
        t = h.escape(t)
        t = re.sub(r'`([^`]+)`', r'<code>\1</code>', t)
        t = re.sub(r'\*\*([^*]+)\*\*', r'<strong>\1</strong>', t)
        return re.sub(r'\[([^\]]+)\]\(([^)]+)\)', r'<a href="\2">\1</a>', t)
    out, para, items = [], [], []
    gate = []                                   # the level of an open gated section (a data release not live yet)
    def flush():
        if para: out.append('<p>' + inline(' '.join(para)) + '</p>'); para.clear()
        if items: out.append('<ul>' + ''.join(f'<li>{inline(i)}</li>' for i in items) + '</ul>'); items.clear()
    for line in md.splitlines():
        # "<!-- from-release 6.4 ... -->" under a heading: that entry (to the next heading of its level or higher) is listed only
        # once release 6.4 is live (web/release-gate.js; hidden without scripts).
        g = re.match(r'^<!--\s*from-release\s+(\d+(?:\.\d+)?)\b.*-->\s*$', line)
        if g and out and re.match(r'<h(\d)>', out[-1]):
            head = out.pop(); gate.append(int(head[2]))
            out.append(f'<section data-from-release="{g.group(1)}" hidden>' + head); continue
        if line.startswith('<!--'): continue
        m = re.match(r'^(#{1,4})\s+(.*)', line)
        if m:
            flush(); n = len(m.group(1))
            while gate and n <= gate[-1]: out.append('</section>'); gate.pop()
            out.append(f'<h{n}>{inline(m.group(2))}</h{n}>'); continue
        if line.startswith('- '): para and flush(); items.append(line[2:]); continue
        if line.startswith('  ') and items: items[-1] += ' ' + line.strip(); continue
        if not line.strip(): flush(); continue
        if items: flush()
        para.append(line.strip())
    flush()
    out += ['</section>'] * len(gate)
    return ('<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">'
            '<meta name="robots" content="noindex, nofollow"><title>ALTO changelog</title><style>body{max-width:760px;margin:0 auto;padding:24px 16px 48px;'
            'font:15px/1.6 Inter,system-ui,sans-serif;color:#17201a;background:#f7f8f5}h1{font-size:26px}h2{margin-top:28px;font-size:20px;border-bottom:1px solid #d8ddd6}'
            'h3{font-size:16px}code{font-size:13px;overflow-wrap:anywhere}a{color:#4a6f46;overflow-wrap:anywhere}.site-nav{margin:-24px -16px 24px}</style>'
            '<link rel="stylesheet" href="./tokens.css?v=tool-' + h.escape(version) + '"><link rel="stylesheet" href="./site-nav.css?v=tool-' + h.escape(version) + '">'
            '</head><body>' + SITE_NAV + '<p>ALTO tool ' + h.escape(version) + '</p>'
            + '\n'.join(out) + '<p><a href="./credits.html">Sources and credits</a> · <a href="./">ALTO map</a></p>'
            + '<script src="./release-gate.js?v=tool-' + h.escape(version) + '"></script></body></html>\n')


def write_upload_notes(out, version, commit, files, total, root, derived=(), public=False):
    """UPLOAD.md beside the folder: what to upload where, what it needs from the site, how to check and undo."""
    top = sorted({p.relative_to(out).parts[0] for p in files} | {'MANIFEST.sha256'})
    rows = '\n'.join(f'| `{name}` | {"folder" if (out / name).is_dir() else "file"} |' for name in top)
    derived_text = ''
    if derived:
        listed = '\n'.join(f'  - `{out.name}/derived/{d["release"]}/`: {", ".join(sorted(d["products"])) or "no products"}'
                           + (f' (left out: {", ".join(d["left_out"])}, which the public pages do not read)' if d.get('left_out') else '') for d in derived)
        derived_text = ('- Derived files travel inside the build, one folder per data release; the tree page uses only the\n'
                        '  folder named by the live release\'s `dataset_version`:\n' + listed + '\n')
    base = '' if public else f'{out.name}/'
    where = (f"""This is a public build for the site root: copy the contents of `{out.name}/` over the site root
(pages, scripts, styles, fonts, the methods pages, `derived/` and `tool-build.json`). It holds no
`data/`, `kyte/`, `release-metadata.json` (the data release's) or `.htaccess`; those stay as they are.
""" if public else f"""Upload the folder `{out.name}/` as it is to the site root, so it is served at `/{out.name}/` beside the
live map (for example `https://<site>/{out.name}/`). Nothing outside `{out.name}/` changes: the live
`index.html`, `data/`, `kyte/` and `.htaccess` are untouched.
""")
    text = f"""# Upload: ALTO tool {version}

{where}
- Build: tool {version}, commit `{commit}` ({len(files) + 1} files, {total / 1e6:.1f} MB).
- Checksums: `{out.name}/MANIFEST.sha256` (`shasum -a 256 -c MANIFEST.sha256` inside the folder).

| Top-level entry | |
|---|---|
{rows}

## What it uses from the live site (same origin, read only)

- `{root}/release-metadata.json`: the data release (v6.2 now; tool 0.2.12 also reads release 6.3's fields). The cache stamp for every data
  request is read from its `assembly.tile_version`, so the build follows the live data release
  without a rebuild, and growth form appears only when the metadata lists it.
- `{root}/data/…` (tiles, tree and property records), `{root}/kyte/…` (photos, KYTE links),
  `{root}/v61-methods.html` / `{root}/v62-methods.html` / `{root}/v63-methods.html` / `{root}/v64-methods.html` (release notes); from data release 6.1, the tree-number
  alias table `{root}/data/tree_ids/` (without it the pages keep record IDs as the tree IDs).
- `{root}/data/tree_change_v1.pmtiles`: Change since 2013 v1, a new file name (upload it before this build goes
  live; the screened `tree_change.pmtiles` stays for rollback).
- The site root `.htaccess` applies to `{out.name}/` too: `.mjs` as JavaScript, Range requests,
  the CSP (scripts from self and unpkg.com; tiles from arcgisonline.com and openstreetmap.org).
- From tool 0.2.9 no page runs inline script: the site settings are `site-config.js` (written by this
  build, its URL stamped with a hash of its content), the map's script is `map-app.js` and the tree
  page's early fetches are `tree-prefetch.js`. The stricter CSP in `web/htaccess.example` (`script-src
  'self'` and the two pinned unpkg paths, no `'unsafe-inline'`; unpkg left out of `connect-src`) can
  replace the live one once every page the site root serves is from tool 0.2.9 or later, this folder
  included; switch it after the pages, never before (older pages with inline script stop working
  under it). KYTE sets its own policy in `kyte/.htaccess`.
- Tool 0.2.9 adds three blocks to the site template `web/htaccess.example`; copy them into the site root `.htaccess`
  with the public build: **HTTPS only** (plain HTTP answers 301 to the same https URL, ahead of every other rewrite
  rule, and HTTPS responses carry `Strict-Transport-Security "max-age=31536000"`); in **Caching**,
  `release-metadata.json` at `public, max-age=60, stale-while-revalidate=600` (the pages fetch it without no-store)
  and `public, max-age=31536000, immutable` for files asked for with `?v=` and for `/derived/<release>/`; and
  **Permanent tree links and the 404 page** (the `/tree/<number>` rule with `[NC,B,R=302,L,QSA]` in place of the
  release 6.1 rule, and `ErrorDocument 404 /404.html`). Then `curl -sI -A "Mozilla/5.0" "http://<site>/tree/TZ69KK1G?x=1"`
  answers 301 to the same https URL, and an address that names no file answers 404 with ALTO's page.
- The tree page's aerial imagery reads LINZ's open imagery archive from the browser: the CSP's
  `connect-src` must also allow `https://nz-imagery.s3.ap-southeast-2.amazonaws.com` (see
  `web/htaccess.example`). Until it does, that section says the site does not yet allow it; nothing
  else is affected.
- Its own `{'tool-build.json' if public else 'release-metadata.json'}` describes this tool build only (`tool_version`); the pages do not
  read it.
{derived_text}
## After uploading, check

1. `/{base}`: the map loads; About and the panel footer name the live data release and Tool v{version}{'' if public else '; the header shows a Beta pill and a link back to the current map'}.
2. Tap a tree: the panel shows size pictures and "Open tree page"; with data release 6.1, its tree number,
   Copy and permalink, and the address ends `?tree=<number>`.
3. `/{base}tree.html?id=akl_tree_trp_ACCT0245027`: the tree page loads with its mini map;
   "Among similar trees" shows street, local board and Auckland rows when the live release has a
   derived folder in this build (otherwise it says the tables are not published for this release);
   "Aerial imagery through time" shows the crown in each LINZ survey once the CSP allows the archive.
4. `/{base}?property=6563788`: a property opens; the Area tab summarises it.
4a. `/{base}credits.html`: Sources and credits on the methods template; the map's attribution ("Powered by Esri",
   "© OpenStreetMap contributors", the tree and land credit) ends with a link to it, and the Streets basemap loads from
   `tile.openstreetmap.org` once the CSP allows that host.
4b. `/{base}maxima.html`: Species maxima lists the largest measured tree of each species when the live release has a
   derived folder in this build with `species_maxima` (otherwise it says they are not published for this release);
   About links it. A tree page such as `/{base}tree.html?id=TSG2SSKH` shows "Maximum · …" under the name and the
   Recognition block; the map's Filters › Sources › Species maxima rings those trees.
5. Browser console: no errors; the pages {'do not carry' if public else 'carry'} `noindex`.{chr(10)+'6. `/v6-methods.html`, `/v61-methods.html`, `/v62-methods.html`, `/v63-methods.html`, `/v64-methods.html` and `/v65-methods.html`: the release 6, 6.1, 6.2, 6.3, 6.4 and 6.5 methods pages on the methods template.' if public else ''}

## Undo

{'Restore the previous tool files at the site root from the copy taken before this upload (the data release, `kyte/` and `.htaccess` were not touched).' if public else f'Delete the `{out.name}/` folder. Nothing else was changed.'}
"""
    (out.parent / 'UPLOAD.md').write_text(text)


def split_facts(folder, products):
    """Notable facts by tree number: <facts>/index.json (the file's header and the shard list) and <facts>/{shard}.json
    ({trees}), shard = the first character after T of the tree number. Release 6.3's notable_facts.json is 1.4 MB (group
    areas); a page reads the header and its tree's shard (species-maxima.js factsFor). The file itself stays, unchanged,
    for any reader of the whole file. -> {trees, shards} or None when the folder lists no notable facts."""
    rel = products.get('notable_facts')
    src = folder / str(rel or '')
    if not rel or not src.is_file():
        return None
    facts = json.loads(src.read_text())
    trees = facts.get('trees') or {}
    shards = {}
    for number, entry in trees.items():
        c = str(number).strip().upper()[1:2]
        shards.setdefault(c if re.match(r'^[0-9A-Z]$', c) else '_', {})[number] = entry
    out = src.with_suffix('')
    out.mkdir(parents=True, exist_ok=True)
    for key, part in shards.items():
        (out / f'{key}.json').write_text(json.dumps({'trees': part}, separators=(',', ':'), ensure_ascii=False))
    head = {k: v for k, v in facts.items() if k != 'trees'}
    (out / 'index.json').write_text(json.dumps({**head, 'shards': {'by': 'tree number: the first character after T', 'path': '{shard}.json',
                                                                     'keys': sorted(shards), 'trees': len(trees), 'file': str(rel)}},
                                               separators=(',', ':'), ensure_ascii=False))
    return {'trees': len(trees), 'shards': len(shards)}


def fnv1a32(s):
    h = 0x811c9dc5
    for b in str(s).encode('utf-8'):
        h = ((h ^ b) * 0x01000193) & 0xffffffff
    return h


def split_by_number(folder, products, key, shards=256):
    """A derived product published as one file keyed by tree number, sharded as the tool reads per-tree products (tree_inat,
    tree_streetview; tree-record.js byNumber): `shards` files, shard = FNV-1a 32 of the tree number mod `shards` in hex, and an
    index naming them. Release 6.4's planting dates (release_tools/derived_v64.py, stage tool_derived) are product `planting`:
    planting_v1/index.json (schema alto.tree-planting/1, `path` planting.json, `shards` 1, the method under `basis`) over one
    file of {tree number: entry}; a draft layout pointed the product at the data file itself ({"trees": {...}} or a plain
    {number: entry}). The files the product names stay as they are; the shards and their index go in a folder beside them
    (<index folder>/by_number/), the index keeping every field of the product's own (release, basis, credits), and this build's
    manifest names the new index. -> {trees, shards, shards_with_trees} or None (no such product, or already sharded)."""
    rel = products.get(key)
    src = folder / str(rel or '')
    if not rel or not src.is_file():
        return None
    doc = json.loads(src.read_text())
    if isinstance(doc, dict) and doc.get('path') and '{shard}' not in str(doc['path']):
        if int(doc.get('shards') or 1) != 1:
            return None
        data_file = src.parent / str(doc['path'])                       # an index over one data file (release 6.4, P8)
        trees = json.loads(data_file.read_text())
        trees = trees.get('trees') if isinstance(trees, dict) and isinstance(trees.get('trees'), dict) else trees
        head = {k: v for k, v in doc.items() if k not in ('path', 'shards')}
        out = src.parent / 'by_number'
        source = str(Path(rel).parent / str(doc['path']))
    elif isinstance(doc, dict) and doc.get('shards') and doc.get('path'):
        return None                                                     # already sharded
    else:
        trees = doc.get('trees') if isinstance(doc, dict) and isinstance(doc.get('trees'), dict) else doc
        head = {k: v for k, v in doc.items() if k != 'trees'} if isinstance(doc, dict) and 'trees' in doc else {}
        out = src.parent / f'{src.stem}_by_number'
        source = str(rel)
    width = max(1, (shards - 1).bit_length() + 3 >> 2)
    parts = {format(i, f'0{width}x'): {} for i in range(shards)}   # every shard, empty ones too: a tree without a date reads none
    for number, entry in trees.items():
        parts.setdefault(format(fnv1a32(number) % shards, f'0{width}x'), {})[number] = entry
    out.mkdir(parents=True, exist_ok=True)
    for name, part in parts.items():
        (out / f'{name}.json').write_text(json.dumps(part, separators=(',', ':'), ensure_ascii=False))
    index = {**head, 'schema': head.get('schema') or 'alto.tree-planting/1', 'shards': shards, 'path': '{shard}.json', 'trees': len(trees),
             'file': source, 'by': 'tree number: FNV-1a 32 mod shards, hex'}
    (out / 'index.json').write_text(json.dumps(index, separators=(',', ':'), ensure_ascii=False))
    products[key] = str(out.relative_to(folder) / 'index.json')
    return {'trees': len(trees), 'shards': len(parts), 'shards_with_trees': sum(1 for v in parts.values() if v)}


def main():
    ap = argparse.ArgumentParser(description=__doc__.split('\n')[0])
    ap.add_argument('--out', required=True)
    ap.add_argument('--version', default=None, help='tool version for this build (default: web/version.js + "-beta")')
    ap.add_argument('--channel', default='beta')
    ap.add_argument('--site-root', default='..', help='path from the build to the live site root')
    ap.add_argument('--force', action='store_true')
    ap.add_argument('--derived', action='append', default=[],
                    help='a derived folder for one data release (named by its dataset_version, holding manifest.json); '
                         'copied to derived/<dataset_version>/ in the build; repeat for several releases')
    ap.add_argument('--public', action='store_true',
                    help='a build for the site root (the public map): no noindex, no "(beta)" title, the restyled methods '
                         'pages included, and the tool build described in tool-build.json so the root release-metadata.json '
                         '(the data release) is never replaced')
    ap.add_argument('--allow-pending-methods', action='store_true',
                    help='a public build for a local preview only: methods pages may still hold numbers to fill (data-pending)')
    ap.add_argument('--with-points', action='store_true',
                    help='also copy per-tree LiDAR point crops (tree_points); the public map and tree page no longer '
                         'read them (the 3D returns viewer is a workbench tool), so they are left out by default')
    a = ap.parse_args()
    out = Path(a.out).resolve()
    if out.exists() and any(out.iterdir()):
        if not a.force:
            sys.exit(f'{out} is not empty (use --force to replace it)')
        shutil.rmtree(out)
    out.mkdir(parents=True, exist_ok=True)

    vtext = (WEB / 'version.js').read_text()
    base_version = re.search(r"version:'([^']+)'", vtext).group(1)
    repository = re.search(r"repository:'([^']+)'", vtext).group(1)
    version = a.version or f'{base_version}-{a.channel}'
    stamp = f'tool-{version}'
    root = a.site_root.rstrip('/')

    # The public build ships the tool's restyled methods pages (release 5 to 6), replacing the copies a data
    # bundle carried (the v6 bundle's v6-methods.html predates the 12 Oct audit and the methods template).
    skip = {'release-metadata.json', 'htaccess.example'} if a.public else SKIP
    for src in sorted(WEB.iterdir()):
        if src.name in skip or src.name.startswith('.'):
            continue
        dst = out / src.name
        if src.is_dir():
            shutil.copytree(src, dst)
        else:
            shutil.copy2(src, dst)

    # Derived files (comparison tables and the like) travel with the build, one folder per data release;
    # the tree page uses the folder whose name is the live release's dataset_version, and nothing else.
    derived = []
    for d in a.derived:
        d = Path(d).resolve()
        mf = json.loads((d / 'manifest.json').read_text())
        if mf.get('release') != d.name:
            sys.exit(f'{d}: manifest is for {mf.get("release")}')
        products = dict(mf.get('products', {}))
        skip = set()
        if not a.with_points and 'tree_points' in products:
            skip.add(Path(products.pop('tree_points')).parts[0])
        shutil.copytree(d, out / 'derived' / d.name, ignore=lambda folder, names: [n for n in names if Path(folder) == d and n in skip])
        if skip:
            (out / 'derived' / d.name / 'manifest.json').write_text(json.dumps({**mf, 'products': products}, separators=(',', ':')))
        facts = split_facts(out / 'derived' / d.name, products)
        # Release 6.4's planting dates (product planting; tree_planting in a draft layout), one file by tree number: sharded
        # as the tree page reads them.
        planting = split_by_number(out / 'derived' / d.name, products, 'planting') or split_by_number(out / 'derived' / d.name, products, 'tree_planting')
        if planting:
            (out / 'derived' / d.name / 'manifest.json').write_text(json.dumps({**mf, 'products': products}, separators=(',', ':')))
        derived.append({'release': d.name, 'products': products, 'left_out': sorted(skip), **({'notable_facts_split': facts} if facts else {}),
                        **({'planting_split': planting} if planting else {})})
    derived_js = 'window.ALTO_DERIVED_BASE="./derived/{release}";' if derived else ''
    # FE-15: the site settings are a file, site-config.js, never an inline script, so the site's Content-Security-Policy
    # needs no 'unsafe-inline'. Its URL carries a hash of its content after the build stamp: the host keeps ?v= files for a
    # year, and a rebuild of one tool version with other settings (another site root, channel or derived folder) must not
    # be served from a cache.
    config = (SITE_CONFIG_NOTE + f'window.AKL_DATA_BASE="{root}/data";window.AKL_TILE_VERSION="auto";'
              f'window.ALTO_SITE_ROOT="{root}";window.ALTO_CHANNEL="{a.channel}";{derived_js}\n')
    (out / 'site-config.js').write_text(config)
    config_stamp = f'{stamp}.{hashlib.sha256(config.encode()).hexdigest()[:10]}'
    for name in PAGES:
        p = out / name
        html = p.read_text()
        assert len(SITE_CONFIG_TAG.findall(html)) == 1, f'{name}: the site settings script (site-config.js) not found'
        if not a.public:
            html = html.replace('<meta name="viewport" content="width=device-width, initial-scale=1">',
                                '<meta name="viewport" content="width=device-width, initial-scale=1">\n  <meta name="robots" content="noindex, nofollow">', 1)
        html = stamp_assets(html.replace('?v=V6_VERSION', f'?v={stamp}'), stamp)
        html = html.replace(f'"./site-config.js?v={stamp}"', f'"./site-config.js?v={config_stamp}"')
        if not a.public:
            html = re.sub(r'<title>(.*?)</title>', lambda m: f'<title>{m.group(1)} (beta)</title>', html, count=1)
        p.write_text(site_links(html, root))
    methods_pending = {}
    if a.public:
        for name in METHODS_PAGES:
            p = out / name
            if p.exists():
                html = HELD_PARAGRAPH.sub('', p.read_text())
                left = len(PENDING_PLACEHOLDER.findall(html))
                if left and not a.allow_pending_methods:
                    sys.exit(f'{name} still holds numbers to fill (data-pending): run {FILL_SCRIPT.get(name, "pipeline/tool/fill_v64_methods.py")} with the release\'s '
                             'metadata first (or --allow-pending-methods for a preview that is never uploaded)')
                if left:
                    methods_pending[name] = left
                p.write_text(stamp_assets(html, stamp))
    # Sources and credits (credits.html, on the methods template) ships with every build: the map, the tree page, the
    # methods pages, the changelog and KYTE link it.
    p = out / CREDITS_PAGE
    p.write_text(site_links(stamp_assets(HELD_PARAGRAPH.sub('', p.read_text()), stamp), root))
    # Its basemap entries follow the build's channel (credits-page.js reads site-config.js), so it carries the site
    # settings' own stamp, as the other pages do.
    p.write_text(p.read_text().replace(f'"./site-config.js?v={stamp}"', f'"./site-config.js?v={config_stamp}"'))
    # The 404 page (ErrorDocument 404 /404.html) addresses everything from the site root; it carries the build's stamp.
    p = out / '404.html'
    p.write_text(stamp_assets(p.read_text(), stamp))
    (out / 'changelog.html').write_text(site_links(changelog_html((REPO / 'CHANGELOG.md').read_text(), version).replace('href="VERSIONING.md"', 'href="versioning.html"'), root))
    (out / 'versioning.html').write_text(site_links(changelog_html((REPO / 'VERSIONING.md').read_text(), version).replace('<title>ALTO changelog</title>', '<title>ALTO versioning</title>'), root))
    # FE-15: no page of the build runs inline script or inline event handlers (the CSP allows scripts from files only).
    for p in sorted(out.glob('*.html')):
        html = p.read_text()
        assert not INLINE_SCRIPT.search(html) and not INLINE_HANDLER.search(html), f'{p.name}: inline script'
    vjs = out / 'version.js'
    vjs.write_text(vjs.read_text().replace(f"version:'{base_version}'", f"version:'{version}'").replace("status:'prototype'", f"status:'{a.channel}'"))

    commit = git('rev-parse', 'HEAD')
    meta = {
        'schema_version': 1,
        'kind': 'tool_build',
        'tool_version': version,
        'tool': {'name': 'ALTO', 'version': version, 'channel': a.channel, 'built_utc': datetime.now(timezone.utc).isoformat(timespec='seconds'),
                 'source': {'repository': repository, 'branch': git('rev-parse', '--abbrev-ref', 'HEAD'), 'commit': commit,
                            'uncommitted_changes': bool(git('status', '--porcelain', '--', 'web'))}},
        'data': {'description': 'This build has no data of its own. It reads the live site data release.',
                 'metadata': f'{root}/release-metadata.json', 'base': f'{root}/data', 'kyte': f'{root}/kyte',
                 'tile_version': 'read at run time from the live metadata (assembly.tile_version)',
                 'tested_with': ['v5.2 (metro-2026.10.10-pointcloud-v5.2)', 'v6 (metro-2026.10.12-pointcloud-v6)',
                                 'v6.1 (metro-2026.10.13-pointcloud-v6.1)', 'v6.2 (metro-2026.10.13-pointcloud-v6.2)',
                                 'v6.3 (metro-2026.10.17-pointcloud-v6.3)', 'v6.4 fixtures (metro-2026.10.19-pointcloud-v6.4)'],
                 'derived': derived or None},
        'see': ['CHANGELOG.md', 'VERSIONING.md']
    }
    if methods_pending:
        meta['preview'] = {'methods_pending': methods_pending, 'upload': False,
                           'note': 'Built with --allow-pending-methods: methods pages still hold numbers to fill. A local preview only; '
                                   'no MANIFEST.sha256 is written, so publish_tool_vm.py cannot push it.'}
    (out / ('tool-build.json' if a.public else 'release-metadata.json')).write_text(json.dumps(meta, indent=2) + '\n')

    files = sorted(p for p in out.rglob('*') if p.is_file())
    if methods_pending:
        (out / PREVIEW_NOTE).write_text('A local preview, never to be uploaded: methods pages still hold numbers to fill '
                                        f'({", ".join(f"{k}: {v}" for k, v in sorted(methods_pending.items()))}). Fill them with '
                                        'pipeline/tool/fill_v64_methods.py, commit, and build again without --allow-pending-methods.\n')
        total = sum(p.stat().st_size for p in files)
        print(json.dumps({'out': str(out), 'version': version, 'preview': True, 'methods_pending': methods_pending, 'files': len(files) + 1,
                          'bytes': total, 'commit': commit}, indent=1))
        return
    lines = []
    for p in files:
        h = hashlib.sha256(p.read_bytes()).hexdigest()
        lines.append(f'{h}  {p.relative_to(out).as_posix()}')
    (out / 'MANIFEST.sha256').write_text('\n'.join(lines) + '\n')
    total = sum(p.stat().st_size for p in files)
    write_upload_notes(out, version, commit, files, total, root, derived, public=a.public)
    print(json.dumps({'out': str(out), 'version': version, 'files': len(files) + 1, 'bytes': total, 'commit': commit}, indent=1))


if __name__ == '__main__':
    main()
