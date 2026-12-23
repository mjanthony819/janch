// Checks every reference link and that MedlinePlus Connect still ties each test
// code to a page. Sends test codes only.   node eval/links.mjs
import { TESTS } from '../src/knowledge/tests.js';

const urls = [...new Set(TESTS.map((t) => t.url))];
const get = (u) => fetch(u, { signal: AbortSignal.timeout(20000) });
const results = [];
async function batch(items, fn, size = 8) { for (let i = 0; i < items.length; i += size) await Promise.all(items.slice(i, i + size).map(fn)); }

await batch(urls, async (u) => { try { const r = await get(u); results.push([r.ok, u, r.status]); } catch (e) { results.push([false, u, e.message]); } });
const bad = results.filter(([ok]) => !ok);
console.log(`Reference pages that load: ${urls.length - bad.length}/${urls.length}`);
for (const [, u, why] of bad) console.log(`  ${why} ${u}`);

let known = 0; const other = [];
await batch(TESTS, async (t) => {
  try {
    const j = await (await get(`https://connect.medlineplus.gov/service?mainSearchCriteria.v.cs=2.16.840.1.113883.6.1&mainSearchCriteria.v.c=${t.loinc}&knowledgeResponseType=application/json`)).json();
    const pages = (j.feed.entry ?? []).map((e) => e.link[0].href.split('?')[0]);
    if (pages.includes(t.url)) known++; else other.push(`${t.name} (${t.loinc}): ${pages.join(', ') || 'no page'}`);
  } catch (e) { other.push(`${t.name}: ${e.message}`); }
});
console.log(`Test codes MedlinePlus ties to the page we link: ${known}/${TESTS.length}`);
for (const o of other) console.log(`  ${o}`);
