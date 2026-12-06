// Writes pipeline/tool/fixtures/tree-records-v65.json: SYNTHETIC release 6.5 records for tool 0.2.19's tests, made from the
// release 6.4 fixture (fixtures/tree-records-v64.json, itself release 6.4 datasets on real release 6.3 records) with release
// 6.5's datasets added in the shapes the field contract gives them (docs/tool/tree-record.md, "Release 6.5 datasets";
// AKL_trees release_tools/tool_v65.py FIELD_CONTRACT): dbh_v65, height_v65, checks_v65, link_v65, lineage, status_labels,
// genus_suggestion, tree_position_v65 and record_candidates, and a provenance dictionary in the schema. Every release 6.5 value below is invented for the test: no
// estimate, interval, score, correction event or visit comes from a real tree or a real scan, and no person is named.
// Each tree is one case the tests need (C2 lists the cases a browser check covers):
//   V65_PLAIN    every dataset of the case where all undecided units are public, on a tree with two trunk models
//   V65_FLAGGED  a trunk-diameter estimate outside the fitted range, with its reasons; link as published in release 6.4
//   V65_STRUCT   a height whose highest returns are a structure (rule `structure`): withheld estimates, even with dbh_v65 present
//   V65_COUNCIL  a checked link whose record lies outside every crown: its marker at the Council's point
//   V65_MERGED   the survivor of a merge (two old numbers), C00356
//   V65_SPLIT    a split part with a new number (the event id C99001 is invented: release 6.5's ledger has no split)
//   V65_DRAWN    a tree drawn at review with a new number and no parent, C00357 (as the outlines stage writes it: drawn_tree)
//   V65_GONE     a KYTE visit's "gone" report (and an older "standing" row, which gives no line)
//   V65_BAD      every dataset present but with values outside the contract's words: nothing shows
//   V65_DBHONLY  dbh_v65 with no 80% interval (no range is shown, never another interval under the 8 in 10 label)
//   V65_LEAN     tree_position_v65 on a moved crown (lean public): the estimated trunk 1.5 m from the crown top, r68 0.9 m
//   V65_LEAN_TOP tree_position_v65 on a crown that is not moved (basis crown_top, no trunk): no trunk line, no marker
//   V65_BETWEEN  a Council record left between crowns (nc which_crown) naming two nearby crowns (record_candidates)
//   V65_NEAR_ONE the same record naming one crown, its recorded position inside it
//   V65_NEARBY   a crown naming one such record; V65_NEARBY_TWO two records, one inside the crown
//   V65_CAND_BAD record_candidates rows outside the contract: the bare "No crown linked" stays; V65_CAND_CROWN a crown with a record's rows
// A record without tree_position_v65 (every other tree, V65_PLAIN among them) is the case where lean is not public.
// Usage: node pipeline/tool/make_v65_fixture.cjs [out]
'use strict';
const fs=require('node:fs'),path=require('node:path');
const web=path.join(__dirname,'..','..','web')+'/';
const Id=require(web+'tree-id.js');
const {fromNztm}=require(web+'tree-record.js')._internal;
const F64=require('./fixtures/tree-records-v64.json');
const out=process.argv[2]||path.join(__dirname,'fixtures','tree-records-v65.json');
const clone=x=>JSON.parse(JSON.stringify(x));
const num=payload=>`T${payload}${Id.checkChar(payload)}`;
const CREDIT='Greehill’s 2025 street-tree survey for Auckland Council';

const meta=clone(F64.metadata);
meta.release={...meta.release,data_release:'v6.5',dataset_version:'metro-2026.11.20-pointcloud-v6.5',dataset_last_updated_utc:'2026-11-20T03:00:00+00:00',software_version:'0.2.19',
  source_revision:'SYNTHETIC fixture for tool 0.2.19 tests (release 6.5 datasets on the release 6.4 fixture)',software_version_note:'Synthetic; not release metadata.'};
const schema={...clone(F64.schema),datasets:[
  {key:'dbh_v65',title:'Trunk diameter, release 6.5 estimate',table:'tree_dbh_v65',multiple:false,
    provenance:{dbh_cm:{class:'modelled',source:CREDIT,method_id:'dbh_v65_greehill_hgb'},dbh_lo80_cm:{class:'modelled',source:CREDIT,method_id:'dbh_v65_greehill_hgb'}}},
  {key:'height_v65',title:'Height, release 6.5',table:'tree_height_v65',multiple:false,
    provenance:{height_raw_m:{class:'measured',source:'Auckland 2024 LiDAR survey (LINZ)',method_id:null},height_corrected_m:{class:'modelled',source:CREDIT,method_id:'height_v65_greehill_genus_offset'}}},
  {key:'crown',title:'Crown',table:'tree_crowns',multiple:false,provenance:{crown_max_chm_m:{class:'measured',source:'Auckland 2024 LiDAR survey (LINZ)',method_id:null},
    crown_area_m2:{class:'unknown_class',source:'not shown: not a contract class'}}}]};

