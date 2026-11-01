// Offline checks for tool 0.2.18, the tree page's actions and the map panel at laptop heights (Keith's comments of 29 and
// 31 Oct 2026): the actions stand apart from the record as buttons, each with an icon and a label; the street-level
// photograph is one of them where the tree has one; the Filters list has the panel's height at 1366x768 and 1440x900.
// tree-page.js runs in the browser, so its markup is read as source here. Usage: node pipeline/tool/test_actions_v0218.cjs
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const web=path.join(__dirname,'..','..','web')+'/';
const read=f=>fs.readFileSync(web+f,'utf8');
const page=read('tree-page.js'),css=read('tree-instrument-page.css'),base=read('tree-instrument.css'),map=read('map.css'),app=read('map-app.js');

// ---- The actions: a panel of their own, every control a button with an icon and a label ----
{
  const hero=page.slice(page.indexOf('<div class="ti-id-actions"'),page.indexOf('${problemLink()}</div>'));
  assert.ok(page.includes('<div class="ti-id-actions" role="group" aria-labelledby="actionsHead"><p class="ti-h" id="actionsHead">Actions</p>'),'named as a group');
  assert.ok(hero.includes('<p class="ti-h">Add to this record</p>'),'what changes the record is its own group');
  assert.ok(!hero.includes('btn-quiet'),'no action in the panel reads as text');
  for(const label of ['See it on the map','Add a photo (KYTE)','Add a ground visit (KYTE)'])assert.ok(new RegExp(`\\$\\{icon\\('[a-z]+',16\\)\\}<span>${label.replace(/[()]/g,'\\$&')}</span>`).test(hero),label);
  assert.ok(/id="kyteGirth"[^>]*>\$\{icon\('target',16\)\}<span>Measure its girth \(KYTE\)/.test(page),'the girth task too');
  assert.ok(/\.ti-id-actions \{[^}]*border: 1px solid var\(--color-border\);[^}]*background: var\(--color-surface-tint\);/.test(css),'a tinted, bordered panel');
  assert.ok(/\.ti-id-actions \.btn-quiet \{[^}]*border-color: var\(--color-border-input\)/.test(css),'a quiet button added later still has an edge');
  assert.ok(/\.ti-page \.tpg-top-actions \.btn \{[^}]*border-color: var\(--color-border-input\);[^}]*background: var\(--color-surface\)/.test(css),'Map, Share and Cite are outlined');
  assert.ok(/\.ti-copy \{[^}]*border: 1px solid var\(--color-border-input\)/.test(base),'Copy is outlined');
  assert.ok(page.includes('<span class="ti-task-go">Open in KYTE ${icon(\'arrow\',14)}</span>'),'each KYTE task says what it does');
  assert.ok(/@media print[\s\S]*\.ti-id-actions[\s\S]*display: none !important/.test(css),'the panel stays off paper');
}
// ---- The street-level photograph among the actions ----
{
  assert.ok(page.includes(`id="heroStreet"\${rec.streetview?.status==='ready'?'':' hidden'}>\${streetAction()}</div>`),'hidden until the tree has one');
  assert.ok(/function streetAction\(\)\{\s*const v=rec\.streetview\|\|\{\};if\(v\.status!=='ready'\)return '';/.test(page),'a tree without one shows nothing');
  assert.ok(page.includes('<span>Street-level photo (Mapillary)</span>')&&page.includes('Image: Mapillary contributors, CC BY-SA 4.0.'),'named and credited beside the button');
  assert.ok(/id="streetPhoto" href="\$\{esc\(v\.url\)\}" target="_blank" rel="noopener"/.test(page),'a link to Mapillary');
  assert.ok(page.includes("const a=$('#heroStreet');if(a){a.innerHTML=streetAction();a.hidden=!a.innerHTML;}"),'filled when the part arrives after the header');
  assert.ok(!/<img[^>]*(mapillary|streetview)/i.test(page),'linked, never shown: ALTO does not copy the photograph');
  assert.ok(page.includes('See this tree on Mapillary'),'the section under the aerial surveys keeps the full wording');
}
// ---- The map panel at laptop heights ----
{
  const rule=/@media \(max-height: 1000px\) and \(min-width: 761px\) \{([\s\S]*?)\n\}/.exec(map);
  assert.ok(rule,'the whole panel scrolls to a height of 1000 px: 1366x768 and 1440x900 are inside it, with room for a browser bar on a 1080p screen');
  for(const line of ['#explorer.lp { overflow-y: auto;','scroll-padding: calc(var(--control-md) + var(--space-2)) 0 72px;','#explorer.lp .lp-body { flex: none; overflow: visible; }','#explorer.lp .lp-drawers { position: sticky; top: 0;'])assert.ok(rule[1].includes(line),line);
  assert.ok(!map.includes('@media (max-height: 700px)'),'the old threshold is gone');
  assert.ok(/if \(panelDrawer && getComputedStyle\(explorer\)\.overflowY === "auto"\) explorer\.scrollTop = body\.offsetTop - explorer\.querySelector\("\.lp-drawers"\)\.offsetHeight;/.test(app),'an open drawer starts just under its buttons');
}
console.log('tool 0.2.18 actions: the tree page\'s action panel, the street-level button, the laptop-height map panel: ok');
