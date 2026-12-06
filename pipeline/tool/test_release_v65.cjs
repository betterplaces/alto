// Offline checks for tool 0.2.19: the tool reads data release 6.5's new datasets and reads releases 6.4 and 6.3 exactly as tool
// 0.2.18 did (it goes live on release 6.4's data first). Release 6.5 records come from the synthetic fixture
// (fixtures/tree-records-v65.json, make_v65_fixture.cjs: invented release 6.5 values on the release 6.4 fixture); releases 6.4
// and 6.3 from their fixtures, compared with tool 0.2.18's rendering (fixtures/render-0218-v63-v64.json, snapshot_records.cjs).
// Gates (docs/v65/WAVE2_GATES.md in AKL_trees): D7, D8, D9, the DBH label of the benefits, HB "when public", lean "when public"
// (LN2's move rule as the reader's floor, LN3), PD, C1, TL0's version.
// Usage: node pipeline/tool/test_release_v65.cjs
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process');
const web=path.join(__dirname,'..','..','web')+'/';
globalThis.window=globalThis;
for(const f of ['alto-format.js','release-fields.js','palette.js','version.js','tree-id.js','sources.js','growth-form.js','record-links.js','tree-summary.js','alto-viz.js',
  'tree-details.js','species-names.js','credits.js'])require(web+f);
const R=require(web+'tree-record.js'),I=require(web+'tree-instrument.js'),Panel=require(web+'tree-panel.js'),Gt=require(web+'release-gate.js'),Id=globalThis.ALTOTreeId;
const Snap=require('./snapshot_records.cjs');
const F65=require('./fixtures/tree-records-v65.json'),F64=require('./fixtures/tree-records-v64.json'),F63=require('./fixtures/tree-records-v63.json');
const read=f=>fs.readFileSync(web+f,'utf8');
const visible=h=>h.replace(/<(svg|code)[\s\S]*?<\/\1>/g,' ').replace(/<[^>]+>/g,' ').replace(/&amp;/g,'&').replace(/\s+/g,' ').trim();
const ENV={siteRoot:'.',dataBase:'./data'};
const build=(F,n,{record=null,props=undefined,live=null}={})=>{const t=F.trees[n];
  return R.assemble({id:t.id,record:record||t.record,schema:F.schema,members:t.members||[],memberCount:t.memberCount,metadata:F.metadata,env:{...ENV,metadata:F.metadata},props:props===undefined?t.props||null:props,live});};
