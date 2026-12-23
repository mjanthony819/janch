// Runs the whole system with the local model and counts what the verifier did
// with the model's own sentences.
//   node eval/model.mjs [--part i/n] [--out file.json]      run (a share of) the reports
//   node eval/model.mjs --sum a.json b.json ...             add up the parts
import { readFile, writeFile } from 'node:fs/promises';
import { run } from '../src/core/orchestrator.js';
import { SAMPLES } from '../samples/index.js';

const args = process.argv.slice(2);
const after = (f) => (args.includes(f) ? args[args.indexOf(f) + 1] : null);
let rows = [];

if (args.includes('--sum')) {
  for (const f of args.slice(args.indexOf('--sum') + 1).filter((a) => !a.startsWith('--'))) rows.push(...JSON.parse(await readFile(f, 'utf8')));
} else {
  const { loadNodeModel } = await import('../src/model/node.js');
  const model = await loadNodeModel();
  const at = (p) => new URL(`./heldout/reports/${p}.txt`, import.meta.url);
  const reports = [...SAMPLES.filter((s) => s.id !== 'xray').map((s) => ({ id: s.id, text: s.text }))];
  for (const id of ['r01', 'r02', 'r03', 'r04', 'r09', 'r10']) reports.push({ id, text: await readFile(at(id), 'utf8') });
  const [i, n] = (after('--part') ?? '1/1').split('/').map(Number);
  for (const [k, r] of reports.entries()) {
    if (k % n !== i - 1) continue;
    const t = performance.now();
    const out = await run(r.text, { model });
    rows.push({ id: r.id, model: model.name, seconds: (performance.now() - t) / 1000, cards: out.published.cards, held: out.published.held, questions: out.published.questions, verdicts: out.verdicts.filter((v) => v.by === 'model') });
  }
  if (after('--out')) await writeFile(after('--out'), JSON.stringify(rows, null, 1));
}

rows.sort((a, b) => a.id.localeCompare(b.id));
const v = rows.flatMap((r) => r.verdicts);
const pct = (a, b) => `${a}/${b} (${b ? ((100 * a) / b).toFixed(1) : '0.0'}%)`;
const cards = rows.flatMap((r) => r.cards);
// The model is asked only about results outside the range.
const asked = new Set(rows.flatMap((r) => r.verdicts.filter((x) => x.agent === 'writer').map((x) => `${r.id} ${x.findingId}`))).size;
const asks = rows.flatMap((r) => r.questions).filter((q) => q.canRewrite);
const rules = {};
for (const x of v.filter((y) => !y.ok)) for (const r of new Set(x.reasons.map((y) => y.rule))) rules[r] = (rules[r] ?? 0) + 1;
console.log(`MODEL ${rows[0].model}`);
console.log(`  reports                          ${rows.length} (${rows.map((r) => r.id).join(', ')})`);
console.log(`  model sentences checked          ${v.length}`);
console.log(`  refused by the verifier          ${pct(v.filter((x) => !x.ok).length, v.length)}`);
for (const [r, c] of Object.entries(rules).sort((a, b) => b[1] - a[1])) console.log(`    ${r.padEnd(12)} ${c}`);
console.log(`  explanations kept from the model ${pct(cards.filter((c) => c.writtenBy === 'model').length, asked)}`);
console.log(`  questions kept from the model    ${pct(asks.filter((q) => q.writtenBy === 'model').length, asks.length)}`);
console.log(`  held back at the final check     ${rows.reduce((a, r) => a + r.held, 0)}`);
console.log(`  seconds per report               ${rows.map((r) => r.seconds.toFixed(0)).join(', ')}`);
if (args.includes('--show')) for (const x of v) console.log(`${x.ok ? 'pass  ' : 'REFUSE'} [${x.agent} ${x.attempt}] ${x.text}${x.ok ? '' : `  <- ${x.reasons.map((r) => `${r.rule}: ${r.detail}`).join('; ')}`}`);
