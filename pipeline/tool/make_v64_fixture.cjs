// Writes pipeline/tool/fixtures/tree-records-v64.json: SYNTHETIC release 6.4 records for tool 0.2.18's tests, made from the
// real release 6.3 records in fixtures/tree-records-v63.json with release 6.4's datasets and tile fields added in the shapes
// release 6.4 writes them: the full-record datasets and their fields of release_tools/products_v64.py new_datasets()
// (council_register, council_pair, link_v64, counting, tree_species; council_status is status_v64.DATASET, council_licence
// v64_licences.COUNCIL_LICENCE_DATASET), release 6.4's metadata block dataset.counting_v64 (assemble_v64.py), and the planting
// dates as derived_v64.py's tool_derived stage writes them (product planting: planting_v1/index.json over planting.json).
// AKL_trees tests/test_tool_0218_v64.py checks these names against the release tools. Every Council value below is invented
// for the test (the SAP IDs start 10009, and the new tree numbers are fresh); none is a real Council record. Release 6.4 lists
// a crown's earlier records in identity.members_json; its October records are reached through council_pair,
// tree_species.species_record_id and council_status (tree-record.js octoberIds), so the fixture does not list them there.
// When release 6.4's preview data exist, make_tree_fixture.cjs reads real records the same way (docs/v64_P10_questions.md).
// Usage: node pipeline/tool/make_v64_fixture.cjs [out]
'use strict';
const fs=require('node:fs'),path=require('node:path');
const web=path.join(__dirname,'..','..','web')+'/';
const Id=require(web+'tree-id.js');
const F63=require('./fixtures/tree-records-v63.json');
const out=process.argv[2]||path.join(__dirname,'fixtures','tree-records-v64.json');
const clone=x=>JSON.parse(JSON.stringify(x));
const num=payload=>`T${payload}${Id.checkChar(payload)}`;
const RETRIEVED='2026-10-18',LINE='Auckland Council tree register (GeoMaps), retrieved 18 Oct 2026. Information sourced from Auckland Council and subject to copyright.';
const licence=id=>({source:'council_tree_register_geomaps',licence:'© Auckland Council',licence_name:'© Auckland Council (information sourced from Auckland Council and subject to copyright)',
  licence_url:'https://www.aucklandcouncil.govt.nz/en/terms-and-conditions.html',attribution:'Information sourced from Auckland Council and subject to copyright.',
  permission:'Used with the Council’s permission.',retrieved:RETRIEVED,terms_url:'https://geomapspublic.aucklandcouncil.govt.nz/viewer/disclaimer/disclaimer.html',
  alto_terms:'ALTO’s terms do not cover the Council’s fields (© Auckland Council, under the Council’s terms).',note:LINE});
// One October record (a full record of its own, keyed akl_tree_crg_<SAP ID>), in products_v64's field names.
function october(sap,{status='Live',owner='Road Reserve Tree',latin,common,latinCode='LC1',commonCode='CC1',accepted=null,kind='species',type='Evergreen',origin='Native',
  planted=null,updated='2025-03-03T21:15:00Z',updatedText='4 Mar 2025',lon,lat,pair=null,outcome='linked_high',posterior=0.991,number=null,seg=null,role='member',roleBasis='live_linked'}){
  const id=`akl_tree_crg_${sap}`,cls=status.toLowerCase();
  return {tree_id:id,snapshot:'2026-10-19T00:00:00+00:00',datasets:{
    record:{source_primary:'council_tree_register_geomaps',source_tree_id:sap,species_common_raw:common,species_latin_raw:latin,species_common:common,species_latin:accepted||latin,
      species_confidence:'source_species',owner_raw:'RRT',owner_class:owner,lon,lat,is_protected_notable:0,as_of_utc:'2026-10-17T12:00:32Z',record_role:'managed_inventory'},
    council_register:{sap_id:sap,site:'Synthetic Reserve',owner,status,status_class:cls,latin_raw:latin,latin_code:latinCode,common_raw:common,common_code:commonCode,
      accepted_name:accepted||latin,accepted_kind:kind,origin,tree_type:type,planted_on:planted,planted_date_shown:planted?1:0,council_record_updated:updatedText,
      record_last_edited_utc:updated,record_created_utc:'2019-06-01T00:00:00Z',sap_local_board:'Albert-Eden',council_protection_field:'Yes',council_heritage_field:null,
      functional_location:'FL-SYNTH',retrieved:RETRIEVED,role,role_basis:roleBasis},
    ...(pair?{council_pair:{...pair,october_record_id:id}}:{}),
    link_v64:{outcome,link_class:outcome==='linked_high'?'linked':outcome==='linked_medium'?'probable':null,seg_key:seg,crown_set:seg?'v63':null,posterior,
      margin:outcome==='linked_high'?2.4:null,role,role_basis:roleBasis},
    council_licence:licence(id),
    ...(number?{tree_number:{number,role:'member',kind:'crown',status:'current',representative_tree_id:null,minted_release:'20261013-v6.1',correction_id:null}}:{})}};
}
const meta=clone(F63.metadata);
meta.release={...meta.release,data_release:'v6.4',dataset_version:'metro-2026.10.19-pointcloud-v6.4',dataset_last_updated_utc:'2026-10-19T03:00:00+00:00',software_version:'0.2.18',
  source_revision:'SYNTHETIC fixture for tool 0.2.18 tests (release 6.4 datasets on release 6.3 records)',software_version_note:'Synthetic; not release metadata.'};