const line=(rec,key)=>rec.lines.find(l=>l.key===key)||null;
const clone=x=>JSON.parse(JSON.stringify(x));
// tree-page.js KEYS of tool 0.2.19 (read from the page script, so the test follows the page).
const PAGE_KEYS=JSON.parse(read('tree-page.js').match(/const KEYS=(\[[^\]]*\])/)[1].replace(/'/g,'"'));
const page=rec=>I.strip(rec,PAGE_KEYS,{id:'pgPop',cls:'ti-band-page'})+I.fieldRows(rec);
const sentences=t=>String(t).split(/(?<=[.;:])\s+/);
// A value as release 6.4's, once the release it is shown in is read as 6.4 ("v6.5", "release 6.5" are the only differences allowed).
const sameRelease=x=>JSON.stringify(x).replace(/v6\.5/g,'v6.4').replace(/release 6\.5/g,'release 6.4');
// What a value shows: its label, number, text, kind and range (its provenance names the release and its date).
const shown=q=>q?{key:q.key,label:q.label,value:q.value,text:q.text,kind:q.kind,range:q.range,rangeLabel:q.rangeLabel??null,rangeNote:q.rangeNote??null}:null;
const V65_KEYS=['dbh_v65','height_v65','checks_v65','link_v65','lineage','status_labels','genus_suggestion','tree_position_v65','record_candidates'];

(async()=>{
  // ---- TL0: the version this build names
  assert.equal(globalThis.ALTOVersion.TOOL.version,'0.2.19');
  assert.ok(read('credits.html').includes('<div><dt>Tool</dt><dd>0.2.19</dd></div>'));

  // ---- releases 6.4 and 6.3 read exactly as tool 0.2.18 drew them (record, key measurements, field rows, lines, panel)
  {
    const want=require('./fixtures/render-0218-v63-v64.json'),got=await Snap.snapshot();
    assert.equal(Object.keys(want.trees).length,123,'41 records, each plain, with a KYTE reading and with a field measurement');
    const diff=Object.keys(want.trees).flatMap(k=>Object.keys(want.trees[k]).filter(p=>got[k]?.[p]!==want.trees[k][p]).map(p=>`${k} ${p}`));
    assert.deepEqual(diff,[],'tool 0.2.19 draws every release 6.3 and 6.4 record as tool 0.2.18 did');
    // The page's new keys exist only with a release 6.5 dataset: its band is 0.2.18's on every such record.
    for(const [F,set] of [[F64,'F64'],[F63,'F63']])for(const n of Object.keys(F.trees)){
      const rec=build(F,n);
      assert.equal(I.strip(rec,PAGE_KEYS,{id:'pgPop',cls:'ti-band-page'}),I.strip(rec,Snap.PAGE_KEYS_0218,{id:'pgPop',cls:'ti-band-page'}),`${set} ${n}: the band as in 0.2.18`);
      assert.ok(!V65_KEYS.some(k=>F.trees[n].record.datasets[k]),'no release 6.5 dataset in the older fixtures');
    }
  }

  // ---- dbh_v65: the estimate, its 80% interval, no measuring height (D9); release 6.4's estimate kept (D7); the benefits' input
  const base=build(F64,'TW9QK0A0'),plain=build(F65,'V65_PLAIN'),M=plain.measures;
  {
    const td=M.trunkDiameter;
    assert.equal(td.kind,'model');assert.equal(td.value,30.2);assert.equal(td.label,'Trunk diameter');assert.equal(td.v65,true);
    assert.deepEqual([td.range.low,td.range.high,td.range.text],[24.5,37.1,'25–37 cm']);
    assert.equal(I.rangeText(td),'Likely range (8 in 10) 25–37 cm');
    assert.match(td.measuringHeight,/^Measuring height not stated by the scan’s supplier/);
    assert.match(td.provenance.note,/Measuring height not stated by the scan’s supplier/i);
    assert.match(td.provenance.note,/which stem measure the estimate stands for is not stated by the source/,'multi-stem: what the value means');
    assert.match(td.provenance.source,/Greehill’s 2025 street-tree survey for Auckland Council/,'the survey and the Council credited');
    const card=visible(I.metric(plain,'trunkDiameter'));
    assert.ok(card.startsWith('Trunk diameter 30 cm'),card);
    for(const t of [td.label,td.text,td.provenance.note,td.provenance.uncertainty.text,I.line(td),card,visible(Panel.render(plain,{treeUrl:'tree.html'}))])
      for(const s of sentences(t))if(/release 6\.5|Trunk diameter 30 cm|30 cm/.test(s))assert.ok(!/1\.4\s*m/.test(s),`D9: no 1.4 m beside the release 6.5 estimate: ${s}`);
    // D7: release 6.4's estimate, labelled as that release's, the value 0.2.18 showed.
    const e64=M.trunkEstimate64;
    assert.match(e64.label,/release 6\.4 estimate/);assert.equal(e64.value,base.measures.trunkDiameter.value);assert.deepEqual(e64.range,base.measures.trunkDiameter.range);
    // The benefits' input (gate "DBH behind the benefits").
    assert.equal(M.trunkBenefits.label,'Trunk diameter used for the benefit estimates');
    assert.equal(M.trunkBenefits.value,F65.trees.V65_PLAIN.record.datasets.services.dbh_cm_est);
    // Root space and the benefits stay on release 6.4's values (no protection-zone value from the new estimate, G2; benefits not recomputed).
    for(const k of ['rootProtection','benefits','carbonStored','stormwater','lifeStage','replacementYears','crownReplacement'])
      assert.equal(sameRelease(shown(M[k])),JSON.stringify(shown(base.measures[k])),`${k}: as in release 6.4`);
    assert.equal(sameRelease(plain.roots),JSON.stringify(base.roots),"root space as in release 6.4");
    const strip=visible(page(plain));
    assert.ok(strip.indexOf('Trunk diameter 30 cm')<strip.indexOf('Trunk diameter at 1.4 m, release 6.4 estimate')&&strip.indexOf('release 6.4 estimate')<strip.indexOf('Trunk diameter used for the benefit estimates'),'order: the estimate, release 6.4\'s, the benefits\' input');
    assert.ok(!/none for this record/.test(strip),'nothing listed missing');
  }
  // A flagged estimate: the reasons in words (an unknown reason left out), no warning tone, its own flag.
  {
    const f=build(F65,'V65_FLAGGED').measures.trunkDiameter;
    assert.equal(f.flag,'outside_fitted_range');
    assert.equal(f.flagText,'Outside the range the model was fitted on (taller than the trees it was fitted on; genus unknown, or too few of its genus among the fitting trees); read the range as a guide only.');
    assert.ok(f.provenance.note.endsWith(f.flagText)&&!/not_a_word/.test(JSON.stringify(R.toJSON({f}))));
    assert.match(I.line(f),/outside the range it was fitted on/);
  }
  // No 80% interval stored: no range (never another interval under the 8 in 10 label); the stated stem measure.
  {
    const d=build(F65,'V65_DBHONLY').measures.trunkDiameter;
    assert.equal(d.range,null);assert.equal(d.rangeNote,'No range stored for this value');assert.equal(I.rangeText(d),'No range stored for this value');
    assert.match(d.provenance.note,/as the source states it: the largest stem/);
  }

  // ---- D8: a measured trunk stays first, with its tape height, and the estimates stay beside it (0 exceptions)
  {
    const entry={kind:'trunk_diameter',value_cm:21.5,n_measurements:6,n_teams:3,n_classes:2,spread_cm:2.0,height_m:1.3,method:'diameter tape',date_from:'2026-10-28',date_to:'2026-10-30',
      by:'Example school students, Years 4–6',review:'checked by the ALTO team',ref:'TEST-1'};
    globalThis.fetch=async url=>/measurements_v1\.json/.test(String(url))?{ok:true,status:200,arrayBuffer:async()=>new TextEncoder().encode(JSON.stringify({version:'field_measurements_v1',updated:'2026-11-03',trees:{TW9QK0A0:[entry]}})).buffer}
      :{ok:false,status:404,arrayBuffer:async()=>new ArrayBuffer(0)};
    let exceptions=0;
    const r=build(F65,'V65_PLAIN');R._internal.clearField();await R.enrich(r,{...ENV,metadata:F65.metadata},{parts:['field']});
    const td=r.measures.trunkDiameter,est=r.measures.trunkEstimate;
    if(!(td.kind==='measured'&&td.value===21.5&&td.label==='Trunk diameter at 1.3 m'))exceptions++;
    if(!(est?.v65&&est.label==='Trunk diameter, release 6.5 estimate'&&est.value===30.2))exceptions++;
    if(!r.measures.trunkEstimate64)exceptions++;
    const fr=visible(I.fieldRows(r));
    if(!(fr.startsWith('Measured 21.5 cm Diameter tape at 1.3 m')&&fr.indexOf('Measured 21.5 cm')<fr.indexOf('ALTO estimate 30 cm')))exceptions++;
    const k=build(F65,'V65_PLAIN');R.setLive(k,{diameter_cm:24.4,circumference_cm:null,measuring_height_m:1.4,observed_on:'2026-10-21'},{...ENV,metadata:F65.metadata});
    const kt=k.measures.trunkDiameter,ke=k.measures.trunkEstimate65;
    if(!(kt.kind==='measured'&&kt.value===24.4&&/Diameter tape at 1\.4 m above the ground/.test(kt.provenance.method.text)))exceptions++;
    if(!(ke?.v65&&ke.value===30.2&&k.measures.trunkEstimate64))exceptions++;
    const ks=visible(page(k));
    if(!(ks.indexOf('Trunk diameter at 1.4 m 24.4 cm')>=0&&ks.indexOf('Trunk diameter at 1.4 m 24.4 cm')<ks.indexOf('Trunk diameter, release 6.5 estimate 30 cm')))exceptions++;
    assert.equal(exceptions,0,'D8 exceptions');
    // Root space follows the measured trunk, as in 0.2.18.
    assert.ok(Math.abs(k.measures.rootProtection.value-2.928)<1e-9);
  }

  // ---- height_v65: the height as surveyed stays the height; the corrected height beside it
  {
    const h=M.height,c=M.heightCorrected;
    assert.equal(h.label,'Height as surveyed (2024 LiDAR)');assert.equal(h.value,base.measures.height.value);
    assert.equal(plain.summary.size.height,base.summary.size.height,'comparisons, maxima and checks read the surveyed height');
    assert.equal(plain.maximaBlocked,base.maximaBlocked);
    assert.equal(c.value,15.1);assert.equal(c.kind,'model');assert.equal(I.rangeText(c),'Likely range (9 in 10) 13.6–16.9 m');
    assert.match(c.provenance.note,/the median offset for its genus/);
    assert.ok(visible(I.metric(plain,'height')).startsWith('Height as surveyed (2024 LiDAR) 14.3 m'));
    assert.ok(visible(I.metric(plain,'heightCorrected')).startsWith('Corrected height 15.1 m'));
    const fl=build(F65,'V65_FLAGGED').measures.heightCorrected;
    assert.match(fl.provenance.note,/the median offset of all scanned trees \(genus not known\)/);assert.equal(fl.flag,'outside_fitted_range');
    assert.equal(build(F65,'V65_BAD').measures.heightCorrected,undefined,'an unknown basis gives no corrected height');
  }

  // ---- HB: a height whose highest returns are a structure (rule structure, level implausible)
  {
    const s=build(F65,'V65_STRUCT'),l=line(s,'height_check');
    assert.equal(l.label,'Listed height is not this tree’s');assert.equal(l.tone,'warn');assert.equal(l.href,'./v65-methods.html#height-structure');
    assert.equal(l.text,'The highest LiDAR returns over this crown are a structure (a building, pole or wire), not the tree. The listed height, 33.5 m, is kept as surveyed and is not the tree’s height. Left out of comparisons, maxima, property tallest tree, estimates and totals.');
    for(const k of ['trunkDiameter','trunkEstimate64','trunkEstimate65','trunkBenefits','heightCorrected','rootProtection','benefits','carbonStored','stormwater','replacementYears'])assert.equal(s.measures[k],undefined,`structure: no ${k}`);
    assert.equal(s.measures.height.value,33.51,'the raw height stays');assert.match(s.measures.height.caution,/structure/);
    assert.ok(s.maximaBlocked);
    assert.match(visible(page(s)),/Trunk diameter at 1\.4 m: none for this record \(withheld: the listed height is not this tree’s\)/);
    // The same rule read from a checks_v64-shaped row; and without the stored reason the release 6.5 estimate still stays out.
    const r2=clone(F65.trees.V65_STRUCT.record);r2.datasets.checks_v64=r2.datasets.checks_v65;delete r2.datasets.checks_v65;
    assert.equal(line(build(F65,'V65_STRUCT',{record:r2}),'height_check').label,'Listed height is not this tree’s');
    const r3=clone(F65.trees.V65_STRUCT.record);r3.datasets.benefits.withheld_reason=null;r3.datasets.size.withheld_reason=null;
    const s3=build(F65,'V65_STRUCT',{record:r3,props:{...F65.trees.V65_STRUCT.props,hchk:null}});
    assert.ok(!s3.measures.trunkDiameter?.v65&&!s3.measures.heightCorrected,'no release 6.5 estimate on a structure crown');
    // Release 6.3's own implausible wording is unchanged.
    assert.equal(line(build(F63,'T6Z3DYC8'),'height_check').label,'Height not plausible');
  }

  // ---- record and crown link in plain words; public tiers only
  {
    assert.deepEqual([line(plain,'link_tier').label,line(plain,'link_tier').text],['Record and crown link','Checked and confirmed in release 6.5.']);
    assert.equal(line(build(F65,'V65_FLAGGED'),'link_tier').text,'As published in release 6.4.');
    assert.equal(line(build(F65,'V65_COUNCIL'),'link_tier').text,'Checked and confirmed in release 6.5. This record lies outside every mapped crown: its marker is at the Council’s recorded position.');
    assert.equal(line(build(F65,'V65_BAD'),'link_tier'),null,'an automatic link is not a public tier');
    assert.equal(line(plain,'link_tier').links[0].href,'./v65-methods.html#links');
  }
  // ---- merged, split and drawn tree numbers (C00356 a merge, C00357 a tree drawn at review; the split's event is invented)
  {
    const m=line(build(F65,'V65_MERGED'),'tree_numbers');
    assert.equal(m.text,'T8MERGE4 was merged into this tree in release 6.5 (correction C00356). T7MERGE5 was merged into this tree in release 6.5 (correction C00356).');
    assert.deepEqual(m.links.map(x=>x.text),['T8MERGE4','T7MERGE5','Corrections']);assert.equal(m.links[0].href,Id.url('T8MERGE4'));
    const sp=build(F65,'V65_SPLIT');
    assert.equal(sp.number,'T5NEW009');assert.equal(line(sp,'tree_numbers').text,'A new tree number in release 6.5: split from T5JM9VFQ (correction C99001).');
    const dr=build(F65,'V65_DRAWN'),dl=line(dr,'tree_numbers');
    assert.equal(dr.number,F65.trees.V65_DRAWN.record.datasets.tree_number.number);
    assert.equal(dl.text,'A new tree number in release 6.5: a crown drawn at review (correction C00357).');
    assert.deepEqual(dl.links.map(x=>x.text),['Corrections'],'a drawn tree names no other number');
    assert.equal(line(build(F65,'V65_BAD'),'tree_numbers'),null,'no line from a malformed row');
  }
  // ---- still standing? (KYTE, accepted visits, month only)
  {
    const g=line(build(F65,'V65_GONE'),'still_standing');
    assert.deepEqual([g.label,g.tone,g.text],['Still standing?','warn','Reported gone at a KYTE ground visit, November 2026. The marker, number and records stay.']);
    assert.equal(line(build(F65,'V65_BAD'),'still_standing'),null,'another source, a month in words or an unknown label: no line');
    const only=clone(F65.trees.V65_GONE.record);only.datasets.status_labels=[{status_label:'standing',source:'kyte',month:'2026-09'}];
    assert.equal(line(build(F65,'V65_GONE',{record:only}),'still_standing'),null,'"standing" is not a status label');
  }
  // ---- genus suggestion: labelled as a suggestion with its score band; the name and species lines unchanged
  {
    const s=line(plain,'genus_suggestion');
    assert.equal(s.label,'Genus suggested by the aerial-photo model');
    assert.equal(s.text,'Possibly Quercus, oak (model), score 0.92 or more. A machine-learning suggestion from aerial photographs, not a recorded species. '+
      'The model was trained on trees that include Greehill’s 2025 street-tree survey for Auckland Council.','with its score band and the credit to the Council’s 2025 scans (decision 1)');
    assert.deepEqual(plain.identity,base.identity,'the title and names as in release 6.4');
    assert.equal(line(build(F65,'V65_BAD'),'genus_suggestion'),null);
  }
  // ---- nearby crowns and records (record_candidates; Tim's option A, 22 Nov 2026): a record left between crowns names them as
  // links, never as a match; the crown names the record back; nothing linked, merged or removed
  {
    const C2=F65.trees.V65_BETWEEN.record.datasets.record_candidates.find(e=>e.rank===2).other_number;
    const plainRec=build(F64,'TV64C01V'),bw=build(F65,'V65_BETWEEN'),nl=line(bw,'nearby_crowns');
    assert.equal(plainRec.identity.badges.find(b=>b.key==='unlinked').label,'No crown linked','release 6.4: the bare badge');
    const ub=bw.identity.badges.find(b=>b.key==='unlinked');
    assert.equal(ub.label,`Between TADY8HB7 and ${C2}`,'rank order, whatever the row order');
    assert.deepEqual(ub.parts.filter(p=>p.href).map(p=>[p.text,p.href]),[['TADY8HB7',Id.url('TADY8HB7')],[C2,Id.url(C2)]]);
    const bh=I.badges(bw,{recordsHref:'#m-records'});
    assert.ok(bh.includes(`Between <a href="${Id.url('TADY8HB7')}">TADY8HB7</a> and <a href="${Id.url(C2)}">${C2}</a>`),bh);
    assert.ok(!/No crown linked</.test(bh),'the bare badge is replaced');
    assert.deepEqual([nl.label,nl.tone],['Nearby crowns',null]);
    assert.equal(nl.text,`No crown is linked to this record. Crowns nearest its recorded position: TADY8HB7 (edge 1.9 m away) and ${C2} (edge 2.3 m away). `+
      'These are nearby crowns, not a match: the record may be one of these trees, or none of them.');
    assert.deepEqual(nl.links.map(l=>l.text),['TADY8HB7',C2]);
    // Nothing else moves: the record keeps its counting line, its evidence row and its missing-values sentence.
    assert.ok(line(bw,'not_counted'),'still not counted as a separate tree');
    assert.equal(I.evidence(bw).link,'no crown linked');
    assert.deepEqual(bw.identity.title,plainRec.identity.title);
    const one=build(F65,'V65_NEAR_ONE'),ol=line(one,'nearby_crowns');
    assert.equal(one.identity.badges.find(b=>b.key==='unlinked').label,'Near TADY8HB7');
    assert.deepEqual([ol.label,ol.text],['Nearby crown','No crown is linked to this record. Crown nearest its recorded position: TADY8HB7 (recorded position inside it). '+
      'This is a nearby crown, not a match: the record may or may not be this tree.']);
    // The crown's page: the record named back, as a link.
    const nb=line(build(F65,'V65_NEARBY'),'nearby_records');
    assert.deepEqual([nb.label,nb.tone,nb.text],['Another Council record here',null,
      'TV64C01V (recorded position 1.9 m outside this crown), possibly this tree. It is not linked to a crown: it keeps its own marker and number, and is not counted as a separate tree.']);
    assert.deepEqual(nb.links,[{text:'TV64C01V',href:Id.url('TV64C01V')}]);
    {const r=clone(F65.trees.V65_NEARBY.record);r.datasets.record_candidates=[{role:'nearby_record',other_number:'TV64C01V',rank:1,edge_distance_m:0.03}];
      assert.match(line(build(F65,'V65_NEARBY',{record:r}),'nearby_records').text,/^TV64C01V \(recorded position under 0\.1 m outside this crown\)/,'never 0.0 m');}
    const n2=line(build(F65,'V65_NEARBY_TWO'),'nearby_records');
    assert.deepEqual([n2.label,n2.text],['Other Council records here',`TV64C01V (recorded position 1.9 m outside this crown) and ${C2} (recorded position inside this crown), each possibly this tree. `+
      'They are not linked to a crown: each keeps its own marker and number, and is not counted as a separate tree.']);
    assert.ok(visible(Panel.render(build(F65,'V65_NEARBY'),{treeUrl:'tree.html'})).includes('Another Council record here'),'the map panel shows it too');
    assert.ok(visible(Panel.render(bw,{treeUrl:'tree.html'})).includes(`Between TADY8HB7 and ${C2}`),'and the record\'s badge');
    // Fails closed: every malformed row gives nothing, and the bare badge stays.
    const bad=build(F65,'V65_CAND_BAD');
    assert.equal(bad.identity.badges.find(b=>b.key==='unlinked').label,'No crown linked');
    assert.equal(line(bad,'nearby_crowns'),null);assert.equal(line(bad,'nearby_records'),null,'a crown\'s row on a record gives nothing');
    const cc=build(F65,'V65_CAND_CROWN');
    assert.equal(line(cc,'nearby_crowns'),null,'a record\'s row on a crown gives nothing');
    assert.ok(!cc.identity.badges.some(b=>b.key==='unlinked'));
    assert.equal(R.v65.candidateRows({record:{datasets:{tree_number:{number:'TV64C01V'},record_candidates:[1,2,3,4].map(r=>({role:'nearby_crown',other_number:[ 'TADY8HB7',C2,'T8MERGE4','T7MERGE5'][r-1],rank:r,edge_distance_m:null}))}}},'nearby_crown').length,
      R.v65.CANDIDATE_MAX,'at most three, ranks 1 to 3');
    // The measurements and other lines of the crown are release 6.4's.
    const crown64=build(F64,'TADY8HB7'),crown65=build(F65,'V65_NEARBY');
    assert.deepEqual(crown65.identity.badges,crown64.identity.badges);
    assert.deepEqual(crown65.lines.filter(l=>l.key!=='nearby_records'),crown64.lines);
  }
  // ---- line order: after the record-and-crown checks, before the Schedule 10 entry
  {
    const r=clone(F65.trees.V65_STRUCT.record);Object.assign(r.datasets,{link_v65:{tier:'verified',marker_basis:'crown'},lineage:F65.trees.V65_MERGED.record.datasets.lineage,
      status_labels:F65.trees.V65_GONE.record.datasets.status_labels,genus_suggestion:F65.trees.V65_PLAIN.record.datasets.genus_suggestion,
      record_candidates:F65.trees.V65_NEARBY.record.datasets.record_candidates,schedule_entry:[{item:866,trees_listed:1,line:'Schedule 10 item 866: 1 tree'}]});
    const keys=build(F65,'V65_STRUCT',{record:r}).lines.map(l=>l.key);
    assert.deepEqual(keys.slice(keys.indexOf('height_check')),['height_check','link_check','link_tier','tree_numbers','nearby_records','still_standing','genus_suggestion','schedule_entry']);
  }
  // ---- provenance classes from the schema's dictionary; a value it does not list keeps its provenance
  {
    assert.deepEqual([M.trunkDiameter.provenance.valueClass,M.trunkDiameter.provenance.classSource],['modelled','Greehill’s 2025 street-tree survey for Auckland Council']);
    assert.equal(M.height.provenance.valueClass,'measured');
    assert.equal(M.crownArea.provenance.valueClass,undefined,'a class outside the contract is not shown');
    assert.equal(base.measures.trunkDiameter.provenance.valueClass,undefined);
    assert.match(visible(I.provenance(M.trunkDiameter,plain)),/Kind of value Modelled \(an estimate\) · Greehill’s 2025 street-tree survey for Auckland Council · dbh_v65_greehill_hgb/);
    assert.ok(!/Kind of value/.test(I.provenance(base.measures.trunkDiameter,base)));
  }
  // ---- the bad-values tree reads as its release 6.4 tree, except the surveyed-height label
  {
    const bad=build(F65,'V65_BAD'),b64=build(F64,'TZ69KK1G');
    assert.deepEqual(bad.lines.map(l=>l.key),b64.lines.map(l=>l.key));
    assert.deepEqual(Object.keys(bad.measures),Object.keys(b64.measures));
    assert.equal(bad.measures.trunkDiameter.value,b64.measures.trunkDiameter.value);
  }

  // ---- lean (dataset tree_position_v65; unit lean): an estimated trunk only where lean is public and the crown moved
  {
    const V=R.v65,F=F65.trees,lean=build(F65,'V65_LEAN'),l=line(lean,'trunk_position'),t=lean.trunkPosition;
    // Public, moved: the line, labelled as LN3 publishes it, and the trunk for the page's map, with its r68 circle.
    assert.deepEqual([l.label,l.tone],['Estimated trunk position',null]);
    assert.equal(l.text,'The trunk marker is at the trunk position estimated from the 2024 LiDAR crown, 1.5 m from the crown top. The circle around it, radius 0.9 m, shows the estimate’s uncertainty. '+
      'A machine-learning estimate from a model trained on trees that include Greehill’s 2025 street-tree survey for Auckland Council. The height is measured at the crown top, which is kept.');
    assert.equal(t.label,'Estimated trunk position');assert.equal(t.method,'attributes.lean@1');assert.equal(t.r68,0.9);
    assert.ok(Math.abs(t.offset-1.5)<1e-9,'the offset from the grid points');
    const row=F.V65_LEAN.record.datasets.tree_position_v65;
    assert.deepEqual([t.trunk.lon,t.trunk.lat,t.top.lon,t.top.lat],[row.trunk_lon,row.trunk_lat,row.crown_top_lon,row.crown_top_lat]);
    assert.equal(t.circle.length,65);assert.deepEqual(t.circle[0],t.circle[64],'a closed ring');
    for(const [lon,lat] of t.circle){const [x,y]=R._internal.nztm(lon,lat);assert.ok(Math.abs(Math.hypot(x-row.trunk_x,y-row.trunk_y)-0.9)<0.005,'the circle is r68 around the trunk');}
    // The crown top stays: the record's position, identity and every value are the same tree's without the dataset (LN3, LN4).
    const plain65=clone(F.V65_LEAN.record);delete plain65.datasets.tree_position_v65;const same=build(F65,'V65_LEAN',{record:plain65});
    assert.deepEqual(lean.identity,same.identity,'the position, name and identity unchanged');
    assert.equal(JSON.stringify(lean.measures),JSON.stringify(same.measures),'no value moves with the marker');
    assert.deepEqual(lean.lines.filter(x=>x.key!=='trunk_position'),same.lines);
    assert.equal(lean.lines.at(-1).key,'trunk_position','after the other release 6.5 lines');
    assert.match(visible(I.releaseLines(lean)),/Estimated trunk position · The trunk marker is at the trunk position/);
    assert.match(visible(Panel.render(lean,{treeUrl:'tree.html'})),/Estimated trunk position/,'the map panel shows it too');
    // Not public: products write no tree_position_v65, so no line and no trunk (every other tree; release 6.4 and 6.3 records).
    for(const [FX,n] of [[F65,'V65_PLAIN'],[F65,'V65_STRUCT'],[F64,'TW9QK0A0'],[F63,'T6Z3DYC8']]){
      const r=build(FX,n);assert.equal(line(r,'trunk_position'),null,n);assert.equal(r.trunkPosition,undefined,n);
      assert.ok(!('trunkPosition' in R.toJSON(r)),`${n}: the record's JSON as without lean`);}
    // A crown that is not moved (basis crown_top): nothing shown.
    const top=build(F65,'V65_LEAN_TOP');assert.equal(line(top,'trunk_position'),null);assert.equal(top.trunkPosition,undefined);
    // Fail closed: any row outside the contract's words, or failing the move rule, or with points that disagree, gives nothing.
    const bad=[['another method',{method_id:'lean_v65_general_gbm'}],['an unknown basis',{position_basis:'trunk'}],['no trunk point',{trunk_lat:null}],
      ['offset just under r68 (LN2)',{trunk_r68_m:1.501}],['offset under r68',{trunk_r68_m:2}],['no r68',{trunk_r68_m:null}],['r68 of 0',{trunk_r68_m:0}],
      ['grid and WGS84 disagree',{trunk_x:row.trunk_x+0.5}],['a trunk too far',{trunk_x:row.crown_top_x+40,trunk_lon:row.crown_top_lon+40/89000}],
      ['latitude out of range',{trunk_lat:-136.87}],['a value as text',{trunk_r68_m:'0.9 m'}]];
    for(const [why,o] of bad){const r=clone(F.V65_LEAN.record);Object.assign(r.datasets.tree_position_v65,o);
      const b=build(F65,'V65_LEAN',{record:r});assert.equal(line(b,'trunk_position'),null,why);assert.equal(b.trunkPosition,undefined,why);}
    // A tie (offset equal to r68 as stored, float noise either side) is shown: LN2 moved it, and the tool does not decide it again.
    {const r=clone(F.V65_LEAN.record);Object.assign(r.datasets.tree_position_v65,{trunk_r68_m:1.5});
      const b=build(F65,'V65_LEAN',{record:r});assert.ok(b.trunkPosition,'a tie is shown');assert.equal(b.trunkPosition.r68,1.5);}
    // A list of rows reads its first row, as the other single-row datasets do.
    const ls=clone(F.V65_LEAN.record);ls.datasets.tree_position_v65=[ls.datasets.tree_position_v65];assert.ok(build(F65,'V65_LEAN',{record:ls}).trunkPosition);
    assert.deepEqual(Object.keys(V.POSITION_BASIS),['estimated_trunk','crown_top']);
    // The page: the trunk marker and its circle only from rec.trunkPosition, in an existing colour token, keyed in words.
    const tp=read('tree-page.js');
    assert.ok(/const trunk=rec\.trunkPosition\|\|null;/.test(tp)&&/\.\.\.\(trunk\?\[\{id:'tp-trunk-area'/.test(tp)&&/if\(trunk\)\{\s*mini\._trunkMarker=/.test(tp),'drawn only for a moved crown');
    assert.ok((tp.match(/tok\('--viz-overlay-alt'\)/g)||[]).length===3&&/--viz-overlay-alt:/.test(read('tokens.css')),'the trunk in --viz-overlay-alt, a token tool 0.2.18 has');
    assert.ok(/function trunkKey\(\)\{\s*const t=rec\.trunkPosition;if\(!t\)return '';/.test(tp)&&/ti-sw-dashed-ring/.test(tp),'the map key names it, only for a moved crown');
    assert.ok(/vis\('tp-trunk-area',on\('positions'\)\);vis\('tp-trunk-ring',on\('positions'\)\);/.test(tp),'shown and hidden with the recorded positions');
  }

  // ---- wording: no "AI", no decorative marks; machine learning named where a model suggests
  {
    const texts=[];
    for(const n of Object.keys(F65.trees)){const r=build(F65,n);for(const l of r.lines)texts.push(l.label,l.text||'');for(const q of Object.values(r.measures))texts.push(q.label,q.provenance?.note||'',q.how||'');}
    const all=texts.join('\n');
    assert.ok(!/\bAI\b|artificial intelligence/i.test(all),'never the word AI');
    assert.ok(!/[☀-➿\u{1F300}-\u{1FAFF}]/u.test(all),'no pictographs');
    assert.ok(!/possible_duplicate|auto(matic)? link|duplicate flag/i.test(all),'no held tier named');
  }

  // ---- PD: the planting hold moves to release 6.6
  {
    const cr=read('credits.html');
    assert.equal((cr.match(/data-from-release="6\.6"/g)||[]).length,2);
    // A row release 6.5 first uses is listed from 6.5 (the scans' credit, CR1); none of them is about planting dates.
    const from65=[...cr.matchAll(/<(li|p|span)\b[^>]*data-from-release="6\.5"[^>]*>([\s\S]*?)<\/\1>/g)].map(m=>m[2]);
    assert.ok(from65.length>=1&&from65.every(t=>!/planting|planted/i.test(t)),'no planting text listed from release 6.5');
    // CR1 and decision 1: credits.html carries the credit to the Council's 2025 street-tree scans, from release 6.5.
    assert.ok(/<li data-from-release="6\.5"><strong>Auckland Council 2025 street-tree scans\.<\/strong> Greehill’s 2025 street-tree survey for Auckland Council\./.test(cr),'the scans credited');
    assert.ok(from65.some(t=>t.includes('© Auckland Council.')&&t.includes('https://www.aucklandcouncil.govt.nz/en/terms-and-conditions.html')),'in the provider’s words, with its terms');
    // The methods page credits them where it describes the link check and each model trained on them.
    const m65=visible(read('v65-methods.html'));
    for(const s of ['The check pairs the record one-to-one with a trunk in Greehill’s 2025 street-tree survey for Auckland Council',
      'fitted on the trunks of Greehill’s 2025 street-tree survey for Auckland Council','The model was trained on trees that include Greehill’s 2025 street-tree survey for Auckland Council'])
      assert.ok(m65.includes(s),`methods page: ${s}`);
    // C00357 is a tree drawn at review (the outlines stage's lineage: drawn_tree, a number to mint, no parent), not a split.
    assert.ok(/Correction C00357 adds a tree that had no crown or record/.test(m65)&&!/C00357 splits/.test(m65+read('../CHANGELOG.md')));
    assert.ok(read('v65-methods.html').includes('<span>Release 6.5 · 6 Nov 2026</span></p>'),'the page’s footer names its own release');
    const el=()=>[{dataset:{fromRelease:'6.6'},hidden:true}],doc=e=>({querySelectorAll:()=>e});
    for(const [m,hidden] of [[F65.metadata,true],[F64.metadata,true],[{release:{data_release:'v6.6'}},false]]){const e=el();Gt.apply(doc(e),m);assert.equal(e[0].hidden,hidden,JSON.stringify(m.release.data_release));}
    for(const f of fs.readdirSync(web).filter(f=>/\.(js|html)$/.test(f)&&f!=='v64-methods.html')){
      const t=read(f);assert.ok(!/held for release 6\.5|From release 6\.5/.test(t),`${f}: no planting text naming release 6.5`);}
  }

  // ---- C1: no new colour in this tool's changes to web/ (every colour stays a design-system token)
  {
    const g=cp.spawnSync('git',['-C',path.join(__dirname,'..','..'),'diff','1fca5c4','--','web'],{encoding:'utf8'});
    if(g.status===0){
      // A new page's browser-bar colour is the one every page of tool 0.2.18 already names (not a new colour).
      const bar=cp.spawnSync('git',['-C',path.join(__dirname,'..','..'),'show','1fca5c4:web/index.html'],{encoding:'utf8'}).stdout.match(/<meta name="theme-color" content="(#[0-9a-f]{3,8})">/i)?.[1];
      const added=g.stdout.split('\n').filter(s=>s.startsWith('+')&&!s.startsWith('+++')&&!(bar&&s.trim()===`+<meta name="theme-color" content="${bar}">`));
      assert.deepEqual(added.filter(s=>/#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(/i.test(s)&&!/href="#|#m-|#[a-z-]+`|\.html#/.test(s)),[],'no colour literal added');
      const fresh=cp.spawnSync('git',['-C',path.join(__dirname,'..','..'),'ls-files','--others','--exclude-standard','--','web'],{encoding:'utf8'}).stdout.split('\n').filter(Boolean);
      for(const f of fresh.filter(f=>/\.(css|js)$/.test(f)))assert.ok(!/#[0-9a-f]{3,8}\b|rgba?\(/i.test(fs.readFileSync(path.join(__dirname,'..','..',f),'utf8')),`${f}: no colour literal`);
    }else console.log('C1 diff check skipped: no git history here');
  }

  console.log('tool 0.2.19 release 6.5: dbh_v65 (D7 D8 D9, benefits input), height_v65, structure, link tier, tree numbers, still standing, genus suggestion, trunk position (lean), provenance classes, releases 6.4 and 6.3 unchanged: ok');
})().catch(e=>{console.error(e);process.exit(1);});
