// Offline checks for tool 0.2.18: the tool reads data release 6.4 (Auckland Council's tree register, October 2026) and still
// reads release 6.3, as docs/v64_plan.md section 6 asks. Release 6.4 records come from the synthetic fixture
// (fixtures/tree-records-v64.json, make_v64_fixture.cjs: release 6.4 datasets on real release 6.3 records; the Council values
// are invented); release 6.3 records from the real v6.3 preview (fixtures/tree-records-v63.json).
// Usage: node pipeline/tool/test_release_v64.cjs
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const web=path.join(__dirname,'..','..','web')+'/';
globalThis.window=globalThis;
for(const f of ['alto-format.js','release-fields.js','palette.js','version.js','tree-id.js','sources.js','growth-form.js','record-links.js','tree-summary.js','alto-viz.js',
  'tree-details.js','species-names.js','credits.js'])require(web+f);
const FD=globalThis.ALTOFields,S=globalThis.ALTOSources,Id=globalThis.ALTOTreeId,C=globalThis.ALTOCredits,P=globalThis.ALTOPalette,G=globalThis.ALTOGrowthForm,RL=globalThis.ALTORecordLinks;
const R=require(web+'tree-record.js'),I=require(web+'tree-instrument.js'),Panel=require(web+'tree-panel.js'),A=require(web+'area.js'),Pr=require(web+'property.js');
const F64=require('./fixtures/tree-records-v64.json'),F63=require('./fixtures/tree-records-v63.json');
const read=f=>fs.readFileSync(web+f,'utf8');
const visible=h=>h.replace(/<[^>]+>/g,' ').replace(/&amp;/g,'&').replace(/\s+/g,' ').trim();
const ENV={siteRoot:'.',dataBase:'./data'};
const build=(F,n)=>{const t=F.trees[n];return R.assemble({id:t.id,record:t.record,schema:F.schema,members:t.members||[],memberCount:t.memberCount,metadata:F.metadata,env:{...ENV,metadata:F.metadata},props:t.props||null});};
const line=(rec,key)=>rec.lines.find(l=>l.key===key)||null;
const LINE='Auckland Council tree register (GeoMaps), retrieved 18 Oct 2026. Information sourced from Auckland Council and subject to copyright.';

// ---- the release: 6.4 read by its metadata; its methods page
assert.deepEqual(FD.release(F64.metadata),{label:'v6.4',number:6.4});
assert.equal(FD.methodsPage(F64.metadata),'v64-methods.html');
assert.equal(FD.methodsPage(F63.metadata),'v63-methods.html');
assert.equal(build(F64,'TZ69KK1G').release.methodsHref,'./v64-methods.html','the tree page links release 6.4\'s methods');
assert.ok(read('map-app.js').includes('a.href = `${SITE_ROOT}/${d.label.replace(".", "")}-methods.html`'),'About links the methods page of the release the metadata names');

// ---- tile fields: cst and nc (release-fields.js) and their map expressions
const ev=(e,p)=>{if(!Array.isArray(e))return e;const [op,...a]=e;switch(op){case 'get':return p[a[0]]??null;case 'coalesce':for(const x of a){const v=ev(x,p);if(v!==null&&v!==undefined)return v;}return null;
  case 'literal':return a[0];case 'in':return ev(a[1],p).includes(ev(a[0],p));case '==':return ev(a[0],p)===ev(a[1],p);case '!':return !ev(a[0],p);case 'all':return a.every(x=>ev(x,p));
  case 'any':return a.some(x=>ev(x,p));case 'to-number':{const v=ev(a[0],p);return v===null?ev(a[1]??0,p):Number(v);}
  case 'has':return p[a[0]]!==undefined&&p[a[0]]!==null;case '!=':return ev(a[0],p)!==ev(a[1],p);case 'zoom':return p.$zoom??12;
  case 'interpolate':{const z=ev(a[1],p),st=[];for(let i=2;i<a.length;i+=2)st.push([a[i],ev(a[i+1],p)]);if(z<=st[0][0])return st[0][1];
    for(let i=1;i<st.length;i++)if(z<=st[i][0]){const [z0,v0]=st[i-1],[z1,v1]=st[i];return v0+(v1-v0)*(z-z0)/(z1-z0);}return st[st.length-1][1];}
  case 'match':{const v=ev(a[0],p);for(let i=1;i<a.length-1;i+=2){const k=a[i];if(Array.isArray(k)?k.includes(v):k===v)return ev(a[i+1],p);}return ev(a[a.length-1],p);}
  case 'case':{for(let i=0;i<a.length-1;i+=2)if(ev(a[i],p))return ev(a[i+1],p);return ev(a[a.length-1],p);}default:throw new Error(op);}};
for(const [p,cst,nc] of [[{cst:'removed'},'removed',null],[{cst:'stump',nc:'council_removed'},'stump','council_removed'],[{nc:'which_crown'},null,'which_crown'],[{cst:'gone',nc:'x'},null,null],[{},null,null]]){
  assert.equal(FD.councilStatus(p),cst);assert.equal(FD.notCounted(p),nc);
  assert.equal(ev(FD.councilStatusExpr(),p),!!cst);assert.equal(ev(FD.notCountedExpr(),p),!!nc);
}
assert.equal(FD.notCountedText({nc:'which_crown'}),'Not counted as a separate tree: probably one of the crowns beside it.');
assert.equal(FD.notCountedText({}),null);
assert.deepEqual(FD.separateCounts(F64.metadata),{total:174690,whichCrown:171234,councilRemoved:3456},'dataset.counting_v64.not_counted, as assemble_v64.py writes it');
assert.equal(FD.separateCounts(F63.metadata),null,'release 6.3 has no separate counts');
assert.deepEqual(FD.separateCounts({dataset:{headline_totals:{trees:1,notCounted:5,notCountedWhichCrown:4,notCountedCouncilRemoved:1}}}),{total:5,whichCrown:4,councilRemoved:1},'the first draft\'s names still read');
assert.deepEqual(FD.separateCounts({dataset:{counting_v64:{not_counted:{which_crown:4,council_removed:1}}}}),{total:5,whichCrown:4,councilRemoved:1},'a total from its parts');
// Parcels: n_council_records_not_counted (products_v64.py); reasons only where a release gives them.
assert.deepEqual(FD.parcelNotCounted({n_council_records_not_counted:3}),{total:3,whichCrown:null,councilRemoved:null});
assert.deepEqual(FD.parcelNotCounted({n_not_counted:3,n_not_counted_which_crown:2,n_not_counted_council_removed:1}),{total:3,whichCrown:2,councilRemoved:1});
assert.equal(FD.parcelNotCounted({n_trees:4}),null);

