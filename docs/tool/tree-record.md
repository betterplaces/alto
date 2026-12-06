# Tree record: `alto.tree-record/1`

`web/tree-record.js` assembles everything ALTO holds about one tree as plain data: identity, records
and identifiers, key measurements with per-number provenance, measurements by source, LiDAR, outline,
species evidence, canopy by survey, benefits, height class and replacement, roots, comparisons with
similar trees (street, local board, Auckland), history across releases, reviews and corrections,
imagery, LiDAR point crops, place, nearby trees, photos and the height scenario. Presentations (the
tree page, the map's tree panel, later collection pages) read this object and decide the markup. The
module writes no HTML and estimates nothing new: every value is a stored release value, a value from a
published derived file, or a stated formula over them.

Tests: `node pipeline/tool/test_tree_record.cjs` (real v6 development records in
`pipeline/tool/fixtures/tree-records-v6dev.json`, derived files through a stub fetch).

## Use

```js
// Browser: load after version.js, tree-id.js, sources.js, growth-form.js, record-links.js,
// tree-summary.js, tree-details.js (and tree-ground.js, property.js, alto-viz.js for the network parts).
const env = {dataBase: './data', siteRoot: '.', metadata};   // metadata = release-metadata.json
const rec = await ALTOTreeRecord.load(input, env);           // throws {code:'invalid'|'not_found'}
render(rec);                                                 // everything synchronous is ready
await ALTOTreeRecord.enrich(rec, env, {onPart: (name, rec) => renderPart(name, rec)});
ALTOTreeRecord.fromMap(rec, {points, tileProps});            // from a MapLibre map, if the page has one
await ALTOTreeRecord.parcel(rec, env, parcelId);             // parcel id from the map's properties layer
```

- For the map's tree panel: `fromTile(props, env)` on click, then `load(id, env, {members: 0})` (one
  bucket) and draw again.
- `load(input, env, {members = 15})`: resolves the ID (`ALTOTreeId.resolve`), reads the tree's detail
  bucket and up to `members` of its crown's other records (0 for a quick panel), then `assemble`.
- `assemble({id, record, schema, members, memberCount, metadata, resolved, env, live, props})`:
  the synchronous core; pure, used by the tests.
- `fromTile(props, env)`: a record from map-tile properties alone (`loaded: false`; identity and
  `summary` only) so a panel can draw at once.
- `enrich(rec, env, {parts, onPart})`: fills `context`, `history` (lineage), `corrections`,
  `lidar.points`, `imagery`, `place`, `photos`, `field`; `scenario` only when asked for and `tree-future.js` is
  loaded. Each part is set on `rec` and reported through `onPart(name, rec)` as it arrives.
- `fromMap(rec, {points, tileProps, radius = 40})`: nearby trees and land type from rendered map features.
- `setLive(rec, live)`: a reviewed ground measurement (KYTE) replaces modelled values where it measures them.
- `fieldFile(env)`: reads `<siteRoot>/field/measurements_v1.json` once a page load (shared by every tree);
  `fieldTrunk(number)`: a tree's newest field trunk measurement once it is read, for pages without a record.
- `toJSON(rec)`: a plain copy (internal fields `summary`, `_ctx`, `_env` are not enumerable).
- Helpers: `percentile(value, quantiles, probabilities)`, `exact(value, sortedValues)`, `tileOf(lon,
  lat, z)`, `fnvShard(id, n)`, `methodRef(methodId)`.

`env`: `dataBase` (`./data`), `siteRoot` (`.`; the beta sets `..`), `metadata`, `version` (cache stamp;
default `assembly.tile_version`), `kyteBase` (`<siteRoot>/kyte`), `derivedBase` (default
`<siteRoot>/derived/<dataset_version>`; `window.ALTO_DERIVED_BASE` overrides, `{release}` is replaced
by the dataset version).

## Conventions

**Status** of a part: `pending` (not asked yet) · `ready` · `none` (nothing recorded for this tree) ·
`not_published` (this release has no such file) · `release_mismatch` (the file was built for another
release and is not used) · `unavailable` (request failed) · part-specific values listed below.

**Quantity** (every number a presentation shows):

```
{key, label, value, unit, text, kind, range, provenance}
kind:  measured | recorded | model | derived | rule
range: {low, high, text, basis, label} | null      e.g. label 'Segmentations', text '134.5–315.5 m²'
```