const trees={};
// A release 6.4 tree as a release 6.5 tree: a copy with its own key and, where asked, a new tree number.
function from(base,key,{number=null}={}){
  const t=clone(F64.trees[base]);
  if(number){t.record.datasets.tree_number={...t.record.datasets.tree_number,number,minted_release:'20261120-v6.5',correction_id:null};if(t.props)t.props.tn=number;}
  trees[key]=t;return t.record.datasets;
}
const dbh=(o={})=>({dbh_cm:30.2,dbh_lo80_cm:24.5,dbh_hi80_cm:37.1,flag:0,flag_reasons:'',genus_basis:'record',measuring_height_m:null,stem_measure:null,method_id:'dbh_v65_greehill_hgb',...o});
const height=(o={})=>({height_raw_m:14.32,height_corrected_m:15.1,height_lo_m:13.6,height_hi_m:16.9,interval_pct:90,offset_basis:'genus_median',flag:0,method_id:'height_v65_greehill_genus_offset',...o});

{const d=from('TW9QK0A0','V65_PLAIN');
  d.dbh_v65=dbh();d.height_v65=height();d.link_v65={tier:'verified',reason:null,marker_basis:'crown'};
  d.genus_suggestion={genus:'Quercus',common:'oak',band:'high',band_text:'score 0.92 or more',model_id:'sm1_synthetic',method_id:'sm1_v65'};}
{const d=from('TADY8HB7','V65_FLAGGED');
  d.dbh_v65=dbh({dbh_cm:61.0,dbh_lo80_cm:44.0,dbh_hi80_cm:83.0,flag:1,flag_reasons:'height_above_range,genus_unknown,not_a_word',genus_basis:'none'});
  d.height_v65=height({height_raw_m:27.66,height_corrected_m:28.9,height_lo_m:26.0,height_hi_m:31.5,offset_basis:'overall_median',flag:1});
  d.link_v65={tier:'v64',reason:null,marker_basis:'crown'};}
{const d=from('TWB0Q29B','V65_STRUCT');
  d.checks_v65=[{check:'height',scope:'tree',level:'implausible',level_v64:'check',change:'check -> implausible',rules:'taxon,structure',note:null,excluded_from:'comparisons, maxima, estimates and totals'}];
  // As release 6.3 and 6.4 write a crown whose height is not plausible (fixtures/tree-records-v63.json T6Z3DYC8): the benefit
  // and size values null, the reason stored. Products must write a structure crown the same way; the tool relies on it.
  d.benefits={...d.benefits,benefit_value_nzd_y:null,benefit_value_nzd_y_low:null,benefit_value_nzd_y_high:null,pm25_removed_g_y:null,cooling_index:null,withheld_reason:'height_not_plausible'};
  d.size={...d.size,height_class:null,height_share_pct:null,reference_height_m:null,planning_rate_m2_y:null,regrowth_years:null,replacement_band:null,crown_replacement:'not_classed',
    not_classed_reason:'height_not_plausible',tall_tree:null,withheld_reason:'height_not_plausible',in_comparisons:0};
  d.dbh_v65=dbh({dbh_cm:35.0});d.height_v65=height({height_raw_m:33.51,height_corrected_m:30.2,height_lo_m:28.0,height_hi_m:32.4});
  trees.V65_STRUCT.props={...trees.V65_STRUCT.props,hchk:'implausible'};}
{const d=from('T8AF3AE9','V65_COUNCIL');d.link_v65={tier:'verified',reason:'l6_relink',marker_basis:'council_point'};}
// Invented numbers (valid check characters, minted by no release).
const OLD1=num('8MERGE'),OLD2=num('7MERGE'),NEW=num('5NEW00'),DRAWN=num('4DRAWN');
{const d=from('TDCFW11G','V65_MERGED');
  d.lineage=[{event:'C00356',kind:'merge',role:'survivor',other_number:OLD1,other_status:'merged',release:'6.5',area_fraction:0.380349},
    {event:'C00356',kind:'merge',role:'survivor',other_number:OLD2,other_status:'merged',release:'6.5',area_fraction:0.1}];}
{const d=from('T5JM9VFQ','V65_SPLIT',{number:NEW});
  d.lineage=[{event:'C99001',kind:'split',role:'new',other_number:'T5JM9VFQ',other_status:'split',release:'6.5',area_fraction:0.45}];}
{const d=from('T8AF3AE9','V65_DRAWN',{number:DRAWN});
  d.lineage=[{event:'C00357',kind:'drawn',role:'new',other_number:null,other_status:null,release:'6.5',area_fraction:1.0}];}
{const d=from('TA2WKG3S','V65_GONE');
  d.status_labels=[{status_label:'standing',source:'kyte',month:'2026-09'},{status_label:'gone',source:'kyte',month:'2026-11'}];}
{const d=from('TZ69KK1G','V65_BAD');
  d.dbh_v65=dbh({dbh_cm:'n/a'});d.height_v65=height({offset_basis:'by_eye'});d.link_v65={tier:'auto',marker_basis:'crown'};
  d.lineage=[{event:'C00356',kind:'merge',role:'survivor',other_number:'not a number',release:'6.5'},{event:'C00356',kind:'swap',role:'survivor',other_number:OLD1,release:'6.5'}];
  d.status_labels=[{status_label:'gone',source:'greehill',month:'2026-11'},{status_label:'gone',source:'kyte',month:'Nov 2026'},{status_label:'possible_duplicate',source:'kyte',month:'2026-11'}];
  d.genus_suggestion={genus:'quercus robur',band:'low',band_text:'score under 0.5'};}
{const d=from('T5JM9VFQ','V65_DBHONLY');d.dbh_v65=dbh({dbh_cm:15.5,dbh_lo80_cm:null,dbh_hi80_cm:null,stem_measure:'the largest stem'});}
// Lean: the crown top from the record's own crown key (NZTM metres), the trunk an invented offset from it; WGS84 by the tool's
// own NZTM series, rounded as a table would store it (7 decimals, about a centimetre).
const r7=v=>Math.round(v*1e7)/1e7;
const position=(seg,{dx=null,dy=null,r68=null}={})=>{
  const m=/:(\d+(?:\.\d+)?):(\d+(?:\.\d+)?)$/.exec(seg),tx=Number(m[1]),ty=Number(m[2]),[tlon,tlat]=fromNztm(tx,ty);
  const o={crown_top_lat:r7(tlat),crown_top_lon:r7(tlon),crown_top_x:tx,crown_top_y:ty,method_id:'attributes.lean@1',position_basis:'crown_top',
    trunk_lat:null,trunk_lon:null,trunk_r68_m:null,trunk_x:null,trunk_y:null};
  if(dx===null)return o;
  const x=tx+dx,y=ty+dy,[lon,lat]=fromNztm(x,y);
  return {...o,position_basis:'estimated_trunk',trunk_lat:r7(lat),trunk_lon:r7(lon),trunk_r68_m:r68,trunk_x:x,trunk_y:y};
};
// Nearby crowns and records (record_candidates, Tim's option A of 22 Nov 2026): a Council record left between crowns (counting
// nc which_crown) names the crowns, each crown names the record back. The distances and the second crown's number are invented.
const CROWN2=num('2NEAR0');
{const d=from('TV64C01V','V65_BETWEEN');
  d.record_candidates=[{role:'nearby_crown',other_number:CROWN2,rank:2,edge_distance_m:2.32},{role:'nearby_crown',other_number:'TADY8HB7',rank:1,edge_distance_m:1.92}];}
{const d=from('TV64C01V','V65_NEAR_ONE');d.record_candidates=[{role:'nearby_crown',other_number:'TADY8HB7',rank:1,edge_distance_m:0}];}
{const d=from('TADY8HB7','V65_NEARBY');d.record_candidates=[{role:'nearby_record',other_number:'TV64C01V',rank:1,edge_distance_m:1.92}];}
{const d=from('TADY8HB7','V65_NEARBY_TWO');
  d.record_candidates=[{role:'nearby_record',other_number:'TV64C01V',rank:1,edge_distance_m:1.92},{role:'nearby_record',other_number:CROWN2,rank:2,edge_distance_m:-0.4}];}
