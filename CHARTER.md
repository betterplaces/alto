# ALTO charter

Charter version 1.1, 19 December 2026

ALTO, the Aotearoa Long-term Tree Observatory ([alto.org.nz](https://alto.org.nz)),
is run by the Better Places Lab at Te Pare School of Architecture and Planning,
Waipapa Taumata Rau | University of Auckland.

ALTO is run independently of any council, company, government or agency.
Data from other sources is used only as its providers allow (section 2).

This charter sets out what we commit to for ALTO. Version 1 covers openness, Māori data,
and keeping ALTO's records usable for the long term.
We keep it in this repository so that every change to it is public and dated.
A commitment marked *(in progress)* is one we have made but don't yet meet in full.

## Openness

### 1. Open licences

- ALTO's own data is under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/),
  on alto.org.nz and in every release and deposit.
  By ALTO's own data we mean its tree crowns and their outlines, heights and crown sizes,
  canopy and ground cover, tree numbers, estimates, the links between records and trees,
  and the figures and summaries built from them.
- ALTO's documents are under CC BY 4.0: the documents in this repository's `docs/` folder
  ([docs/LICENSE.md](docs/LICENSE.md)), and the site's methods pages and release notes.
- ALTO's code is under the MIT License ([LICENSE](LICENSE)).
- All three are free. You may use, share and build on them for any purpose, including commercial use,
  as long as you credit ALTO as each licence asks. For the code, that means keeping the MIT copyright
  and licence notice. How to credit ALTO's data is on [Using ALTO's data](https://alto.org.nz/terms.html).
- The Better Places Lab name and logo are not covered by these licences ([NOTICE](NOTICE)).

### 2. Credit every source and keep its terms

- [Sources and credits](https://alto.org.nz/credits.html) lists each source we use,
  with the licence we use it under and a link to the original.
- When a tree page shows something because another source lists it, the page says so,
  and links to that record where a link exists.
- We don't copy text or photographs from other websites.
- Council records stay under their council's terms, OpenStreetMap data under the Open Database Licence 1.0,
  and iNaturalist observations under each observation's own licence.
  New Zealand Tree Register records are shown with the Register's permission and linked,
  not offered for reuse from ALTO.
  Our CC BY licence doesn't cover any of these.
- Where we are unsure whether a provider's terms allow a use, we ask the provider first.
- We don't publish a data release until every source it uses has a credit line, a licence and a link. *(in progress: the Wellington and Christchurch releases are built this way;
  Auckland's release checks only its newer sources so far.)*

### 3. Methods and rules first, then results

- Since release 5, each release has a methods page that says how it was made and what changed.
  The [Methods](https://alto.org.nz/methods.html) page lists Auckland's;
  Wellington's and Christchurch's are linked from each place's map.
- Before we read the results of a new layer, we write down the test it has to pass.
  If a layer fails, we leave it out of the public release or show it only as a preview.
- When we change a rule, we write the change down and date it before we rebuild the data,
  and the release's methods page says what changed.

### 4. Best estimates, revised in the open

- ALTO's figures are estimates from LiDAR and aerial photographs.
  We publish our best estimate, say how we made it, and give a range where we have one.
- When better numbers come in, we revise the estimate in a new release.
  Earlier releases stay listed on the Methods page, from release 5 on.
- Releases are numbered and dated. Tree numbers are permanent and never reused,
  and record IDs published in earlier releases still lead to a tree, or to a page saying why none does.
- When we fix the data, we don't drop trees a release already provides.
  If we're unsure about a tree, we label it as uncertain.
- Where a place lacks something a measure needs, we say so ("not assessed", "not yet")
  rather than leave a blank or guess a value.
- Please check a tree on the ground before relying on one of its figures.
- ALTO isn't a statement of a tree's legal protection. Where a tree page shows a council listing,
  such as the Notable Trees schedule, the council decides whether the tree is protected.

### 5. Corrections and better numbers are welcome

Tell us if something is wrong, or if you have a better number.

- Open an issue on this repository.
- Email [t.welch@auckland.ac.nz](mailto:t.welch@auckland.ac.nz), also to correct a credit
  or to ask for something to be changed or removed.
- On the ground, use [KYTE](https://alto.org.nz/kyte/) to send a photo or a measurement,
  add a tree the map has missed, or report one that has gone.
  A reviewer accepts each visit before it appears in ALTO.

We add accepted corrections to ALTO's corrections ledger and apply them at the next release.

### 6. Deposits with DOIs on Zenodo

- We deposit ALTO's data releases and code snapshots on [Zenodo](https://zenodo.org), each with its own DOI,
  so they can be cited and kept for the long term, independent of any one employer.
  *(in progress: releases 6.4 and 6.5 are deposited; later releases and code snapshots are not yet.)*
- Zenodo is the only home for ALTO's deposits, so no release has a second copy elsewhere with its own DOI.
- Releases 6.4 and 6.5 are deposited now. The concept DOI, [10.5281/zenodo.23973243](https://doi.org/10.5281/zenodo.23973243),
  leads to the latest version. To cite release 6.5, use [10.5281/zenodo.25375627](https://doi.org/10.5281/zenodo.25375627);
  to cite release 6.4 (version 3), use [10.5281/zenodo.24885747](https://doi.org/10.5281/zenodo.24885747).
- If ALTO ends, its tree numbers and the record IDs from earlier releases will still lead to their records:
  each release's deposit holds the tables that link them, and we will leave a simple lookup page online.
  *(in progress: the release 6.4 deposit holds them for Auckland's metropolitan trees; newer numbers aren't
  deposited yet, and there is no lookup page yet.)*

### 7. What openness doesn't cover

- **Other people's data.** See section 2.
  In ALTO's open deposits (release 6.4 version 2 onwards), council records appear as identifiers and links only.
  We train or fit some of ALTO's models on Auckland Council's 2025 street-tree scans,
  and we credit the Council for that data. We don't publish the scans' own values for each tree.
- **Personal data.** We don't name KYTE contributors on ALTO or in its deposits.
  You can delete what you have sent to KYTE; see [Photos and privacy](https://alto.org.nz/kyte/privacy.html)
  and [How ALTO looks after your data](https://alto.org.nz/privacy.html),
  or write to [hello@alto.org.nz](mailto:hello@alto.org.nz).
- **Kauri.** Kauri are on the map like any other tree, but KYTE never sends anyone to one.
  A visit means standing on its roots and moving soil, which can spread kauri dieback.
- **Private land.** KYTE's Find only sends people to trees on public land.
- **Sites of significance to mana whenua.** See section 9.
- **Security details.** We keep passwords, keys and server settings out of the public code.

### 8. Accessible to everyone

- We aim for ALTO's public pages to meet [WCAG 2.2](https://www.w3.org/TR/WCAG22/) level AA. *(in progress)*
- Colours on maps and charts stay distinguishable for readers with colour-vision deficiency,
  and colour never carries meaning on its own.
  *(in progress: some map colour modes tell categories apart by colour and a legend only.)*

## Māori data and mana whenua

### 9. Māori data

- Tree records can be Māori data. We follow the
  [CARE Principles for Indigenous Data Governance](https://www.gida-global.org/careprinciples)
  (Global Indigenous Data Alliance, 2019) and Te Mana Raraunga's
  [Principles of Māori Data Sovereignty](https://www.temanararaunga.maori.nz/principles-of-maori-data-sovereignty) (2018),
  alongside the [FAIR principles](https://doi.org/10.1038/sdata.2016.18).
  Where CARE and FAIR pull apart, CARE comes first.
- We don't put a dollar value on trees at sites of significance to mana whenua.
  In Auckland these are the sites in Schedule 12 of the Auckland Unitary Plan and the 14 Tūpuna Maunga.
  Wellington and Christchurch don't show dollar values for any tree yet; when they do, the same rule applies there,
  using the council's own list of sites of significance for that place, fixed before those values are built.
  The trees stay on the map with everything else we know about them, and we never draw or list the sites.
- If mana whenua ask us to change how ALTO shows a site, we act on it.
  We put the records concerned on hold on the live site within one working day of the request.
  *(in progress: each hold is done by hand today, and can take longer.)*
  A hold can't recall copies already downloaded or deposited.
- ALTO's data is free for everyone. We help mana whenua use it for their rohe.

## How this charter changes

- Anyone can suggest a change by opening an issue or a pull request on this repository.
- A proposed change to a commitment stays open for comment for 14 days before it is adopted,
  and each proposal gets a reply within 20 working days.
- Tim Welch, the lab's director, decides which changes are adopted.
- Each change that is adopted gets a new version number, a date and a line in the changelog below,
  and the version is tagged `charter-vX.Y` in this repository.
  A change to a commitment raises the first number (2.0); a wording fix or clarification raises the second (1.1).
- When ALTO launches a new place, we add it in a new version of this charter, raising the second number (1.1).
- We aim to set up an advisory group that meets twice a year to review pass marks, accuracy claims
  and data governance. *(in progress: not set up yet.)*
- The repository's history keeps every earlier version.
- A change can't take back a licence already given.
  Data, documents and code published under CC BY 4.0 or MIT stay under those licences.

This charter is under CC BY 4.0.

## Changelog

- **1.1**, 19 December 2026. Release 6.5 is deposited on Zenodo (section 6).
- **1.0**, 19 December 2026. First version. Covers openness, Māori data and the long term, for Auckland, Wellington and Christchurch.
