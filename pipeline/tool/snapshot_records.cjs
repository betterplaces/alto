// Writes, or checks, the rendered form of release 6.3 and 6.4 records (fixtures/tree-records-v63.json, tree-records-v64.json) as
// one tool's web/ draws them: the record as data (toJSON), the tree page's key measurements and field rows, the release's
// lines and the map's tree panel, each as a sha256 after the tool version is blanked ("0.2.x"). Tool 0.2.19 must draw every
// such record exactly as tool 0.2.18 did (it goes live on release 6.4's data first): test_release_v65.cjs compares this
// tool's output with fixtures/render-0218-v63-v64.json, which this script made from tool 0.2.18's web/ (commit 1fca5c4).
// Every run reads the same pinned clock and time zone (CLOCK below), so the hashes do not change with the day the test runs.
// Usage: node pipeline/tool/snapshot_records.cjs [<web dir>] [--out <file>]   (default: this tool's web/, print to stdout)
'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const args=process.argv.slice(2),outAt=args.indexOf('--out'),out=outAt>=0?args[outAt+1]:null;
const webArg=args.find((a,i)=>!a.startsWith('--')&&(outAt<0||i!==outAt+1));
const web=path.resolve(webArg||path.join(__dirname,'..','..','web'))+'/';

// tree-page.js KEYS of tool 0.2.18; tool 0.2.19's further keys exist only where a release 6.5 dataset is present.
const PAGE_KEYS_0218=['height','crownArea','crownDiameter','crownSpread','dripline','rootZone','rootZoneColumnar','trunkDiameter','largestStem','rootProtection','lifeStage','benefits','carbonStored','replacementYears','crownReplacement','irreplaceability'];
const blank=s=>String(s).replace(/0\.2\.1[89]/g,'0.2.x');
const sha=s=>crypto.createHash('sha256').update(blank(s)).digest('hex');

// The clock every snapshot reads. A tree's citation names the day it was read (version.js citation(): accessed=new Date(),
// shown in the time zone of the process) and a record's replacement years count from this year (tree-record.js: env.now or
// new Date()), so an unpinned run differs from the fixture on every new day. Both tools run with this same pinned clock:
// the day the fixture was first made (12 Nov 2026, noon in Auckland), with the process time zone set to Auckland.
const CLOCK={at:'2026-11-12T12:00:00+13:00',tz:'Pacific/Auckland'};
function pinClock(){
  const Real=globalThis.Date,t=Real.parse(CLOCK.at),tz=process.env.TZ;
  class PinnedDate extends Real{constructor(...a){if(a.length)super(...a);else super(t);}static now(){return t;}}
  globalThis.Date=PinnedDate;process.env.TZ=CLOCK.tz;
  return ()=>{globalThis.Date=Real;if(tz===undefined)delete process.env.TZ;else process.env.TZ=tz;};
}

async function snapshot(){
  const unpin=pinClock();
  try{return await render();}finally{unpin();}
}
async function render(){
  globalThis.window=globalThis;
  for(const f of ['alto-format.js','release-fields.js','palette.js','version.js','tree-id.js','sources.js','growth-form.js','record-links.js','tree-summary.js','alto-viz.js',
    'tree-details.js','species-names.js','credits.js'])require(web+f);
  const R=require(web+'tree-record.js'),I=require(web+'tree-instrument.js'),P=require(web+'tree-panel.js');
  const fx=path.join(__dirname,'fixtures');
  const sets={F63:JSON.parse(fs.readFileSync(path.join(fx,'tree-records-v63.json'),'utf8')),F64:JSON.parse(fs.readFileSync(path.join(fx,'tree-records-v64.json'),'utf8'))};
  // One field-measurements file for every run, served by a stub fetch (the same file in both tools).
  const entry={kind:'trunk_diameter',value_cm:21.5,n_measurements:6,n_teams:3,n_classes:2,spread_cm:2.0,height_m:1.3,method:'diameter tape',
    date_from:'2026-10-28',date_to:'2026-10-30',by:'Example school students, Years 4–6',review:'checked by the ALTO team',ref:'TEST-1'};
  const file={version:'field_measurements_v1',updated:'2026-11-03',trees:{TZ69KK1G:[entry],TW9QK0A0:[entry]}};
  globalThis.fetch=async url=>/measurements_v1\.json/.test(String(url))?{ok:true,status:200,arrayBuffer:async()=>new TextEncoder().encode(JSON.stringify(file)).buffer}
    :{ok:false,status:404,arrayBuffer:async()=>new ArrayBuffer(0)};
  const res={};
  for(const [set,F] of Object.entries(sets))for(const [n,t] of Object.entries(F.trees)){
    for(const variant of ['plain','kyte','field']){
      const ENV={siteRoot:'.',dataBase:'./data',metadata:F.metadata};
      const rec=R.assemble({id:t.id,record:t.record,schema:F.schema,members:t.members||[],memberCount:t.memberCount,metadata:F.metadata,env:ENV,props:t.props||null});
      if(variant==='kyte')R.setLive(rec,{diameter_cm:24.4,circumference_cm:null,measuring_height_m:1.4,observed_on:'2026-10-21'},ENV);
      if(variant==='field'){R._internal.clearField();await R.enrich(rec,ENV,{parts:['field']});}
      res[`${set}:${n}:${variant}`]={json:sha(JSON.stringify(R.toJSON(rec))),strip:sha(I.strip(rec,PAGE_KEYS_0218,{id:'pgPop',cls:'ti-band-page'})+I.fieldRows(rec)),
        lines:sha(I.releaseLines(rec)),panel:sha(P.render(rec,{treeUrl:'tree.html?id='+(rec.number||rec.id)}))};
    }
  }
  return res;
}
if(require.main===module)snapshot().then(res=>{
  const doc={made_with:'web/ of the tool named by version.js',tool:blank(globalThis.ALTOVersion?.TOOL?.version||'?')==='0.2.x'?globalThis.ALTOVersion.TOOL.version:null,
    normalise:'the strings 0.2.18 and 0.2.19 read as 0.2.x before hashing',clock:CLOCK,page_keys:PAGE_KEYS_0218,trees:res};
  const text=JSON.stringify(doc,null,1)+'\n';
  if(out)fs.writeFileSync(out,text);else process.stdout.write(text);
},e=>{console.error(e);process.exit(1);});
module.exports={snapshot,PAGE_KEYS_0218,blank,CLOCK};