meta.assembly={...meta.assembly,tile_version:'20261019-v6.4-fixture'};
meta.dataset={...(meta.dataset||{}),headline_totals:{...(meta.dataset?.headline_totals||{}),trees:3612345},
  counting_v64:{map_trees:3787035,counted:3612345,not_counted:{which_crown:171234,council_removed:3456,total:174690},tile_property:'nc'}};
const trees={};
const base=n=>clone(F63.trees[n]);
// A. A June record the Council marks Removed, on a 2024 crown (TW9QK0A0): the status label, its October record as a
//    status-only member (reached through council_pair and council_status), and cst on the marker (no Live register record).
{const t=base('TW9QK0A0'),r=t.record.datasets.record;
  const pair={june_tree_id:t.id,distance_m:0.4,species_agree:'same_species',name_agree:'same_species',june_name_key:'Alectryon excelsus',council_name_key:'Alectryon excelsus',
    council_status:'Removed',council_status_class:'removed',council_owner:'Road Reserve Tree'};
  t.record.datasets.council_status=[{council_status:'Removed',council_record_updated:'4 Mar 2025',sap_id:'1000900001',distance_m:0.4,name_agree:'same_species',retrieved_text:'retrieved 18 Oct 2026',
    crown_line:'The 2024 LiDAR survey shows a crown here.',note:'Auckland Council’s tree register (October 2026) lists this tree as Removed. Council record updated 4 Mar 2025. The Council record is 0.4 m from this one. The 2024 LiDAR survey shows a crown here.'}];
  t.record.datasets.counting={counted:1};
  t.record.datasets.council_pair={...pair,october_record_id:'akl_tree_crg_1000900001'};
  t.members=[october('1000900001',{status:'Removed',latin:'Alectryon excelsus',common:'Titoki',lon:r.lon+0.000004,lat:r.lat,outcome:'paired_june',posterior:null,
    pair,number:'TW9QK0A0',role:'status',roleBasis:'status_paired_june'})];
  t.memberCount=2;t.props={tn:'TW9QK0A0',tree_id:t.id,source_primary:r.source_primary,owner_class:r.owner_class,crown_pilot:1,cst:'removed',species_common:'Titoki'};
  trees.TW9QK0A0=t;}
// B. A June record marked Removed with no 2024 crown (T3GH0GQC): hollow with a dashed ring, and not counted (council_removed).
{const t=base('T3GH0GQC'),r=t.record.datasets.record;
  t.record.datasets.council_status=[{council_status:'Removed',council_record_updated:'12 Aug 2024',sap_id:'1000900002',distance_m:1.8,name_agree:'different_genus',retrieved_text:'retrieved 18 Oct 2026',
    note:'Auckland Council’s tree register (October 2026) lists this tree as Removed. Council record updated 12 Aug 2024. The Council record is 1.8 m from this one.'}];
  t.record.datasets.counting={counted:0,nc:'council_removed',note:'Not counted as a separate tree: Auckland Council\'s tree register (October 2026) lists it as removed, a stump or dead, and the 2024 LiDAR survey shows no crown here. The record keeps its marker and number.'};
  t.props={tn:'T3GH0GQC',tree_id:t.id,source_primary:r.source_primary,owner_class:r.owner_class,crown_pilot:0,cst:'removed',nc:'council_removed',species_common:r.species_common};
  trees.T3GH0GQC=t;}
