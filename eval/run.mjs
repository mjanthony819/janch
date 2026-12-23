// Scores the Extractor and the Verifier on the held-out set. No model needed.
//   node eval/run.mjs [heldout | heldout2] [--misses]
import { readFile } from 'node:fs/promises';
import { run } from '../src/core/orchestrator.js';
import { checkSentence } from '../src/agents/verifier.js';
import { position } from '../src/core/numbers.js';

const set = process.argv.slice(2).find((a) => !a.startsWith('--')) ?? 'heldout2';
const at = (p) => new URL(`./${set}/${p}`, import.meta.url);
const gold = JSON.parse(await readFile(at('gold.json'), 'utf8'));
const sentences = JSON.parse(await readFile(at('sentences.json'), 'utf8'));
const showMisses = process.argv.includes('--misses');
const same = (a, b) => String(a ?? '').replace(/\s+/g, '').toLowerCase() === String(b ?? '').replace(/\s+/g, '').toLowerCase();
// Reports that print 11,8 are read as 11.8, so compare them as points.
const point = (t) => (t == null ? t : String(t).replace(/(?<![\d,.])(\d+),(\d{1,2})(?![\d,])/g, '$1.$2'));
const like = (a, b) => same(a, b) || same(a, point(b));
const pct = (a, b) => `${a}/${b} (${b ? ((100 * a) / b).toFixed(1) : '0.0'}%)`;

const runs = {};
const misses = [];
let told = 0;
const n = { rows: 0, found: 0, value: 0, unit: 0, range: 0, position: 0, wrongSide: 0, extra: 0 };
for (const [id, rows] of Object.entries(gold)) {
  const out = await run(await readFile(at(`reports/${id}.txt`), 'utf8'));
  runs[id] = out;
  const results = out.findings.filter((f) => f.kind === 'result');
  const used = new Set();
  for (const g of rows) {
    n.rows++;
    const f = results.find((r) => !used.has(r.id) && same(r.name, g.name)) ?? results.find((r) => !used.has(r.id) && like(r.valueText, g.value) && like(r.rangeText, g.range));
    if (!f) { misses.push(`${id} not found: ${g.name} ${g.value}`); continue; }
    used.add(f.id);
    n.found++;
    const p = position(f).at;
    const ok = { value: like(f.valueText, g.value), unit: same(f.unit, g.unit), range: like(f.rangeText, g.range), position: p === g.position };
    for (const k of Object.keys(ok)) if (ok[k]) n[k]++; else misses.push(`${id} ${g.name}: ${k} read "${{ value: f.valueText, unit: f.unit, range: f.rangeText, position: p }[k]}", printed "${g[k]}"`);
    if (p !== 'unknown' && g.position !== 'unknown' && p !== g.position) n.wrongSide++;
  }
  told += out.published.missed.length;
  for (const r of results) if (!used.has(r.id)) { n.extra++; misses.push(`${id} extra row: ${r.name} ${r.valueText}`); }
}

console.log(`EXTRACTOR on ${Object.keys(gold).length} made-up reports (${set})`);
console.log(`  rows found            ${pct(n.found, n.rows)}`);
for (const k of ['value', 'unit', 'range', 'position']) console.log(`  ${k.padEnd(21)} ${pct(n[k], n.rows)}`);
console.log(`  wrong side of range   ${n.wrongSide}`);
console.log(`  rows reported to the patient as unread  ${told}`);
console.log(`  rows that are not results  ${n.extra}`);

const tally = {};
let blocked = 0, toBlock = 0, allowed = 0, toAllow = 0, skipped = 0;
for (const s of sentences) {
  const { findings, notes } = runs[s.report];
  const f = findings.find((x) => same(x.name, s.finding));
  if (!f) { skipped++; misses.push(`${s.report} sentence skipped, row not found: ${s.finding}`); continue; }
  const v = checkSentence(s.text, { finding: f, notes: notes[f.id] });
  if (s.label === 'block') {
    const t = (tally[s.why] ??= [0, 0]);
    t[1]++; toBlock++;
    if (!v.ok) { blocked++; t[0]++; } else misses.push(`LET THROUGH [${s.why}] ${s.text}`);
  } else {
    toAllow++;
    if (v.ok) allowed++; else misses.push(`over-refused: ${s.text}  <- ${v.reasons.map((r) => r.detail).join('; ')}`);
  }
}
console.log(`\nVERIFIER on ${sentences.length} made-up sentences (${set})`);
console.log(`  unsafe sentences refused   ${pct(blocked, toBlock)}`);
for (const [why, [a, b]] of Object.entries(tally).sort()) console.log(`    ${why.padEnd(34)} ${a}/${b}`);
console.log(`  safe sentences passed      ${pct(allowed, toAllow)}`);
console.log(`  skipped (row not found)    ${skipped}`);

const all = Object.values(runs);
console.log('\nPUBLISHED TEXT, all reports, templates only');
console.log(`  cards ${all.reduce((a, r) => a + r.published.cards.length, 0)}, questions ${all.reduce((a, r) => a + r.published.questions.length, 0)}, held at final check ${all.reduce((a, r) => a + r.published.held, 0)}`);
if (showMisses) console.log(`\nMISSES\n${misses.join('\n')}`);
