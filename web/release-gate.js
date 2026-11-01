/* Release gate (methods pages, the overview and the changelog; tool 0.2.18). A page element about a data release that may
 * not be live yet carries data-from-release="6.4" and starts hidden. Once the site's release-metadata.json names that release
 * or a later one, the element is shown; while an earlier release is live (before activation, or after a data rollback) it
 * stays hidden. So the tool can go live before its data without listing a release the site does not serve.
 * Without scripts, or when the metadata cannot be read, the elements stay hidden; the page itself stays reachable by its
 * address. (Sources and credits lists its rows the other way round, credits-page.js: a credit is never left out.) */
(function(root){
  'use strict';
  // The release number a metadata file names (release.data_release "v6.4", else dataset_version "...-v6.4"), or null.
  function releaseNumber(m){
    const r=m?.release||{},v=/v(\d+(?:\.\d+)?)\s*$/.exec(String(r.data_release||r.dataset_version||''));
    return v?Number(v[1]):null;
  }
  // Show each element whose release is live (number >= its data-from-release); hide the others.
  function apply(doc,m){
    const n=releaseNumber(m),els=[...(doc?.querySelectorAll?.('[data-from-release]')||[])];
    for(const el of els){const from=Number(el.dataset?.fromRelease??el.getAttribute?.('data-from-release'));el.hidden=!(n!==null&&Number.isFinite(from)&&n>=from-1e-9);}
    return els.length;
  }
  const api={releaseNumber,apply};
  root.ALTOReleaseGate=api;
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  const doc=root.document;
  if(doc?.querySelector?.('[data-from-release]')&&typeof root.fetch==='function'){
    const site=String(root.ALTO_SITE_ROOT||'.').replace(/\/+$/,'')||'.';
    root.fetch(`${site}/release-metadata.json`,{credentials:'same-origin'}).then(r=>r.ok?r.json():null).then(m=>{if(m)apply(doc,m);}).catch(()=>{});
  }
})(typeof globalThis==='undefined'?window:globalThis);