// C. A new record marker left between crowns (needs review): a new tree number, counted separately (which_crown).
{const n=num('V64C01'),r63=F63.trees.T5JM9VFQ.record.datasets.record,rec=october('1000900003',{owner:'Park Tree',latin:'Quercus palustris',common:'Pin Oak',latinCode:'QUEPAL',commonCode:'PINOAK',
    planted:'2011-06-14',lon:r63.lon+0.0002,lat:r63.lat+0.0001,outcome:'needs_review',posterior:0.62,role:'marker',roleBasis:'new_record_marker'});
  rec.datasets.tree_number={number:n,role:'marker',kind:'record',status:'current',representative_tree_id:rec.tree_id,minted_release:'20261019-v6.4',correction_id:null};
  rec.datasets.counting={counted:0,nc:'which_crown',note:'Not counted as a separate tree: probably one of the crowns beside it. The Council register record keeps its marker and number.'};
  trees[n]={id:rec.tree_id,record:rec,members:[],memberCount:0,props:{tn:n,tree_id:rec.tree_id,source_primary:'council_tree_register_geomaps',owner_class:'Park Tree',crown_pilot:0,nc:'which_crown',species_common:'Pin Oak',sp:'Quercus palustris'}};}
// D. A crown whose map marker was a LiDAR detection and is now its October record (linked high; TADY8HB7), with a planting date.
{const t=base('TADY8HB7'),det=t.record,ds=det.datasets,lon=Number(ds.record?.lon),lat=Number(ds.record?.lat);
  const rec=october('1000900004',{latin:'Metrosideros excelsa',common:'Pohutukawa',latinCode:'METEXC',commonCode:'POHUTU',lon:lon+0.000003,lat:lat-0.000002,outcome:'linked_high',posterior:0.991,seg:ds.identity?.seg_key,number:'TADY8HB7',role:'representative',roleBasis:'live_linked'});
  for(const k of ['identity','crown','outline','pointcloud','assets','roots','services','benefits','size','growth_form','trajectory'])if(ds[k])rec.datasets[k]=clone(ds[k]);
  rec.datasets.identity={...rec.datasets.identity,current_primary_tree_id:rec.tree_id,members_json:JSON.stringify([{tree_id:det.tree_id,source:'lidar_pointcloud_v5'},{tree_id:rec.tree_id,source:'council_tree_register_geomaps'}])};
  rec.datasets.tree_number={...ds.tree_number,number:'TADY8HB7',role:'marker',representative_tree_id:rec.tree_id};
  rec.datasets.counting={counted:1};
  trees.TADY8HB7={id:rec.tree_id,record:rec,members:[det],memberCount:1,props:{tn:'TADY8HB7',tree_id:rec.tree_id,source_primary:'council_tree_register_geomaps',owner_class:'Road Reserve Tree',crown_pilot:1,species_common:'Pohutukawa',sp:'Metrosideros excelsa'}};}
// E. Several species on one crown, and the June name the October record replaced (T8AF3AE9, pin oak). The October record is
//    reached through council_pair on the June record.
{const t=base('T8AF3AE9'),r=t.record.datasets.record;
  const ts={sp:'Quercus sp.',sp_kind:'genus',species_source:'council_register',several_line:'Several species recorded: Quercus palustris; Quercus robur',
    june_line:'Recorded in June 2026 as Quercus palustris',sp_v63:'Quercus palustris'};
  const pair={june_tree_id:t.id,distance_m:0.6,species_agree:'same_genus',name_agree:'same_genus',june_name_key:'Quercus palustris',council_name_key:'Quercus robur',council_status:'Live',
    council_status_class:'live',council_owner:'Road Reserve Tree'};
  t.record.datasets.tree_species=ts;t.record.datasets.council_pair={...pair,october_record_id:'akl_tree_crg_1000900005'};
  const o=october('1000900005',{latin:'Quercus robur',common:'English Oak',latinCode:'QUEROB',commonCode:'ENGOAK',lon:r.lon,lat:r.lat+0.000005,outcome:'paired_june',posterior:null,pair,
    roleBasis:'live_paired_june'});
  o.datasets.tree_species=ts;
  t.members=[...(t.members||[]),o];t.memberCount=(t.memberCount||0)+1;
  t.props={tn:'T8AF3AE9',tree_id:t.id,source_primary:r.source_primary,owner_class:r.owner_class,crown_pilot:1,species_common:r.species_common,sp:'Quercus sp.'};
  trees.T8AF3AE9=t;}
// F. The NZ Tree Register's name beside a Council name of another genus (TDCFW11G, deodar cedar).
{const t=base('TDCFW11G'),r=t.record.datasets.record;
  t.record.datasets.tree_species={sp:'Cedrus deodara',sp_kind:'species',species_source:'council_register',species_record_id:t.id,
    nztr_line:'NZ Tree Register records it as Pinus radiata',sp_v63:'Cedrus deodara'};
  t.props={tn:'TDCFW11G',tree_id:t.id,source_primary:r.source_primary,owner_class:r.owner_class,crown_pilot:1,species_common:r.species_common};
  trees.TDCFW11G=t;}
