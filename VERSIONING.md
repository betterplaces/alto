# Versioning

ALTO has two things that change on their own schedules, and each has its own version.

| | What it covers | Version | Where it is set | Tag |
|---|---|---|---|---|
| **Tool** | The interface: the map (`web/index.html`), the tree page (`web/tree.html`), Species maxima (`web/maxima.html`) and their modules, styles and tests | Semantic version, e.g. `0.2.19` | `web/version.js` (`ALTOVersion.TOOL.version`), nowhere else | `tool-v0.2.19` |
| **Data release** | Everything under `data/` on the site: tiles, per-tree and per-property records, release metadata | Release name, e.g. `v6.4`, `v6.5` | `release-metadata.json` (`release.data_release` from v6.2 on, and `release.dataset_version`) | `data-v6.5` |

The interface shows both together, with the release's date, for example **Release 6.5 · 6 Nov 2026 · Tool
0.2.19**, on the map, the tree page and Species maxima, and both go into every citation.

## Tool versions

Semantic versioning, read for an interface:

- **Major** (`1.0.0`): a change that breaks links or saved state people rely on (tree page URLs,
  `?tree=` links, saved comparisons), or drops support for a data release still online.
  `0.x` means the interface is still a research beta.
- **Minor** (`0.2.0`): new views, panels or controls; a reorganised layout; support for a new data
  field. Existing links keep working.
- **Patch** (`0.2.1`): fixes and wording that change no behaviour a user depends on.

Script and stylesheet URLs carry `?v=tool-<version>` so browsers fetch new files after a tool
release. Modules shared with a data release keep that release's stamp until they change.

## Data releases

A data release is named for the method generation that produced it (`v5` crown redraw, `v5.1`
continuity repair, `v5.2` record-to-crown links, `v6` growth form and smoothed outlines, `v6.1`
permanent tree numbers, `v6.2` reviewer-confirmed and palm-type crowns, `v6.3` benefit value, height and
record checks, height class and group areas, `v6.4` the October 2026 Council tree register, record links and
Council status, `v6.5` checked record links, crown corrections, ground reports and models fitted on the Council's 2025
street-tree scans). Its
`release-metadata.json` describes the data, not the interface:

- `release.dataset_version` (e.g. `metro-2026.10.10-pointcloud-v5.2`) identifies the build;
- `release.data_release` (e.g. `"v6.5"`) is the short name shown in the interface. Releases write it
  from v6.2 on; for earlier releases `version.js` reads it from `dataset_version`;
- `release.software_version` records **the tool version the data release was checked with** (the
  release tool should write it from `web/version.js` when it assembles the bundle). It is not the
  version of the interface people are using. The copy in `web/release-metadata.json` is the v6.5
  bundle's: it reads `0.2.19`, the tool v6.5 was checked with and went live with on 6 December 2026
  (see `CHANGELOG.md`). Releases before v6.2 left the field at `0.1.0`.

## Compatibility

The tool reads data through published contracts, and checks them rather than assuming:

- the detail and property bucket layout from each `schema.json` (`bucket_algorithm`);
- optional layers and products from `derived_products` and `artifacts` (the Council recorded
  positions layer, the v6 growth form, from v6.1 the alias table `derived_products.tree_ids`, and from
  v6.3 the Notable Group of Trees areas);
- tile fields that a release may not have (`gf6`, `link_class`, `tn`, and from v6.3 `hchk`, `lchk`,
  `grp`): absent fields render nothing;
- fields a release renamed, read by `web/release-fields.js`: tool 0.2.12 and later read both v6.2's and
  v6.3's names (`benefit_value_nzd_y` or `total_value_nzd_y`, `height_class` or `life_stage`,
  `crown_replacement` or `irreplaceability_class`), so one build serves either release;
- the tool build's derived tables for each release (comparisons, history, Species maxima, notable facts,
  and from 0.2.13 iNaturalist records and street-level links), in `derived/<dataset_version>/`, read only
  for the release whose `dataset_version` names them;
- from 0.2.17, field measurements in `field/measurements_v1.json` at the site root, published apart from
  data and tool releases; a site without the file shows no field measurements.

So a tool release normally works with the current and the previous data release. Tool 0.2.18 reads release 6.4's new
fields (the Council's status `cst` and the counting rule's `nc` on map markers; the `council_register`, `council_pair`,
`council_status`, `link_v64`, `counting`, `tree_species`, `checks_v64` and `council_licence` datasets; the separate
counts in `dataset.counting_v64`, each parcel's `n_council_records_not_counted` and
`n_street_nearby_not_counted`, and the reasons a street row carries in `evidence_tier`) and release 6.3's. Tool 0.2.19
reads release 6.5's new datasets (`dbh_v65`, `height_v65`, `checks_v65`, `link_v65`, `lineage`, `status_labels`,
`genus_suggestion`, `tree_position_v65`, `record_candidates` and the schema's per-field `provenance`) and reads releases
6.4 and 6.3 as 0.2.18 did. A data release
that changes a contract (a new bucket layout, renamed fields) needs a tool release that reads both
before it goes live.

## Tree IDs

Tree links (`/tree/<ID>`, `tree.html?id=…`, `?tree=…`) go through `web/tree-id.js`. From data
v6.1 every marker on the map has a permanent tree number (`T` + 6 characters + a check character, e.g.
`TMCTT6X4`), and the release lists an alias table under `derived_products.tree_ids` that resolves
every tree number, record ID and crown key published so far. Tool 0.2.3 and later show the number
as the tree's ID and use `https://alto.org.nz/tree/<number>` as its permanent link (from tool 0.2.17.1;
links made before it name alto.tfwelch.com and still reach the same tree); merged,
split and retired IDs open a page that says what became of them. With a release that has no alias
table, the resolver accepts the release `tree_id` (`akl_tree_…`, or without the prefix) as before.
Links made before v6.1 keep working. See [`docs/v61/tree-numbers.md`](docs/v61/tree-numbers.md).

## Tags and the changelog

Tag the commit that ships each version: `tool-vX.Y.Z` for the interface, `data-vN` for the commit
that documents a data release (its release metadata, data dictionary and method notes).

The public tags are the reference for each live build. At a `tool-v…` tag, `web/` is the interface
served at the site root, apart from the build's version stamps; at a `data-v…` tag,
`web/release-metadata.json` is the live release's. `tool-v0.2.1` and `data-v6` mark one snapshot,
`tool-v0.2.4` and `data-v6.1` the next, `tool-v0.2.13` and `data-v6.3` the one after, then
`tool-v0.2.17.1` (with data v6.3 unchanged), `tool-v0.2.18` and `data-v6.4`, and `tool-v0.2.19` and `data-v6.5`
the latest; versions released between two snapshots (tool 0.2.2, 0.2.3, 0.2.5 to 0.2.12 and 0.2.14 to 0.2.17;
data v6.2) have no tag, and their changes are in the
changelog and the next snapshot.

The commit ID in a live build's `tool-build.json` (`tool.source.commit`) belongs to the development
branch the interface is built from, not to `main`; use the tag to find a build's source here.

`CHANGELOG.md` has a Tool section and a Data section; each entry says which versions of the other it
was tested with.