`measured`: read from a survey (LiDAR, a reviewed ground measurement). `recorded`: as a source
supplied it (species name, schedule). `model`: a model estimate (trunk diameter, benefits, height class,
growth form, regrowth time): never present it as a confirmed fact. `derived`: a fixed formula over
measured values (equivalent-circle diameter, smoothed outline). `rule`: a class assigned by a stated
rule (irreplaceability).

A `range` exists only when its two ends differ as printed, so no value carries a zero-width range
("23.7–23.7 m"); the same holds for the spreads written into `provenance.uncertainty.text`.

**Trunk diameter** (DBH, at 1.4 m above the ground, on a slope from mid-slope: the New Zealand convention, from
tool 0.2.15; earlier tools said 1.3 m above the uphill ground, and no estimate changed) is never measured by the
release. It holds two models: `assets.dbh_cm_crown_est` (crown size and height; `roots.dbh_cm` repeats it) and
`services.dbh_cm_est` (the benefit equations). `measures.trunkDiameter` is their median, the central
estimate (design system 4.8), with their spread as its range (`label: 'Trunk models'`); its method links
to `v5-methods.html#trunk-diameter`. A reviewed KYTE tape measurement replaces both (`kind: 'measured'`); its
method names the height the visit stored (`measuring_height_m`).
`measures.rootProtection` is the root protection radius from that value: 12 × trunk diameter, the area
capped at 707 m² (the release's rule), with the range the trunk range implies.

**Provenance** (one per Quantity; `rec.provenance` lists them all, ids unique per record):

```
{id: 'p-height', label: 'Height', kind: 'measured', source, date: {iso, text} | null, method: {id, text, href, doc} | null,
 model: {id, version, validation} | null, uncertainty: {text, low, high, basis} | null,
 release: 'v6', dataset, field, note}
```

Besides the key measurements, provenance entries are attached to: each `bySource` column
(`p-col-<key>`), `lidar.measurements`, `surveys[].height`, `roots`, and, once they arrive, `context`,
`scenario`, `place.board`, `place.parcel` and `nearby`; `rec.provenance` is refreshed as parts arrive
(ids already listed keep their place, so a page can number notes in arrival order).

`method.href` is the release methods page (`v5-methods.html` …) or the method document in the public
repository; `method.doc` is the repository document. `model.validation` comes from
`release-metadata.json` `models[].validation_status`.

**Dates** are `{iso, text}` (`text` in en-NZ, e.g. "31 Jan 2024"; a prefix such as "flown " or
"snapshot " when it says what the date is).

## The object

| Key | Contents |
|---|---|
| `schema` | `'alto.tree-record/1'` |
| `loaded` | `true` when built from the full record; `false` from a map tile |
| `id`, `shortId`, `url`, `mapUrl` | canonical tree ID, short form, tree page and map links |
| `request` | `{input, canonical, status, resolvedBy, note}` from the ID resolver |
| `release` | `{data: 'v6', dev, datasetVersion, updated, public{text: 'Release 11 Oct 2026 · Tool 0.2.0', preview}, snapshot, bucketSchema, tool, status, statusText, label, methodsHref, repository}`; `public` is the release as the interface names it (by its date; the number stays in provenance) |
| `citation` | citation string with tree ID, data and tool versions |
| `identity` | `{title, latin, nameKind: recorded\|model\|none, nameNote, category, detection, growthForm, protection, protectionStatus, notable, evidence, crownLink, quality, primarySource, badges[{key,label,tone,title}], recordCount, sources[{key,label,count}], recordSources[{key,label}], position{lon,lat,basis}, crownRepresentative}`. `protection` is the schedule entry or `null`; `protectionStatus` is said for every tree: `{status: protected\|not_protected\|unknown, label, entry, schedule, law: 'Auckland Unitary Plan, Schedule 10', line, sentence, checked, source}` (`unknown` only for a map-tile record whose tile does not carry the flag; `checked` says what "not protected" was checked against: the Notable Trees schedule as published in the release). `sources` names every kind of evidence on the crown; `recordSources` only the datasets of the records counted in `recordCount`, and the records badge (`N records · M sources`, with `records` and `sources` counts) uses it |
| `measures`, `measureOrder` | key measurements by key, in display order: `species`, `growthForm`, `height`, `crownArea`, `crownOutline`, `crownDiameter`, `trunkDiameter`, `trunkEstimate` (a tree measured in the field), `rootProtection`, `lifeStage`, `benefits`, `carbonStored`, `stormwater`, `replacementYears`, `irreplaceability`, `protection` (each a Quantity; absent when the record has no value) |
| `records`, `moreRecords` | every source record on the crown, this tree first: `{treeId, self, mapMarker, detection, source{key,name,kind,group}, role, sourceId, objectId, href, species{common,latin,basis}, owner{raw,class}, snapshot, position, link{class,text,score,edgeDistance,topDistance}, protection{label,type}, crosswalk{from,to}, review, streetView}`; `moreRecords` = linked records not loaded |
| `identifiers` | every code that identifies the tree `{kind, code, href, tree_id, self, note}` |
| `bySource` | `{columns[{key,label,when,height,crownDiameter,crownArea,outlineArea,trunk,trunkKind,form,formKind,note,heightNote,method}], rows[{key,label,unit}]}`: values side by side by source (v5 crown, v4 crown, raster crown, canopy height at the record, 2016/2013 LiDAR, the source record, KYTE) |
| `outline` | how the crown and its links were drawn: `{segmentation{text,method}, crownKey, cellArea, gapFilled, smoothed{area,method,methodRef}, structure{call,merged,kind:'model'}, recordsOnCrown, inventoryRecords, earlierCrownsOverlapping, laterCrownsOverlapping, recordLink{text,class,edgeDistance,score,method}, evidenceTier{key,label}, review{status,reason}}` |
| `lidar` | `{profile{bands[], bandHeight:1, total, basis, crownTop, source} \| null, measurements[Quantity], points}` (points below) |
| `species` | `{recorded{name{common,latin}, asSupplied, source, basis, classFromName}, growthForm, growthFormStatus: scored\|not_scored\|not_in_release, legacy{model, calibrated:false, probabilities[]}, photoLead}` |
| `surveys` | 2013, 2016, 2024: `{year, status: matched\|absent\|outside\|none, line, outline, height: Quantity\|null, matchedHeight, area, cover, position}`; `position` `{lon, lat, basis}` is where an earlier survey's canopy was matched to this tree (the trajectory point), `null` for 2024 and unmatched years |
| `surveyChange` | `{rates[{from, to, value}], unit:'m/yr', implausible, fate, provenance}` from the matched canopy heights, or `null` |
| `setting` | where the tree stands, as joined by earlier builds (each part with provenance): `water{floodPlain, floodProne, floodProneMaxDepth, overlandFlowDistance, stormwaterPipeDistance, catchpitDistance}`, `heat{airTempMean, airTempMax, paved, buildings, trees}`, `surface{impervious, roads, buildings, other, radius:30}`, `neighbourhood{neighbours25, neighbours50, nearestTree, canopy25, canopy50, growthSetting, edgeTree, dominance, clusterSize}` (earlier crown); `null` when none is stored |
| `benefits` | `{status: estimated\|scenario_only\|not_estimated, rows[{key,label,quantity{value,unit,text,detail},value}], total{value,low,high,text,rangeText}, method, classUsed{key,label,source}, confidence, uncertaintyFactor, lai, biomass{aboveKg,belowKg}, growthFormBasis, assumptions{}, note}` |
| `lifeStage` | the height class (decision TS-07): the release's stored `life_stage` (`key`: juvenile, young, semi-mature, mature, veteran) named by size (`label`: Very small, Small, Medium, Large, Very large; `web/tree-summary.js` `HEIGHT_CLASS`), from height as a share of the class reference height. `{status, key, label, band, detail, definition, scale[{key,label,from,to,band,current}], referenceHeights, age: null}`. The `lifeStage` measure (label "Height class") adds `share` (the whole per cent printed, kept inside the class's band; `null` when the height shown falls outside it) and `band` |
| `replacement` | `{years, startYear, reachYear, rate, marks[{share,year}], irreplaceability{key,label,definition}, classes[{key,label,rule}], cost: null}` (no dollar replacement cost exists in the data) |
| `roots` | root-space scenario, or `null` when the release has none for the tree: `{kind:'scenario', rpaRadius, rpaArea, rpaRange{low,high,areaLow,areaHigh} \| null, rpaBasis, rule{factor:12, areaCap:707}, trunk{central,low,high,kind}, stored{rpaRadius,rpaArea,dbh}, effectiveRadius, effectiveArea, foragingRadius, constraint, basis, method, confidence, provenance}`. Present whenever the release stores a protection radius (a LiDAR-detected tree has one without an effective rooting radius). `rpaRadius` is 12 × the central trunk estimate (area capped at 707 m², the release's rule), `rpaRange` the radii of the lowest and highest trunk models; `stored` keeps the release's own values (from one model) |
| `context` | comparisons with similar trees (below) |
| `history` | `{status, source: 'record', releases[{release, date, crown{key,height,area,method}, role, evidence, events[{kind,text,method}], current}], lineage, lineageStatus, lineageReleases, lineageSource}`: crowns, links and repairs from the record's own fields; map-marker and ID changes (`kind: 'id'`) from `tree_history` when published. Roles are stated only where the record holds them for that release (v4 and the release on the page) |
| `corrections` | `{status: ready\|none\|pending, items[{id, kind, basis: record\|ledger, date, summary, by, status, appliedIn[], outcome, evidence[], basedOn[{kind,ref,date,summary}]}], receipt{release,generated,ledger,matches,url}, receiptStatus}`; a field observation the record holds (`ref`: its observation ID) that a decision cites in its `evidence` (`tree_field_observation_v5:<id>`) is folded into that decision's `basedOn`, so one review is listed once |
| `imagery` | `{status, current{source,date,resolution,provider}, surveys}`; `surveys` (from `tree-imagery.js`): `{status: available\|not_available, provider, archive, catalogue, licence, surveys[{id,label,kind,gsd,start,end,title,licensors,collection}]}`, the LINZ aerial surveys of Auckland since 2010 that the tree page reads at the tree in the browser (keyless, from LINZ's open imagery archive; the page's "Aerial imagery through time" section draws the crown in each survey that covers it) |
| `place` | `{status, board{name,canopyCover,canopyCoverBasis}, outsideBoards, landType{key,label,basis}, parcel{status,id,landType,zone,area,canopy,canopyCover,trees,benefits,href}}` |
| `nearby` | `{status, radius, basis, trees[{treeId,title,nameKind,protected,source,height,crownArea,distance,href}]}` |
| `photos` | `{status, visits[] (KYTE API), lead{name,common,score,organ,source}, live}` |
| `field` | field measurements: `{status: ready\|none\|not_published\|unavailable\|pending, updated, entries[Quantity]}`, each entry a measured trunk diameter (`field1`, `field2`…, newest first) with `field{value, height, measurements, teams, classes, spread, method, from, to, dates, by, review, ref}` and `words{method, counts, review}`. Read from `<siteRoot>/field/measurements_v1.json` (`field_measurements_v1`; outside `data/`, so a data release leaves it; read once a page load with `cache: 'no-cache'`, no version stamp). A 404 or 403, or another file version, is `not_published`; a failed read is `unavailable`; entries without a trunk diameter, the height it was read at or who read it are left out. A tree with an entry is measured: `measures.trunkDiameter` is the newest entry (labelled with its own height), `measures.trunkEstimate` keeps the release's models (with `how`, its method), and the root protection radius and root space follow the measured trunk, as for a KYTE reading. A reviewed KYTE single-trunk reading stays first; the field entries are still listed |
| `scenario` | `{status, kind:'scenario', anchor{year,height}, points[{year,height,low,high}], rate, personalRate, neighbourWeight, model{id,validation}, basis}` |
| `know` | KYTE routes `{task: species\|age\|removed\|outline, title, text, href: <kyte>/?tree=<id>&task=<task>&release=<dataset version>}` (KYTE `docs/REPORTS.md`; `release` is left out when the metadata gives no dataset version) |
| `lines` | the release's own lines about the tree, `[{key, label, text, tone, href, links[{text,href}]}]`, shown under the name on the panel and the tree page. Release 6.4 (tool 0.2.18) adds, first: `council_status` (label "Council status"; the text is `council_status.note` whole, as status_v64 words it, or with the tile's `cst` alone "Auckland Council's tree register (October 2026) lists a tree here as Removed."), `not_counted` (the counting rule, from `counting.nc` or the tile's `nc`), `several_species`, `june_name`, `nztr_name` and `nztr_species` (from `tree_species`), and `planting` (once the `planting` part is ready, in a release that has it: release 6.4 has none); then release 6.3's `height_check`, `link_check` (release 6.4's re-run level from `checks_v64` first, where a record carries one, a cleared check included), `schedule_entry`, `note` and `licence` |
| `council` | release 6.4: each record on the tree from Auckland Council's tree register as retrieved 18 Oct 2026 (source `council_tree_register_geomaps`), as a data sheet: `[{treeId, self, sap, owner, status, rows[{key, label, value, sub}], credit, links[], permission, outcome}]`; `rows` keys `sap`, `site`, `owner`, `status`, `names`, `accepted`, `type`, `origin`, `planted`, `updated`, `retrieved`, `pair`, `link`, each present when the record carries it. Read from the record's `council_register` (as `release_tools/products_v64.py` publishes it: `sap_id`, `site`, `owner`, `status`, `latin_raw`, `latin_code`, `common_raw`, `common_code`, `accepted_name`, `accepted_kind`, `origin`, `tree_type`, `planted_on` with `planted_date_shown`, `council_record_updated`, `record_last_edited_utc`, `retrieved`), `council_pair` (`june_tree_id`, `distance_m`, `name_agree`, else `species_agree`), `link_v64` (`outcome`) and `council_licence` (`note`, the line under the record). `council_protection_field`, `council_heritage_field` and `functional_location` are never shown. The crown's October records are read beside its listed ones (`identity.members_json` lists only earlier records): `octoberIds(record)` names a June record's October pair (`council_pair.october_record_id`), the record that gives the species (`tree_species.species_record_id`) and each status label's record (`akl_tree_crg_<council_status.sap_id>`); their SAP IDs join `identifiers`. Empty for an earlier release |
| `planting` | a release with planting dates from the aerial photographs (held for release 6.6; releases 6.4 and 6.5 have none, so no line shows, as in release 6.3): `{status: ready\|none\|not_published\|release_mismatch\|unavailable\|pending, year, firstSeen, absentIn, basis, label, text}` from the derived product `planting` (`planting_v1/index.json`, schema `alto.tree-planting/1`, with `path` and `shards`; the stage writes one file, `planting.json`, and the tool build shards it by tree number, FNV-1a mod 256 in hex; each entry `{planted_about, first_seen, absent_in, basis}` or `[planted_about, first_seen, absent_in]`; `basis` names the index's `basis` entry, whose `line` is the label and `photos` the surveys of each photo year). Only trees the aerial photographs show arriving after 2000 have one; the label is "Planted about YEAR (±5 years), from aerial photos", the text names the first photos the tree is in and the last without it, then the method as the index states it (`basis.<key>.text`, with the run's lags and test numbers). A Council planting date stays its own `council` row |
| `provenance` | all provenance entries on the record, for footnotes |

### Release 6.5 datasets (tool 0.2.19)

Each reader takes one dataset of the full record (`record.datasets.<key>`) and shows nothing when the record does not hold it,
so a release 6.4 or 6.3 record reads exactly as in tool 0.2.18 (`pipeline/tool/test_release_v65.cjs` compares the two tools'
rendering of every fixture record). A value outside the words listed gives nothing. The readers are exported as
`ALTOTreeRecord.v65`.

| Dataset | Fields | What the page shows |
|---|---|---|
| `dbh_v65` (one row) | `dbh_cm`; `dbh_lo80_cm`, `dbh_hi80_cm` (the 80% interval; no range without both); `flag` 0/1; `flag_reasons` (comma list: `height_above_range`, `height_below_range`, `area_above_range`, `area_below_range`, `genus_unknown`, `multi_tree`, `not_road_land`); `genus_basis` (`record`, `model`, `none`); `measuring_height_m` (null: the supplier states none); `stem_measure`; `method_id` | `measures.trunkDiameter` "Trunk diameter" (never "at 1.4 m") with "Likely range (8 in 10)" and the flag in words; beside a measured trunk, `trunkEstimate` (field) or `trunkEstimate65` (KYTE) "Trunk diameter, release 6.5 estimate"; `trunkEstimate64` "Trunk diameter at 1.4 m, release 6.4 estimate" (0.2.18's value); `trunkBenefits` "Trunk diameter used for the benefit estimates" (`services.dbh_cm_est`). Root space and benefits keep release 6.4's values. None where the height is not plausible |
| `height_v65` (one row) | `height_raw_m`, `height_corrected_m`, `height_lo_m`, `height_hi_m`, `interval_pct`, `offset_basis` (`genus_median`, `genus_median_shrunk_to_overall`, `overall_median`), `flag`, `method_id` | `measures.height` relabelled "Height as surveyed (2024 LiDAR)" (its value unchanged: comparisons, maxima, checks and totals keep it); `measures.heightCorrected` "Corrected height" with its range and basis, not for a height that is not plausible |
| `checks_v65` (rows, the shape of `checks_v64`) | `check`, `scope`, `level`, `level_v64`, `change`, `rules`, `note`, `excluded_from` | outranks `checks_v64`; a height row with level `implausible` and rule `structure` (in either dataset) reads "Listed height is not this tree's"; the estimates are withheld as for any height that is not plausible (the release writes those values null, as release 6.3 does) |
| `link_v65` (one row) | `tier` (`verified`, `v64`), `reason`, `marker_basis` (`crown`, `council_point`) | line `link_tier` "Record and crown link": "Checked and confirmed in release 6.5." or "As published in release 6.4.", and for `council_point` the marker sentence |
| `lineage` (rows) | `event` (C + 5 digits), `kind` and `role` (`merge` survivor or absorbed, `split` part or new, `drawn` new), `other_number` (null for a tree drawn at review with no neighbour named, as C00357), `other_status`, `release`, `area_fraction` | line `tree_numbers` "Tree numbers", one sentence per row, each number linked |
| `record_candidates` (rows) | `role` (`nearby_crown` on a record with no crown linked, `nearby_record` on a crown), `other_number` (a tree number, not the tree's own), `rank` (1–3), `edge_distance_m` (from the record's recorded position to the crown's edge; 0 or less: inside; null: not given; at most 50 m) | on the record: the badge "No crown linked" becomes "Between T… and T…" (one crown: "Near T…"), each number a link, and line `nearby_crowns` "Nearby crowns" with each crown's distance and "These are nearby crowns, not a match"; on the crown: line `nearby_records` "Another Council record here" ("Other Council records here" for two or three) naming each record as possibly this tree, linked. At most three of each, by rank; any other row gives nothing |
| `status_labels` (rows) | `status_label` (`gone`, `stump`, `dead`, `replaced`), `source` (`kyte`), `month` (YYYY-MM) | line `still_standing` "Still standing?", the newest report by month; never a name or a visitor's words |
| `genus_suggestion` (one row) | `genus`, `common`, `band` (`high`, `medium`), `band_text`, `model_id`, `method_id` | line `genus_suggestion` "Genus suggested by the aerial-photo model", labelled a machine-learning suggestion, with the credit to the Council's 2025 street-tree scans its model was trained with |
| `tree_position_v65` (one row; only where lean is public) | `crown_top_lat`, `crown_top_lon`, `crown_top_x`, `crown_top_y` (the crown top, kept); `position_basis` (`estimated_trunk` a moved crown, `crown_top` not moved); `method_id` (`attributes.lean@1`); `trunk_lat`, `trunk_lon`, `trunk_x`, `trunk_y`, `trunk_r68_m` (a moved crown only) | line `trunk_position` "Estimated trunk position" and `rec.trunkPosition` (the trunk, its r68 circle as a closed WGS84 ring, the offset): the tree page's map draws the trunk marker and its circle in `--viz-overlay-alt` beside the crown top's own marker, which stays the height point. Only for `estimated_trunk` with `attributes.lean@1`, both points' grid and WGS84 offsets agreeing (within 0.05 m + 0.5%), and an offset more than `trunk_r68_m` (LN2; an offset equal to it as stored, within 1e-6 m, is a tie LN2 has already moved, and is shown) and at most 30 m; else nothing. The line's wording waits for Tim's yes (lean note, step 12) |
| schema `datasets[i].provenance` | `{<field>: {class, source, method_id}}`, class `measured`, `from_record`, `modelled`, `derived`, `registry` | each value whose dataset and field are listed: `provenance.valueClass` and a "Kind of value" row in its pop-over |

The new lines follow `link_check` in `lines`, in the order above. Map tiles gain no property.

### `context`: where the tree sits among comparable trees

```
{status: ready | not_published | release_mismatch | no_class | none | pending | unavailable,
 release, generated, class{key,label,source}, population, metrics,
 self{inPopulation, basis},
 scopes[ {scope: street|board|auckland, name, status, definition, n,
          metrics{height|crownArea|benefits: {value, unit, percentile, share, rank, of, exact, text, distribution}},
          irreplaceability{key, inClass, shareInClass, shareAtOrAbove, n, counts} } ]}
```

`distribution` is the group itself, for drawing it: `{kind: 'values', values[]}` (a small street group, sorted)
or `{kind: 'quantiles', quantiles[], probabilities[]}`.

Comparable trees are the release's current crowns with a benefit estimate (one per crown, the set the
release totals use) of the same tree class (the class the benefit estimates used:
`services.species_class`). `percentile` is the share of the group below the tree's value (ties split
evenly); `share` rounds it down so a statement never overstates; `text` is a data-sheet phrase
("Taller than 87%", "Top 1%", "3rd tallest of 27"). Small street groups are published as their sorted
values, so their ranks are exact (`exact: true`). A street is compared only when at least
`MIN_STREET_N` (10) trees of the class share it: a smaller street group keeps its name and `n` with
`status: 'small'` and no metrics ("Tallest of 2" says nothing), and pages leave its row out and state
the rule. Regrowth time is crown area ÷ a class growth rate, so
within a class it ranks exactly as crown area; irreplaceability is given as the share of the group in
the tree's class and in that class or higher.

## Derived files

Looked up in `release-metadata.json` `derived_products` (path from the site root) first, then in
`env.derivedBase`. Each states the `release` (dataset version) it was built for; a file built for
another release is not used.

| File | `derived_products` key | Contents |
|---|---|---|
| `tree_context/comparisons.json` | `tree_context` | `{schema:'alto.tree-context.comparisons/1', release, release_label, generated_utc, population{description,short,n}, classes{key:label}, metrics{key:{label,unit,field}}, probabilities[0…100], auckland{class:{n, q{metric:[…]}, irr{class:count}}}, boards{name:{class:{…}}}, board_layer, streets{path:'streets/{z}/{x}/{y}.json', zoom, max_distance_m, source}}` |
| `tree_context/streets/{z}/{x}/{y}.json` | (via `streets.path`) | `{addresses[[lon,lat,streetIndex]], streets[{name, board, groups{class:{n, values{metric:[sorted]} \| q{metric:[…]}}}}]}`; a tree's street is the street of its nearest address point within `max_distance_m` |
| `tree_history/index.json` + `{shard}.json` | `tree_history` | built by `pipeline/tool/build_tree_history.py` from the tree-ID audit's release comparison: `{release, source, transitions{release: n}, releases[], shards, path:'{shard}.json', changes{code: wording}}`; shard = FNV-1a(tree ID) mod `shards`, hex; each shard `{tree_id: [{release, change, moved_m, seg_from, seg_to, role_to}]}`. The record merges these events into `history.releases` |
| `tree_points/index.json` | `tree_points` | `{release, format:'alto-points/1', subset, source, crs, quantum, trees{id:{file,n,bytes,origin}}}` or `shards` + `shard_path` |
| `planting_v1/index.json` (+ `planting.json`; built: `planting_v1/by_number/index.json` + `{shard}.json`) | `planting` | planting dates from the aerial photographs, by tree number (see `planting` above), held for release 6.6. The stage writes an index over one file; `pipeline/tool/build_web_beta.py` shards it in `by_number/` beside it, keeping every field of the index and the files as they are, and points the build's manifest at the new index (a draft key, `tree_planting`, is still read) |
| `corrections-applied.json` | `corrections_applied` | the release's receipt of the corrections ledger (`alto-corrections/1`, `release_tools/corrections.py` in the research repository): a `corrections` list (also accepted: `applied`, `items`, `decisions`). An item belongs to the tree when any tree ID anywhere in it (subject, object, crown `anchor_tree_id`, observation `filed_under_tree_id`) is the tree or another record on its crown, or any `seg_key` in it is the tree's crown. Shown: `id`, `type`, `decided_on`, `reviewer`, `summary`, `status`, `outcome` (applied, recorded_in_release, …), `reason`, `applied_in` |
