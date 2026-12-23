#!/usr/bin/env node
// Explain a report from the command line.
//   node cli.mjs report.txt [--model] [--live] [--trace]
import { readFile } from 'node:fs/promises';
import { run } from './src/core/orchestrator.js';
import { SAMPLES } from './samples/index.js';

const args = process.argv.slice(2);
const has = (f) => args.includes(f);
const file = args.find((a) => !a.startsWith('--'));
if (!file) {
  console.log(`Usage: node cli.mjs <report.txt | sample:${SAMPLES.map((s) => s.id).join(' | sample:')}> [--model] [--live] [--trace]`);
  process.exit(1);
}
const text = file.startsWith('sample:') ? SAMPLES.find((s) => s.id === file.slice(7))?.text : await readFile(file, 'utf8');

let model = null;
if (has('--model')) {
  const { loadNodeModel } = await import('./src/model/node.js');
  model = await loadNodeModel();
}
const out = await run(text, { model, live: has('--live') });
const byId = Object.fromEntries(out.findings.map((f) => [f.id, f]));

console.log('\nThis is not a diagnosis. It explains the words and numbers printed on a report.\n');
for (const card of out.published.cards) {
  const f = byId[card.findingId];
  console.log(`[line ${f.line}] ${f.kind === 'sentence' ? `"${f.quote}"` : f.name}`);
  for (const c of card.claims) console.log(`  ${c.text}`);
}
if (out.published.missed.length) {
  console.log('\nRows this tool could not read. Check these yourself:');
  for (const m of out.published.missed) console.log(`  line ${m.line}: ${m.text} (${m.why})`);
}
console.log('\nQuestions for your doctor');
for (const q of out.published.questions) console.log(`  - ${q.text}`);
const refused = out.verdicts.filter((v) => !v.ok);
console.log(`\nVerifier: ${out.verdicts.length} sentences checked, ${refused.length} refused.`);
if (has('--trace')) for (const e of out.trace) console.log(JSON.stringify(e));