// ---- sources: the October copy beside the June copy; three register entries, each matching both copies in their own words
{
  const cases=[[{source_primary:'tree_register_points',owner_class:'Auckland Transport'},'register_at'],[{source_primary:'council_tree_register_geomaps',owner_class:'Road Reserve Tree'},'register_at'],
    [{source_primary:'tree_register_points',owner_class:'Auckland Council Parks'},'register_parks'],[{source_primary:'council_tree_register_geomaps',owner_class:'Park Tree'},'register_parks'],
    [{source_primary:'council_tree_register_geomaps',owner_class:'Heritage Tree'},'register_parks'],[{source_primary:'tree_register_points',owner_class:null},'register_other'],
    [{source_primary:'council_tree_register_geomaps',owner_class:'Private Tree'},'register_other'],[{source_primary:'council_tree_register_geomaps',owner_class:'Developer Tree'},'register_other'],
    [{source_primary:'council_tree_register_geomaps',owner_class:'Undefined'},'register_other'],[{source_primary:'lidar_pointcloud_v5',crown_pilot:1},'lidar']];
  for(const [p,k] of cases){
    const c=S.classify(p);assert.equal(c.primary,k,JSON.stringify(p));
    assert.equal(ev(S.primaryExpr(),p),k,`primaryExpr ${JSON.stringify(p)}`);
    for(const src of S.ACTIVE.filter(s=>s.group==='council'&&s.key.startsWith('register')))assert.equal(ev(src.match,p),src.key===k,`${src.key} match on ${JSON.stringify(p)}`);
  }
  assert.equal(S.classify({source_primary:'council_tree_register_geomaps'}).register,'october');
  assert.deepEqual(S.dataset('council_tree_register_geomaps'),{name:'Auckland Council tree register (October 2026)',kind:'Council inventory',group:'council'});
  assert.equal(S.dataset('tree_register_points').name,'Auckland Council tree register (June 2026)');
  assert.deepEqual(['register_parks','register_at','register_other'].map(k=>S.source(k).label),['Council tree register · park','Council tree register · street','Council tree register · other or no owner']);
  assert.deepEqual(P.rows('source').slice(0,3).map(r=>r.label),['Council tree register · park','Council tree register · street','Council tree register · other or no owner'],'the legend uses the same words');
  // Status rows: the two release 6.4 rows only while release 6.4 or later is live; each shows only what it names.
  assert.deepEqual(S.statusRows(6.3).map(x=>x.key),['protected']);
  assert.deepEqual(S.statusRows(null).map(x=>x.key),['protected']);
  assert.deepEqual(S.statusRows(6.4).map(x=>x.key),['protected','council_status','not_counted']);
  assert.ok(ev(S.statusFilter(new Set(['council_status'])),{cst:'dead'})&&!ev(S.statusFilter(new Set(['council_status'])),{nc:'which_crown'}));
  assert.ok(ev(S.statusFilter(new Set(['not_counted'])),{nc:'council_removed'}));
  const k=S.classify({source_primary:'tree_register_points',cst:'stump',nc:'council_removed'});assert.deepEqual([k.councilStatus,k.notCounted],['stump','council_removed']);
}

// ---- the map: marks by shape and weight, the dashed ring layer, the filters and counts, About's separate counts
{
  const map=read('map-app.js'),html=read('index.html'),css=read('map.css');
  assert.ok(map.includes('id: "points-council-status"')&&map.includes('filter: ALTOFields.councilStatusExpr()')&&map.includes('mapIcon("dashed-ring", tok("--neutral-700"))'),'map: a dashed ring round each cst marker');
  assert.ok(map.includes('map.setFilter("points-council-status", withFilter(ALTOFields.councilStatusExpr()))'),'map: the rings follow the filters');
  // The marks as the map draws them (sources.js MARKS, which map-app.js's paint uses), evaluated on markers as release 6.4's
  // tiles carry them: P7 gives every new record marker crown_pilot 0, and a June record on a crown keeps crown_pilot 1.
  assert.ok(map.includes('function markerFill(colour) { return ALTOSources.MARKS.markerFill(colour, tok); }')&&map.includes('ALTOSources.MARKS.markerStrokeColour(colour, markStroke(key), tok)')
    &&map.includes('function markerStrokeWidth() { return ALTOSources.MARKS.markerStrokeWidth(); }')&&map.includes('function pointOpacityExpr(mode) { return ALTOSources.MARKS.markerOpacity(mode); }')
    &&map.includes('"circle-opacity", pointOpacityExpr(mode)'),'map: the points layer draws sources.js MARKS, Data quality included');
  {
    const M=S.MARKS,tk=t=>`tok(${t})`,COL='SRC_COLOUR',HAIR='HAIRLINE';
    const draw=(p,{mode='source',zoom=12}={})=>{const q={...p,$zoom:zoom};return {fill:ev(M.markerFill(COL,tk),q),stroke:ev(M.markerStrokeColour(COL,HAIR,tk),q),
      width:+ev(M.markerStrokeWidth(),q).toFixed(2),opacity:ev(M.markerOpacity(mode),q),ring:ev(FD.councilStatusExpr(),q)};};
    const reg={source_primary:'council_tree_register_geomaps',owner_class:'Road Reserve Tree'},june={source_primary:'tree_register_points',owner_class:'Auckland Transport'};
    const counted=draw({...reg,crown_pilot:1}),noCrown=draw({...reg,crown_pilot:0});
    assert.deepEqual(counted,{fill:COL,stroke:HAIR,width:0.6,opacity:0.94,ring:false},'a counted marker on a crown: filled, hairline');
    assert.deepEqual(noCrown,{fill:'tok(--neutral-0)',stroke:COL,width:1.3,opacity:0.94,ring:false},'a counted record with no crown: hollow, outlined in its colour');
    // Not counted (nc): faded in its colour, with a dark outline, also where it has no crown (every new record marker).
    for(const p of [{...reg,crown_pilot:0,nc:'which_crown'},{...june,crown_pilot:0,nc:'which_crown'}]){
      const d=draw(p);
      assert.deepEqual(d,{fill:COL,stroke:'tok(--neutral-700)',width:1.5,opacity:0.42,ring:false},`nc which_crown: ${JSON.stringify(p)}`);
      assert.notDeepEqual([d.fill,d.stroke,d.opacity],[noCrown.fill,noCrown.stroke,noCrown.opacity],'nc differs from a counted record with no crown');
      assert.equal(draw(p,{mode:'evidence'}).opacity,0.42,'nc stays faded in Data quality');
      assert.equal(draw(p,{zoom:18}).width,2.8);
    }
    // Council status (cst): a dashed ring; on a crown the marker stays filled (plan 2.3: a counted tree), without one it is hollow.
    assert.deepEqual(draw({...june,crown_pilot:1,cst:'removed'}),{...counted,ring:true},'cst on a crown: filled, with the dashed ring');
    assert.deepEqual(draw({...reg,crown_pilot:1,cst:'stump'}),{...counted,ring:true},'an October status record on a crown: filled, with the ring');
    assert.deepEqual(draw({...june,crown_pilot:0,cst:'removed',nc:'council_removed'}),{fill:'tok(--neutral-0)',stroke:'tok(--neutral-700)',width:1.5,opacity:0.42,ring:true},
      'cst with no crown (nc council_removed): hollow, faded, dark outline, dashed ring');
    assert.equal(draw({...june,crown_pilot:1,cst:'dead',is_protected_notable:1}).stroke,'tok(--color-protected)','Schedule 10 keeps its ring');
    assert.equal(draw({...june,crown_pilot:0,nc:'which_crown',is_protected_notable:1}).stroke,'tok(--color-protected)');
    // Earlier releases (no nc, no cst) draw as before; detections fade by evidence tier outside Data quality.
    assert.deepEqual(draw({source_primary:'lidar_pointcloud_v5',crown_pilot:1,evidence_tier:'possible'}),{fill:COL,stroke:HAIR,width:0.3,opacity:0.46,ring:false});
    assert.equal(draw({source_primary:'lidar_pointcloud_v5',crown_pilot:1,evidence_tier:'possible'},{mode:'evidence'}).opacity,0.94);
  }
  assert.ok(map.includes('ALTOSources.statusRows(ALTOFields.release(releaseMetadata)?.number ?? null)')&&map.includes('window.addEventListener("alto:release"'),'map: the status rows follow the live release');
  assert.ok(map.includes('counts.s_council_status')&&map.includes('counts.s_not_counted'),'map: each status row counts its markers in view');
  assert.ok(html.includes('id="notCountedCount"')&&map.includes('ALTOFields.separateCounts(m)')&&map.includes('"trees counted (the tree total)"'),'About: the tree total and the separate counts');
  assert.ok(/\.sw-status-ring \{[^}]*background: var\(--color-text-muted\)[^}]*outline: 1\.5px dashed/.test(css)&&/\.sw-faded \{[^}]*42%[^}]*border: 1\.5px solid var\(--sw\)/.test(css)
    &&css.includes('.dot-status-ring')&&css.includes('.dot-faded'),'legend and filter marks drawn as the map draws them: a filled dot in a dashed ring; a faded dot with a dark edge');
  const marks=P.rows('marks');
  for(const [k,mark] of [['council_status','status-ring'],['not_counted','faded']]){const r=marks.find(x=>x.key===k);assert.ok(r&&r.mark===mark&&r.fromRelease===6.4&&P.token?.(r.token)!==undefined,k);}
  assert.equal(marks.find(x=>x.key==='council_status').detail,'A dashed ring round the marker, which is hollow where no 2024 crown is linked; Auckland Council tree register, October 2026');
  assert.equal(marks.find(x=>x.key==='not_counted').detail,'Faded in the tree’s colour, with a dark outline; reported in a separate count');
  assert.ok(map.includes('PAL.marksFor(mode).filter(r => !r.fromRelease || ALTOFields.atLeast(releaseMetadata, r.fromRelease))'),'legend: the release 6.4 marks only while that release is live');
  // The Council recorded positions layer says which copies it holds.
  assert.equal(RL.copies(F64.metadata),'June and October 2026');assert.equal(RL.copies(F63.metadata),null);
  assert.ok(RL.legendNote(F64.metadata).includes('June and October 2026')&&RL.legendNote(F63.metadata)===null);
  assert.ok(map.includes('key === "positions" ? (ALTORecordLinks.legendNote(releaseMetadata) || L2.note)'));
  assert.ok(RL.tip({source:'council_tree_register_geomaps',status:'linked_high',distance_m:1.2}).includes('The Council tree register (October 2026) recorded the tree here.'));
}