// Every row outside the contract: another role, not a tree number, the record's own number, a rank outside 1-3 or not a
// whole number, a distance that is not a number or over 50 m, and a crown's row on a record: the bare "No crown linked" stays.
{const d=from('TV64C01V','V65_CAND_BAD');
  d.record_candidates=[{role:'possibly',other_number:'TADY8HB7',rank:1,edge_distance_m:1},{role:'nearby_crown',other_number:'not a number',rank:1,edge_distance_m:1},
    {role:'nearby_crown',other_number:'TV64C01V',rank:1,edge_distance_m:1},{role:'nearby_crown',other_number:'TADY8HB7',rank:0,edge_distance_m:1},
    {role:'nearby_crown',other_number:'TADY8HB7',rank:1.5,edge_distance_m:1},{role:'nearby_crown',other_number:'TADY8HB7',rank:1,edge_distance_m:'far'},
    {role:'nearby_crown',other_number:CROWN2,rank:2,edge_distance_m:80},{role:'nearby_record',other_number:'TADY8HB7',rank:1,edge_distance_m:1}];}
// A crown holding a record's rows: nothing (nearby_crown rows show only where no crown is linked).
{const d=from('TADY8HB7','V65_CAND_CROWN');d.record_candidates=[{role:'nearby_crown',other_number:'TV64C01V',rank:1,edge_distance_m:1}];}
{const d=from('TW9QK0A0','V65_LEAN');d.tree_position_v65=position(d.identity.seg_key,{dx:1.2,dy:-0.9,r68:0.9});}
{const d=from('TW9QK0A0','V65_LEAN_TOP');d.tree_position_v65=position(d.identity.seg_key);}

const doc={source:'SYNTHETIC release 6.5 fixture (make_v65_fixture.cjs) on the release 6.4 fixture; every release 6.5 value is invented',metadata:meta,schema,trees,planting:null};
fs.writeFileSync(out,JSON.stringify(doc)+'\n');
console.log(`${out}: ${Object.keys(trees).length} trees (${Object.keys(trees).join(' ')}); old numbers ${OLD1} ${OLD2}, new ${NEW}`);