// G. A cabbage tree the retrained model shows as a cabbage tree (TWB0Q29B): the release 6.4 growth-form key.
{const t=base('TWB0Q29B'),r=t.record.datasets.record,g=t.record.datasets.growth_form||{};
  t.record.datasets.growth_form={...g,display_key:'cabbage_tree',wording:'Likely cabbage tree (model)'};
  t.props={tn:'TWB0Q29B',tree_id:t.id,source_primary:r.source_primary,owner_class:r.owner_class,crown_pilot:1,gf6:'cabbage_tree',species_common:r.species_common};
  trees.TWB0Q29B=t;}
// H. Release 6.3 trees with nothing new in release 6.4 (a notable tree; an OpenStreetMap record).
for(const n of ['TZ69KK1G','TWNHFK3H']){const t=base(n);t.props={tn:n,tree_id:t.id,source_primary:t.record.datasets.record?.source_primary};trees[n]=t;}
// I. A June record whose October twin names another genus (T5JM9VFQ): the October name leads, so the tree is named from the
//    October record (tree_species), and the June name is a line.
{const t=base('T5JM9VFQ'),r=t.record.datasets.record;
  const ts={sp:'Fraxinus excelsior',sp_common:'European Ash',sp_kind:'species',species_source:'council_register',species_record_id:'akl_tree_crg_1000900006',
    june_line:`Recorded in June 2026 as ${r.species_latin||r.species_common}`,sp_v63:r.species_latin||null};
  const pair={june_tree_id:t.id,distance_m:0.3,species_agree:'different',name_agree:'different_genus',june_name_key:r.species_latin||null,council_name_key:'Fraxinus excelsior',
    council_status:'Live',council_status_class:'live',council_owner:'Road Reserve Tree'};
  t.record.datasets.tree_species=ts;t.record.datasets.council_pair={...pair,october_record_id:'akl_tree_crg_1000900006'};
  const o=october('1000900006',{latin:'Fraxinus excelsior',common:'European Ash',latinCode:'FRAEXC',commonCode:'EURASH',lon:r.lon,lat:r.lat,outcome:'paired_june',posterior:null,pair,roleBasis:'live_paired_june'});
  o.datasets.tree_species=ts;
  t.members=[...(t.members||[]),o];t.memberCount=(t.memberCount||0)+1;
  t.props={tn:'T5JM9VFQ',tree_id:t.id,source_primary:r.source_primary,owner_class:r.owner_class,crown_pilot:1,species_common:r.species_common,sp:'Fraxinus excelsior'};
  trees.T5JM9VFQ=t;}
// J. A LiDAR crown whose species only the NZ Tree Register names, through an accepted register link (TA2WKG3S): the tree
//    is named from the Register, credited in its own words and linked to its record.
{const t=base('TA2WKG3S'),r=t.record.datasets.record;
  t.record.datasets.tree_species={sp:'Pinus radiata',sp_common:'Monterey pine',sp_kind:'species',botanical_group:'conifer',species_source:'nz_tree_register',
    species_record_id:'nz_tree_register:AR/0811'};
  t.props={tn:'TA2WKG3S',tree_id:t.id,source_primary:r.source_primary,owner_class:r.owner_class,crown_pilot:1,sp:'Pinus radiata'};
  trees.TA2WKG3S=t;}
// Planting dates as derived_v64.py's tool_derived stage writes them: product planting -> planting_v1/index.json (path
// planting.json, shards 1, the method under basis) over {tree number: {planted_about, first_seen, absent_in, basis}}.
// TADY8HB7 arrived after 2000; nothing for any other tree.
const planting={index:{schema:'alto.tree-planting/1',release:'metro-2026.10.19-pointcloud-v6.4',built_on:'metro-2026.10.19-pointcloud-v6.4',path:'planting.json',shards:1,key:'tree number',trees:1,
    basis:{aerial_photos:{text:'The year a tree first appears in the colour aerial photos of Auckland from 2000 on, less 3 to 5 years, by the pair of photos (the usual gap between planting and first appearance on Council trees with recorded planting dates). Other trees show no date.',line:'Planted about {planted_about} (±5 years), from aerial photos',
      photos:{'2010':['Auckland 0.075m Urban Aerial Photos (2010)'],'2015':['Auckland 0.075m Urban Aerial Photos (2015–2016)']}}}},
  trees:{TADY8HB7:{planted_about:2011,first_seen:2015,absent_in:2010,basis:'aerial_photos'}}};
const doc={source:'SYNTHETIC release 6.4 fixture (make_v64_fixture.cjs) on release 6.3 records; invented Council values',metadata:meta,schema:{version:1,generated_utc:'2026-10-19T03:00:00+00:00'},
  trees,planting};
fs.writeFileSync(out,JSON.stringify(doc)+'\n');
console.log(`wrote ${out}: ${Object.keys(trees).length} trees`);