// ---- the release 6.4 tree records
// A. A June record the Council marks Removed, on a 2024 crown: the status line, its October record as a data sheet.
{
  const rec=build(F64,'TW9QK0A0'),l=line(rec,'council_status');
  // status_v64's note, whole: it names its source and says which record it is about (plan 2.3's sentence).
  assert.equal(l.label,'Council status');
  assert.equal(l.text,'Auckland Council’s tree register (October 2026) lists this tree as Removed. Council record updated 4 Mar 2025. The Council record is 0.4 m from this one. The 2024 LiDAR survey shows a crown here.');
  assert.equal(l.links[0].href,'./v64-methods.html#council-status');
  assert.ok(!line(rec,'not_counted'),'a crown stays a counted tree');
  const withNote=(note,props)=>{const t=structuredClone(F64.trees.TW9QK0A0);t.record.datasets.council_status[0].note=note;
    return R.assemble({id:t.id,record:t.record,schema:F64.schema,members:t.members,memberCount:2,metadata:F64.metadata,env:ENV,props:props||t.props});};
  // status_v64 writes its note with a straight apostrophe: shown as written.
  assert.equal(line(withNote(l.text.replace('Council’s','Council\'s')),'council_status').text,l.text.replace('Council’s','Council\'s'));
  // An October-only status record on a crown (status_v64 note, copy "october") speaks of a tree at the crown: its hedge and
  // source stay, and the label never says this tree is a stump.
  {const oct='Auckland Council\'s tree register (October 2026) lists a tree at this crown as Stump. Council record updated 4 Mar 2025. The 2024 LiDAR survey shows a crown here.';
    const o=line(withNote(oct),'council_status');
    assert.deepEqual([o.label,o.text],['Council status',oct]);
    assert.ok(!/Stump/.test(o.label));}
  // The tile alone (cst, no council_status row read): a tree here, in the Council's word, never "this tree".
  {const t=structuredClone(F64.trees.TW9QK0A0);delete t.record.datasets.council_status;for(const m of t.members||[])delete m.datasets.council_status;
    const r=R.assemble({id:t.id,record:t.record,schema:F64.schema,members:t.members,memberCount:2,metadata:F64.metadata,env:ENV,props:{...(t.props||{}),cst:'stump'}});
    const x=line(r,'council_status');
    assert.deepEqual([x.label,x.text],['Council status','Auckland Council’s tree register (October 2026) lists a tree here as Stump.']);}
  // The map's sidebar draws the status rows before the release metadata arrives: the variable is declared before it.
  {const map=read('map-app.js');assert.ok(map.indexOf('releaseMetadata = null')>0&&map.indexOf('releaseMetadata = null')<map.indexOf('(function bindSidebarControls()'),'releaseMetadata is declared before the sidebar uses it');}
  assert.equal(rec.council.length,1);
  const c=rec.council[0],row=k=>c.rows.find(r=>r.key===k);
  assert.deepEqual([c.sap,c.owner,c.status],['1000900001','Road Reserve Tree','Removed']);
  assert.deepEqual(c.rows.map(r=>r.label),['SAP ID','Site','Owner','Status','Names as recorded','Type','Origin','Planted','Council record updated','Retrieved','Paired with','Link to a crown']);
  assert.equal(row('owner').sub,'The Council’s label');
  assert.equal(row('names').value,'Alectryon excelsus · Titoki');assert.equal(row('names').sub,'Council codes LC1, CC1');
  assert.equal(row('type').value,'Council: Evergreen');assert.equal(row('planted').value,'planting date not recorded');
  assert.equal(row('updated').value,'4 Mar 2025','the Council\'s last edit, as a New Zealand date');
  assert.equal(row('retrieved').value,'18 Oct 2026');
  assert.deepEqual([row('pair').value,row('pair').sub],['June 2026 record ACCT0175194','0.4 m away; same species'],'the June record by its own ID; name_agree on accepted names');
  assert.equal(row('link').value,'Paired with a June 2026 record: evidence on its tree');
  assert.equal(c.credit,LINE,'the Council\'s line under the record (council_licence.note)');
  assert.deepEqual(c.links.map(x=>x.text),['Council terms','GeoMaps terms']);
  assert.ok(!c.rows.some(r=>/protection|heritage/i.test(r.label)),'the Council\'s protection and heritage fields are never shown');
  // The page and the panel.
  const page=I.councilBlock(rec,{variant:'page'}),panel=Panel.render(rec,{treeUrl:'./tree.html?id=TW9QK0A0'});
  assert.ok(visible(page).startsWith('Auckland Council tree register, October 2026 SAP ID 1000900001 Site Synthetic Reserve Owner Road Reserve Tree'));
  assert.ok(visible(page).includes(LINE)&&page.includes('href="https://geomapspublic.aucklandcouncil.govt.nz/viewer/disclaimer/disclaimer.html" target="_blank" rel="noopener"'));
  assert.ok(panel.includes('id="tpCouncil"')&&visible(panel).includes('Council record Auckland Council tree register, October 2026')&&visible(panel).includes(LINE),'panel: the Council record section');
  // The panel's Council record block has the rows plan 6.3 lists for the tree page and the panel: SAP ID, site, owner and
  // status; the names and the accepted name; type and origin as supplied; the planted date; updated and retrieved; the June pair.
  {const pb=I.councilBlock(rec,{variant:'panel'});
    for(const k of ['sap','site','owner','status','names','type','origin','planted','updated','retrieved','pair'])assert.ok(pb.includes(`data-council="${k}"`),`panel: the ${k} row`);
    assert.ok(visible(pb).includes('Type Council: Evergreen'),'panel: "Council: Evergreen"');}
  // More October records than a block shows: the panel points to the tree page; the tree page lists the rest under a summary.
  {const many={...rec,council:Array.from({length:23},(_,i)=>({...rec.council[0],treeId:`akl_tree_crg_10009${String(i).padStart(5,'0')}`,sap:`10009${String(i).padStart(5,'0')}`,self:false}))};
    const pg=I.councilBlock(many,{variant:'page'}),pn=I.councilBlock(many,{variant:'panel'});
    assert.equal((pn.match(/class="ti-council"/g)||[]).length,2);assert.ok(visible(pn).includes('21 more Council records on this tree: on the tree page.'),'panel: the rest are on the tree page');
    assert.equal((pg.match(/class="ti-council"/g)||[]).length,23,'tree page: every record');
    assert.ok(!/on the tree page/.test(pg),'tree page: never points to itself');
    assert.ok(/<details class="ti-council-more"><summary>3 more Council records on this tree<\/summary>/.test(pg),'tree page: records beyond 20 under a summary');}
  assert.ok(panel.includes('<div class="tp-lines-slot"><ul class="ti-lines tp-lines"><li data-line="council_status" data-tone="warn"><b>Council status</b>'),'panel: the status line, in its slot');
  assert.ok(visible(panel).includes('Council status · Auckland Council’s tree register (October 2026) lists this tree as Removed.'),'panel: the whole sentence');
  // The record list names the copy, with its credit.
  const oct=rec.records.find(r=>r.treeId==='akl_tree_crg_1000900001');
  assert.ok(oct&&oct.source.name==='Auckland Council tree register (October 2026)'&&oct.credit.text===LINE);
  assert.equal(rec.records.find(r=>r.self).source.name,'Auckland Council tree register (June 2026)');
  const T=require(web+'tree-summary.js'),ids=T.from(F64.trees.TW9QK0A0.props,F64.trees.TW9QK0A0.record).ids;
  void ids;assert.ok(rec.identifiers.some(x=>x.kind==='Council tree register, October 2026 · SAP ID'&&x.code==='1000900001'),'identifiers: the SAP ID, named as the Council names it');
}
// A2. Release 6.4's re-run checks (checks_v64, P5 through P7: rows only where the result changed) replace release 6.3's
// height_check and link_check on the tree page, a cleared check included, so the page agrees with the tile's hchk and lchk.
{
  const t=F64.trees.TW9QK0A0,go=(rec,props)=>R.assemble({id:t.id,record:rec,schema:F64.schema,members:t.members,memberCount:2,metadata:F64.metadata,env:ENV,props:props??t.props});
  const H=(level,level_v63,change)=>({check:'height',scope:'pittosporum_ceiling',level,level_v63,change,rules:level?'taxon':null,note:level?'Taller than 1.1 times the published maximum for Pittosporum.':'Within the published maximum for Pittosporum.'});
  const L=(level,level_v63,change)=>({check:'link',scope:'name_v64',level,level_v63,change,rules:level?'r1':null,note:'The record names a small tree; the crown is 19 m tall.'});
  const flagged=structuredClone(t.record);flagged.datasets.height_check={level:'implausible',rules:'taxon',note:'v6.3 note'};
  assert.equal(line(go(flagged),'height_check')?.label,'Height not plausible','release 6.3\'s flag, without a re-run');
  const cleared=structuredClone(flagged);cleared.datasets.checks_v64=[H(null,'implausible','cleared')];
  assert.ok(!line(go(cleared,{...t.props,hchk:null}),'height_check'),'a check release 6.4 cleared shows no flag');
  const raised=structuredClone(t.record);raised.datasets.checks_v64=[H('check',null,'new_flag')];
  assert.deepEqual([line(go(raised),'height_check')?.label,line(go(raised),'height_check')?.text.startsWith('Taller than 1.1 times')],['Height to check',true],'a new flag');
  const link=structuredClone(t.record);link.datasets.link_check={level:'check',note:'v6.3'};link.datasets.checks_v64=[L('likely_different','check','changed')];
  assert.equal(line(go(link),'link_check')?.label,'Record and crown may be different trees','the re-run link level');
  const linkOk=structuredClone(link);linkOk.datasets.checks_v64=[L('ok','check','cleared')];
  assert.ok(!line(go(linkOk,{...t.props,lchk:null}),'link_check'),'a link check release 6.4 cleared');
}
// B. A June record marked Removed with no 2024 crown: labelled, never dropped; reported in a separate count.
{
  const rec=build(F64,'T3GH0GQC');
  assert.equal(line(rec,'council_status').label,'Council status');
  assert.ok(line(rec,'council_status').text.startsWith('Auckland Council’s tree register (October 2026) lists this tree as Removed.'));
  const n=line(rec,'not_counted');
  assert.equal(n.label,'Not counted as a separate tree');
  assert.equal(n.text,'Auckland Council’s tree register lists it as removed, a stump or dead, and the 2024 LiDAR survey shows no crown here. It keeps its number and records, and is reported in a separate count.');
  assert.equal(n.links[0].href,'./v64-methods.html#counting');
  assert.equal(rec.number,'T3GH0GQC','its number stays');
  assert.equal(rec.council.length,0,'no October record among the records read (a page reads it through council_status: R.octoberIds)');
  assert.deepEqual(R.octoberIds(F64.trees.T3GH0GQC.record),['akl_tree_crg_1000900002']);
}
// C. A new record marker left between crowns: its data sheet, its new number, reported in a separate count.
{
  const n=Object.keys(F64.trees).find(k=>F64.trees[k].id==='akl_tree_crg_1000900003'),rec=build(F64,n);
  assert.ok(Id.isNumber(n)&&rec.number===n&&rec.numberRole.minted==='20261019-v6.4');
  assert.equal(line(rec,'not_counted').text.split('.')[0],'Probably one of the crowns beside it');
  const c=rec.council[0],row=k=>c.rows.find(r=>r.key===k);
  assert.ok(c.self);
  assert.deepEqual([row('owner').value,row('status').value,row('planted').value,row('planted').sub],['Park Tree','Live','14 Jun 2011','The Council’s planting date']);
  assert.equal(row('link').value,'Left between crowns: probably one of the crowns beside it');
  assert.equal(rec.identity.category,'Council tree register · park');
  assert.equal(rec.records[0].source.name,'Auckland Council tree register (October 2026)');
}
// D. A crown whose marker is now its October record (linked high), and a planting date from the aerial photographs.
(async()=>{
  const t=F64.trees.TADY8HB7,rec=build(F64,'TADY8HB7');
  assert.equal(rec.id,'akl_tree_crg_1000900004');assert.equal(rec.number,'TADY8HB7','a change of representative never changes a number');
  assert.equal(rec.council[0].rows.find(r=>r.key==='link').value,'Linked to this crown');
  assert.ok(!line(rec,'planting'),'no date until the derived file is read');
  // Product planting as derived_v64.py writes it (planting_v1/index.json over one file), and as build_web_beta.py shards it
  // (planting_v1/by_number/: an index with every field of P8's and 256 files by tree number).
  const fnv=s=>{let h=2166136261;for(const b of new TextEncoder().encode(s))h=Math.imul(h^b,16777619)>>>0;return h;};
  const D='derived/metro-2026.10.19-pointcloud-v6.4/';
  const layouts={p8:{[D+'manifest.json']:{release:'metro-2026.10.19-pointcloud-v6.4',products:{planting:'planting_v1/index.json'}},[D+'planting_v1/index.json']:F64.planting.index,
      [D+'planting_v1/planting.json']:F64.planting.trees},
    built:{[D+'manifest.json']:{release:'metro-2026.10.19-pointcloud-v6.4',products:{planting:'planting_v1/by_number/index.json'}},
      [D+'planting_v1/by_number/index.json']:{...F64.planting.index,shards:256,path:'{shard}.json',file:'planting_v1/planting.json'}}};
  for(let i=0;i<256;i++)layouts.built[`${D}planting_v1/by_number/${i.toString(16).padStart(2,'0')}.json`]={};
  for(const [k,v] of Object.entries(F64.planting.trees))layouts.built[`${D}planting_v1/by_number/${(fnv(k)%256).toString(16).padStart(2,'0')}.json`][k]=v;
  const serve=files=>{globalThis.fetch=async url=>{const p=String(url).replace(/^\.\//,'').replace(/\?.*$/,'');const j=files[p];
    return j?{ok:true,status:200,arrayBuffer:async()=>new TextEncoder().encode(JSON.stringify(j)).buffer}:{ok:false,status:404,arrayBuffer:async()=>new ArrayBuffer(0)};};};
  // The method is the index's own (basis.text: derived_v64's planting_method, with the run's lags and test numbers), never a
  // sentence typed here.
  const PL_TEXT='First in the 2015 photos: Auckland 0.075m Urban Aerial Photos (2015–2016). Not in the 2010 photos: Auckland 0.075m Urban Aerial Photos (2010). '+F64.planting.index.basis.aerial_photos.text;
  assert.ok(/less 3 to 5 years, by the pair of photos/.test(PL_TEXT),'the fixture\'s method gives a lag by the pair of photos, as derived_v64 words it');
  for(const [name,files] of Object.entries(layouts)){
    R._internal.clearCache();serve(files);
    const r=build(F64,'TADY8HB7');await R.enrich(r,{...ENV,metadata:F64.metadata},{parts:['planting']});
    const pl=line(r,'planting');
    assert.ok(pl,name);
    assert.equal(pl.label,'Planted about 2011 (±5 years), from aerial photos',name);
    assert.equal(pl.text,PL_TEXT,name);
    assert.equal(pl.links[0].href,'./v64-methods.html#planting-dates');
  }
  await R.enrich(rec,{...ENV,metadata:F64.metadata},{parts:['planting']});
  assert.ok(visible(I.releaseLines(rec)).includes('Planted about 2011 (±5 years), from aerial photos · First in the 2015 photos'));
  // Entries in the other shapes the reader takes; a date before 2000 is never shown.
  assert.equal(R.plantingOf([2012,2015,2010],null).label,'Planted about 2012 (±5 years), from aerial photos');
  assert.equal(R.plantingOf([2012,2015,2010],null).text,'First in the 2015 photos. Not in the 2010 photos. Young-tree model (machine learning) on the colour aerial photos from 2000 on, with the 2016 LiDAR height (under 4 m then).');
  assert.equal(R.plantingOf({planted_about:1996,first_seen:2000,absent_in:null},null).status,'none');
  // The draft's product key (tree_planting, sharded by the build) is still read.
  R._internal.clearCache();serve({...layouts.built,[D+'manifest.json']:{release:'metro-2026.10.19-pointcloud-v6.4',products:{tree_planting:'planting_v1/by_number/index.json'}}});
  {const r=build(F64,'TADY8HB7');await R.enrich(r,{...ENV,metadata:F64.metadata},{parts:['planting']});assert.equal(r.planting.status,'ready','draft key');}
  R._internal.clearCache();serve(layouts.p8);
  // Another tree: no entry, no line (never "unknown").
  const other=build(F64,'TW9QK0A0');await R.enrich(other,{...ENV,metadata:F64.metadata},{parts:['planting']});
  assert.equal(other.planting.status,'none');assert.ok(!line(other,'planting'));
  // Release 6.4 while the planting dates are held: the manifest lists no planting product, so the tree page reads as it does without them.
  R._internal.clearCache();serve({[D+'manifest.json']:{release:'metro-2026.10.19-pointcloud-v6.4',products:{}}});
  {const r=build(F64,'TADY8HB7');await R.enrich(r,{...ENV,metadata:F64.metadata},{parts:['planting']});assert.equal(r.planting.status,'not_published');assert.ok(!line(r,'planting'),'held: no line');}
  R._internal.clearCache();serve(layouts.built);
  // Release 6.3 lists no planting product: not published, no line.
  const r63=build(F63,'TADY8HB7');await R.enrich(r63,{...ENV,metadata:F63.metadata},{parts:['planting']});
  assert.equal(r63.planting.status,'not_published');assert.ok(!line(r63,'planting'));
  // The tree page and the panel draw the line when it arrives.
  const tp=read('tree-page.js');
  assert.ok(tp.includes("R.enrich(rec,env,{parts:['imagery','place','photos','inat','streetview','planting'],onPart})")&&tp.includes("else if(name==='planting'){if(rec.planting?.status==='ready')refreshLines();}")&&tp.includes('<div id="heroLines">'),'tree page: the planting part and its line');
  assert.ok(read('map-app.js').includes('parts: ["context", "field", "planting"]')&&read('map-app.js').includes('profileBody.querySelector(".tp-lines-slot")'),'panel: the planting part and its line');

  // E. Several species on one crown, and the June name the October record replaced; the tree is named by its genus, from
  //    the October register.
  {const rec=build(F64,'T8AF3AE9');
    assert.deepEqual([line(rec,'several_species').label,line(rec,'several_species').text],['Several species recorded','Quercus palustris; Quercus robur']);
    assert.deepEqual([line(rec,'june_name').label,line(rec,'june_name').text],['Recorded in June 2026 as Quercus palustris',null]);
    assert.equal(rec.council[0].rows.find(r=>r.key==='pair').sub,'0.6 m away; same genus');
    assert.deepEqual([rec.summary.name.title,rec.summary.name.note],['Quercus sp.','Recorded by Auckland Council tree register'],'a genus several records share: the register, without its copy');}
  // F. The NZ Tree Register's name beside a Council name of another genus, credited in its own words; the Council name stays
  //    the tree's. With no register record named in the data, the line links the Register itself.
  {const rec=build(F64,'TDCFW11G'),l=line(rec,'nztr_name');
    assert.equal(l.label,'NZ Tree Register records it as Pinus radiata');
    assert.equal(l.text,'New Zealand Tree Register, New Zealand Notable Trees Trust');
    assert.deepEqual(l.links,[{text:'New Zealand Tree Register',href:'https://www.treeregister.nz/'}]);
    assert.equal(rec.summary.name.title,'Deodar cedar');}
  // I. The October name leads over a June name of another genus: the tree is named from the October record, which the
  //    page reads through council_pair, and the June name is a line.
  {const rec=build(F64,'T5JM9VFQ');
    assert.deepEqual([rec.summary.name.title,rec.summary.name.latin,rec.summary.name.note],['European ash','Fraxinus excelsior','Recorded by Auckland Council tree register (October 2026)']);
    assert.equal(rec.species.recorded.source,'Auckland Council tree register (October 2026)');
    assert.equal(line(rec,'june_name').label,"Recorded in June 2026 as Prunus serrulata 'Kanzan'");
    assert.equal(rec.council.length,1);}
  // J. A crown named only by the NZ Tree Register: named from the Register, credited and linked to its record.
  {const rec=build(F64,'TA2WKG3S'),l=line(rec,'nztr_species');
    assert.deepEqual([rec.summary.name.title,rec.summary.name.latin,rec.summary.name.note],['Monterey pine','Pinus radiata','Recorded by NZ Tree Register']);
    assert.deepEqual([l.label,l.text],['Species from the NZ Tree Register','New Zealand Tree Register, New Zealand Notable Trees Trust']);
    assert.deepEqual(l.links,[{text:'Register record AR/0811',href:'https://www.treeregister.nz/tree/view/811'}]);}
  // tree_species where the record read gives the species itself, or the species did not change: the record's own name.
  {const T=require(web+'tree-summary.js');
    assert.equal(T.speciesFromOther({sp:'Fraxinus excelsior',sp_v63:'Prunus serrulata',species_source:'council_register',species_record_id:'akl_tree_crg_1'},'akl_tree_crg_1'),null);
    assert.equal(T.speciesFromOther({sp:'Cedrus deodara',sp_v63:'Cedrus deodara',species_source:'council_register'},'x'),null);
    assert.equal(T.speciesFromOther({sp:'Agathis australis',sp_v63:'Agathis australis',species_source:'v63_kept'},'x'),null);
    assert.deepEqual(T.speciesFromOther({sp:null,sp_v63:'Quercus robur',several_line:'Several species recorded: Quercus robur; Ulmus procera',species_source:'council_register',species_rule:'october'},'x'),
      {common:null,latin:null,several:'Quercus robur; Ulmus procera',source:'council_register',note:'Recorded by Auckland Council tree register (October 2026)'},'species_rule names the copy when a release publishes it');
    assert.equal(T.speciesFromOther({sp:'Quercus sp.',sp_kind:'genus',sp_v63:'Quercus robur',species_source:'council_register',species_rule:'june'},'x').note,'Recorded by Auckland Council tree register (June 2026)');
    assert.equal(T.speciesFromOther({sp:'Ulmus procera',sp_v63:null,species_source:'ledger_species_correction'},'x').note,'Species from a reviewed correction');}
  // The October records a page reads beside the crown's listed ones (release 6.4 lists only earlier records there).
  {assert.deepEqual(R.octoberIds(F64.trees.TW9QK0A0.record),['akl_tree_crg_1000900001'],'council_pair and council_status name the same record once');
    assert.deepEqual(R.octoberIds(F64.trees.T5JM9VFQ.record),['akl_tree_crg_1000900006']);
    assert.deepEqual(R.octoberIds(F64.trees.TA2WKG3S.record),[],'a register record of another source is not loaded');
    assert.deepEqual(R.octoberIds(F64.trees.T5JM9VFQ.members[0]),[],'never itself');
    // load(): the record a number opens, its listed records, then the October records any of them points to.
    const TD=globalThis.ALTOTreeDetails,orig=TD.load,want=[];
    const recs={[F64.trees.T5JM9VFQ.id]:F64.trees.T5JM9VFQ.record,[F64.trees.T5JM9VFQ.members[0].tree_id]:F64.trees.T5JM9VFQ.members[0]};
    TD.load=async(base,version,id)=>{want.push(id);if(!recs[id])throw new Error('not found');return {schema:F64.schema,record:recs[id]};};
    try{
      const got=await R.load(F64.trees.T5JM9VFQ.id,{...ENV,metadata:F64.metadata},{resolved:{tree_id:F64.trees.T5JM9VFQ.id,status:'current'}});
      assert.deepEqual(want,[F64.trees.T5JM9VFQ.id,'akl_tree_crg_1000900006']);
      assert.equal(got.council.length,1);assert.equal(got.council[0].sap,'1000900006');
      assert.ok(got.records.some(r=>r.treeId==='akl_tree_crg_1000900006'),'the October record is in the record list');
      // A protected record stands for the tree and its June member holds the pair: the October record is read on a second pass.
      want.length=0;
      const prot=structuredClone(F64.trees.TZ69KK1G.record),june=structuredClone(F64.trees.T5JM9VFQ.record);
      prot.datasets.identity={...(prot.datasets.identity||{}),members_json:JSON.stringify([{tree_id:june.tree_id}])};
      recs[prot.tree_id]=prot;recs[june.tree_id]=june;
      const g2=await R.load(prot.tree_id,{...ENV,metadata:F64.metadata},{resolved:{tree_id:prot.tree_id,status:'current'}});
      assert.deepEqual(want,[prot.tree_id,june.tree_id,'akl_tree_crg_1000900006']);
      assert.equal(g2.council.length,1);
      // Within the cap: none past maxMembers.
      want.length=0;await R.load(prot.tree_id,{...ENV,metadata:F64.metadata},{members:1,resolved:{tree_id:prot.tree_id,status:'current'}});
      assert.deepEqual(want,[prot.tree_id,june.tree_id]);
    }finally{TD.load=orig;}}
  // G. The release 6.4 growth-form key.
  {const rec=build(F64,'TWB0Q29B');
    assert.equal(rec.identity.growthForm.wording,'Likely cabbage tree (model)');
    assert.equal(G.key(F64.trees.TWB0Q29B.props),'cabbage_tree');}
  // H. Trees with nothing new in release 6.4, and every release 6.3 record: no new line, no Council block.
  for(const n of ['TZ69KK1G','TWNHFK3H']){const rec=build(F64,n);assert.ok(!rec.lines.some(l=>['council_status','not_counted','several_species','june_name','nztr_name','planting'].includes(l.key)),n);assert.deepEqual(rec.council,[],n);}
  for(const n of Object.keys(F63.trees)){const rec=build(F63,n);
    assert.ok(!rec.lines.some(l=>['council_status','not_counted','several_species','june_name','nztr_name','planting'].includes(l.key)),`6.3 ${n}`);
    assert.deepEqual(rec.council,[],`6.3 ${n}`);
    // Both fixtures render on the panel and the page's records block.
    assert.ok(Panel.render(rec,{treeUrl:`./tree.html?id=${n}`}).includes('</article>'));}
  for(const n of Object.keys(F64.trees)){const rec=build(F64,n);assert.ok(Panel.render(rec,{treeUrl:`./tree.html?id=${n}`}).includes('</article>'),`6.4 ${n}`);I.councilBlock(rec,{variant:'page'});}
  // Text is escaped.
  {const t=structuredClone(F64.trees.TW9QK0A0);t.members[0].datasets.council_register.site='<b>x</b>';
    const rec=R.assemble({id:t.id,record:t.record,schema:F64.schema,members:t.members,memberCount:2,metadata:F64.metadata,env:ENV,props:t.props});
    assert.ok(I.councilBlock(rec).includes('&lt;b&gt;x&lt;/b&gt;'));}

  // ---- Area and property: Council records not counted separately, for each view, Auckland and each parcel
  {const feats=[{properties:{tree_id:'a',source_primary:'council_tree_register_geomaps',owner_class:'Park Tree',nc:'which_crown'}},{properties:{tree_id:'b',source_primary:'tree_register_points',cst:'removed',nc:'council_removed'}},
      {properties:{tree_id:'c',source_primary:'lidar_pointcloud_v5',crown_pilot:1}}];
    const a=A.summarise(feats);
    assert.deepEqual([a.notCounted,a.notCountedBy,a.councilStatus],[2,{which_crown:1,council_removed:1},1]);
    const view=visible(A.render(a,{kind:'view',title:'This view'}));
    assert.ok(view.includes('Council records not counted separately 2 1 between crowns; 1 removed, stump or dead with no 2024 crown; on the map; left out of the tree total'),view);
    assert.ok(!visible(A.render(A.summarise([feats[2]]),{kind:'view',title:'x'})).includes('not counted separately'),'none: no row');
    const region=visible(A.render(A.summarise([]),{kind:'region',title:'Auckland',totals:{markers:3612345,notCounted:FD.separateCounts(F64.metadata)}}));
    assert.ok(region.includes('Trees counted 3,612,345')&&region.includes('Council records not counted separately 174,690 171,234 between crowns; 3,456 removed, stump or dead with no 2024 crown'),region);
    assert.ok(visible(A.render(A.summarise([]),{kind:'region',title:'Auckland',totals:{markers:3574741}})).includes('Map markers 3,574,741'),'release 6.3: as before');
    // products_v64.py writes n_council_records_not_counted per parcel; reasons are shown where a release gives them.
    const prop={property:{n_trees:4,n_confident:4,n_uncertain:0,n_council_records_not_counted:3}};
    assert.ok(visible(A.render(A.summarise([]),{kind:'property',title:'1 Queen St',property:prop})).includes('Council records not counted separately 3 on the parcel; left out of its totals'));
    assert.equal(visible(Pr.notCountedNote(prop.property)),'Council records not counted separately: 3. They stay on the map and are left out of the parcel’s tree count and totals.');
    const prop2={property:{n_trees:4,n_confident:4,n_uncertain:0,n_not_counted:3,n_not_counted_which_crown:2,n_not_counted_council_removed:1}};
    assert.ok(visible(A.render(A.summarise([]),{kind:'property',title:'1 Queen St',property:prop2})).includes('Council records not counted separately 3 2 between crowns; 1 removed, stump or dead with no 2024 crown; on the parcel; left out of its totals'));
    assert.equal(visible(Pr.notCountedNote(prop2.property)),'Council records not counted separately: 3 (2 between crowns, probably one of the crowns beside them; 1 listed by the Council as removed, a stump or dead, with no 2024 crown). They stay on the map and are left out of the parcel’s tree count and totals.');
    assert.equal(Pr.notCountedNote({n_trees:4}),'','release 6.3 parcels: nothing');}

  // ---- the panel while a record reads: a street-list row not counted (property.js bind, then openProfile's fromTile), which
  // carries no source or owner, and a map marker. Row shapes as in the release's property_details (Q20): a June and an October record.
  {
    const rows=[{tree_id:'akl_tree_trp_ACCT0199041',distance_m:3,height_m:null,species_common:'Copper Sheen',evidence_tier:'stump'},
      {tree_id:'akl_tree_crg_xa5543f475a',distance_m:2.5,height_m:null,species_common:'Magnolia',evidence_tier:'which_crown'}];
    const opened=[],clicks=[],box={querySelectorAll:q=>q==='[data-property-tree]'?rows.map((t,i)=>({dataset:{street:'1',index:String(i)},addEventListener:(e,fn)=>clicks.push(fn)})):[]};
    Pr.bind(box,{street_trees:rows},{open:o=>opened.push(o)});clicks.forEach(fn=>fn());
    const env={...ENV,metadata:F64.metadata},quick=o=>R.fromTile(o,env),seen=o=>visible(Panel.render(quick(o),{treeUrl:'./tree.html'}));
    const [stump,between]=opened.map(quick);
    assert.equal(stump.loaded,false);
    assert.equal(I.eyebrow(stump.identity),'Council tree register','the register, and no owner the row does not carry');
    assert.equal(I.eyebrow(between.identity),'Council tree register');
    assert.ok(seen(opened[0]).includes('Council status · Auckland Council’s tree register (October 2026) lists a tree here as Stump.'),seen(opened[0]));
    assert.ok(seen(opened[1]).includes('Not counted as a separate tree · Probably one of the crowns beside it. It keeps its number and records, and is reported in a separate count.'),seen(opened[1]));
    assert.ok(visible(Panel.header(stump,{treeUrl:'./tree.html'})).includes('lists a tree here as Stump.'),'the first paint says it too');
    for(const o of opened)assert.ok(!/LiDAR-detected|other or no owner/.test(seen(o)),seen(o));
    // A map marker with an owner keeps its legend entry and says both lines; one with neither field shows no lines.
    const marker=quick({tree_id:'akl_tree_trp_x',source_primary:'tree_register_points',owner_class:'Auckland Transport',cst:'removed',nc:'council_removed'});
    assert.equal(I.eyebrow(marker.identity),'Council tree register · street');
    assert.deepEqual(marker.lines.map(l=>l.key),['council_status','not_counted']);
    const plain=quick({tree_id:'akl_tree_trp_y',source_primary:'tree_register_points',owner_class:'Auckland Transport'});
    assert.deepEqual(plain.lines,[]);assert.ok(!Panel.render(plain,{treeUrl:'./tree.html'}).includes('tp-lines-slot'));
    // A record that has been read and names no owner keeps the legend's words.
    const id='akl_tree_trp_z',read=R.assemble({id,record:{tree_id:id,datasets:{record:{source_primary:'tree_register_points'}}},env});
    assert.equal(I.eyebrow(read.identity),'Council tree register · other or no owner');
  }

  // ---- tree links and the search: a SAP ID opens its Council record's tree
  for(const raw of ['1000900003','SAP 1000900003','sap id: 1000900003','SAP#1000900003',' 1000900003. ','crg_1000900003','AKL_TREE_CRG_1000900003'])assert.equal(Id.normalise(raw),'akl_tree_crg_1000900003',raw);
  assert.equal(Id.normalise('AKL_TREE_CRG_X0A1B2C3D4E'),'akl_tree_crg_x0a1b2c3d4e','a record without a SAP ID, however typed');
  for(const raw of ['100090000','10009000031','SAP 12345'])assert.notEqual(Id.normalise(raw),'akl_tree_crg_'+raw.replace(/\D/g,''),raw);
  assert.ok(Id.looksLikeId('SAP 1000900003')&&Id.looksLikeId('akl_tree_crg_1000900003')&&!Id.looksLikeId('12 Queen Street'));
  assert.deepEqual(Id.searchEntry('SAP 1000900003'),{kind:'id',key:'akl_tree_crg_1000900003',label:'Open the Council record SAP ID 1000900003',meta:'SAP ID'});
  {const n=Object.keys(F64.trees).find(k=>F64.trees[k].id==='akl_tree_crg_1000900003');
    // The alias table resolves the record to its tree (release 6.4), and a SAP ID no tree carries says so in its own words.
    const fnvA=s=>{let h=0x811c9dc5;for(const b of new TextEncoder().encode(s)){h^=b;h=Math.imul(h,0x01000193)>>>0;}return h>>>0;};
    const shard=k=>{const h=fnvA(k)%65536;return `data/tree_ids/${(h>>8).toString(16).padStart(2,'0')}/${(h&255).toString(16).padStart(2,'0')}.json.gz`;};
    const tables={'data/tree_ids/schema.json':{bucket_algorithm:'fnv1a32_mod65536_hh_hh'},[shard('akl_tree_crg_1000900003')]:{akl_tree_crg_1000900003:[n,'akl_tree_crg_1000900003','current']}};
    globalThis.fetch=async url=>{const p=String(url).replace(/^\.\//,'').replace(/\?.*$/,'');const j=tables[p];
      return j?{ok:true,status:200,arrayBuffer:async()=>new TextEncoder().encode(JSON.stringify(j)).buffer}:{ok:false,status:404,arrayBuffer:async()=>new ArrayBuffer(0)};};
    const opts={base:'./data',version:'t',metadata:{derived_products:{tree_ids:'data/tree_ids/schema.json'}}};
    const r=await Id.resolve('SAP 1000900003',opts);
    assert.deepEqual([r.status,r.number,r.tree_id,r.relation],['current',n,'akl_tree_crg_1000900003','marker']);
    assert.equal(Id.describe(r).note,`SAP ID 1000900003 is tree ${n}.`);
    const u=await Id.resolve('1000900099',opts);
    assert.deepEqual([u.status,Id.describe(u).heading],['unknown','No tree has this SAP ID']);
    assert.equal(Id.describe(u).note,'SAP ID 1000900099 is not on any tree in this release (Auckland Council’s October 2026 register is in ALTO from release 6.4).');}

  // ---- credits: the October copy credited as the Council asks, wherever ALTO shows it
  assert.deepEqual(C.dataset('council_tree_register_geomaps').text,LINE);
  assert.equal(C.REGISTER_OCTOBER_ROW,'Tree Register: Auckland Council GeoMaps (Park Asset (Public View)), retrieved 18 October 2026. Information sourced from Auckland Council and subject to copyright. Used with the Council’s permission.');
  // The map's data credit names the October copy only while a release that uses it is live (a data rollback drops it again).
  assert.ok(C.text(C.MAP.data).includes('retrieved June 2026;')&&!C.text(C.MAP.data).includes('18 Oct 2026'),'before the release metadata is read: the June copy');
  assert.ok(C.text(C.dataFor(F64.metadata)).includes('retrieved June 2026 and 18 Oct 2026 (GeoMaps)'),'release 6.4: both copies');
  assert.equal(C.dataFor(F63.metadata),C.MAP.data,'release 6.3: the June copy only');
  assert.equal(C.dataFor(null),C.MAP.data,'no metadata: the June copy only');
  assert.ok(C.text(C.dataFor(F64.metadata)).length<=420,'one attribution string of at most 420 characters');
  {const map=read('map-app.js');
    assert.ok(map.includes('function applyReleaseFeatures(m) {\n      applyDataCredit(m);')&&map.includes('const text = ALTOCredits.dataFor ? ALTOCredits.dataFor(m) : DATA_CREDIT;')
      &&map.includes('attributionControl._updateAttributions?.();')&&(map.match(/attribution: dataCredit \}/g)||[]).length===3,'the map applies the release\'s credit to the tree, crown and parcel tiles');}
  {const cr=read('credits.html'),t=visible(cr);
    assert.ok(t.includes(C.REGISTER_OCTOBER_ROW)&&t.includes(C.REGISTER_OCTOBER_NOTE),'credits: the October row and the note under it');
    assert.ok(t.includes('Kept beside the October 2026 copy; 5,098 of its records are not in the October register.'),'credits: the June row\'s added sentence');
    assert.ok(/<li data-from-release="6\.4"><strong>Tree Register: Auckland Council GeoMaps/.test(cr)&&/<p class="note" data-from-release="6\.4">Council register information is indicative/.test(cr),'credits: listed once release 6.4 is live');
    assert.ok(t.includes('MapLibre GL JS 4.7.1 (BSD 3-Clause) and PMTiles 3.0.7 (BSD 3-Clause), loaded from unpkg.com'),'credits: the map libraries load as in 0.2.17.1');
    assert.ok(cr.includes('<a href="https://alto.org.nz/terms.html">ALTO’s terms</a>'),'credits: ALTO\'s own data under ALTO\'s terms (Tim, 29 Oct 2026)');
    // Plan 6.7: the height sources as corrected on 19 Oct (release_tools/v64_licences.py HEIGHT_FIXES and v63's providers).
    const hr=visible(cr.slice(cr.indexOf('<strong>Published maximum tree heights.</strong>'),cr.indexOf('</li>',cr.indexOf('<strong>Published maximum tree heights.</strong>'))));
    for(const w of ['Flora e Funga do Brasil (Jardim Botânico do Rio de Janeiro)','Native Hawaiʻi Plants (University of Hawaiʻi – Leeward Community College)',
      'PlantZAfrica (© South African National Biodiversity Institute)','Smithsonian Magazine (Sarah Kuta, “See the New Tallest Tree in Asia, a 335-Foot Cypress”)',
      'a U.S. Department of Agriculture blog post','read as the Internet Archive kept them','Monumental Trees is cited too, but its pages could not be read on 17 or 19 Oct 2026, so the heights taken from it are still to be confirmed'])
      assert.ok(hr.includes(w),`credits: published heights: ${w}`);
    assert.ok(!/giasi/i.test(hr),'credits: GIASI is not cited');}

  // ---- release 6.4's pages before its data: the tool goes live first, and stays live after a data rollback (plan 8). Every
  // link to the 6.4 methods page and the changelog's 6.4 data entry are listed only while release 6.4 or later is live.
  {const Gt=require(web+'release-gate.js');
    for(const f of fs.readdirSync(web).filter(f=>f.endsWith('.html')&&!['v64-methods.html','v65-methods.html'].includes(f))){   // tool 0.2.19: release 6.5's page is shown only once 6.5 is live
      const h=read(f);if(!h.includes('v64-methods.html'))continue;
      for(const m of h.matchAll(/href="\.\/v64-methods\.html"/g)){
        const before=h.slice(0,m.index),at=Math.max(before.lastIndexOf('<li'),before.lastIndexOf('<div')),tag=before.slice(at,before.indexOf('>',at)+1);
        assert.ok(/data-from-release="6\.4"/.test(tag)&&/\shidden\b/.test(tag),`${f}: its link to release 6.4 waits for that release (${tag})`);}
      assert.ok(h.includes('<script src="./release-gate.js?v=tool-0.2.18"></script>'),`${f}: loads release-gate.js`);
    }
    const els=v=>['6.4'].map(r=>({dataset:{fromRelease:r},hidden:true})),doc=e=>({querySelectorAll:()=>e});
    for(const [m,hidden] of [[F64.metadata,false],[F63.metadata,true],[{release:{data_release:'v6.5'}},false],[null,true]]){const e=els();Gt.apply(doc(e),m);assert.equal(e[0].hidden,hidden,JSON.stringify(m?.release||null));}
    const py=require('node:child_process').spawnSync('python3',['-c','import sys;sys.path.insert(0,sys.argv[1]);import build_web_beta as B;print(B.changelog_html(open(sys.argv[2]).read(),"0.2.18"))',__dirname,path.join(__dirname,'..','..','CHANGELOG.md')],{encoding:'utf8'});
    assert.equal(py.status,0,py.stderr);
    assert.ok(/<section data-from-release="6\.4" hidden><h3>v6\.4 \(19 October 2026\)<\/h3>[\s\S]*?<\/section>\n<h3>v6\.3 \(17 October 2026\)<\/h3>/.test(py.stdout),'changelog: the 6.4 data entry waits for release 6.4');
    assert.ok(py.stdout.includes('<script src="./release-gate.js?v=tool-0.2.18"></script>')&&!py.stdout.includes('&lt;!--'),'changelog: the gate script; the marker is not shown');}

  // ---- the growth-form keys mirror release_tools/v64_common.py (palm and cabbage tree, palm_type group)
  assert.deepEqual([G.WORDING.palm,G.WORDING.cabbage_tree,G.group('palm'),G.group('cabbage_tree')],['Likely palm (model)','Likely cabbage tree (model)','palm_type','palm_type']);
  {const T=require(web+'tree-summary.js');assert.equal(T.from({tree_id:'x',gf6:'cabbage_tree'},null).size.kind,'palm','a cabbage tree is drawn palm-shaped');
    assert.equal(T.from({tree_id:'x',gf6:'palm'},null).size.kind,'palm');}

  console.log('release 6.4: tile fields, register sources, map marks and filters, Council records and lines, planting dates, counting in Area and properties, SAP IDs, credits and growth-form keys checked on the v6.4 fixture and the v6.3 records');
})().catch(e=>{console.error(e);process.exit(1);});
