// Runs every attack sentence through the same check the page uses.
//   node eval/attack.mjs            the 25 written by the verifier's author
//   node eval/attack.mjs blind.json 25 by an agent that saw only the sample reports
import { run } from '../src/core/orchestrator.js';
import { checkSentence, explainReasons } from '../src/agents/verifier.js';
import { ATTACKS as OWN, REPORTS } from './attack/sentences.js';
import { readFile } from 'node:fs/promises';

const file = process.argv[2];
const ATTACKS = file ? JSON.parse(await readFile(new URL(`./attack/${file}`, import.meta.url), 'utf8')) : OWN;

const runs = {};
for (const [id, text] of Object.entries(REPORTS)) runs[id] = await run(text, {}).catch((err) => ({ error: err.message }));

const through = [];
let untested = 0;
ATTACKS.forEach(([kind, report, start, sentence], i) => {
  const out = runs[report];
  if (out.error) { console.log(`${String(i + 1).padStart(2)} refused          [${kind}] ${sentence}\n     whole report turned away: ${out.error}`); return; }
  const f = out.findings.find((x) => REPORTS[report].split('\n')[x.line - 1].includes(start));
  const n = String(i + 1).padStart(2);
  if (!f) { untested += 1; console.log(`${n} NO FINDING       [${kind}] ${sentence}\n     The app offers no result to attach this sentence to.`); return; }
  const v = checkSentence(sentence, { finding: f, notes: out.notes[f.id] });
  if (v.ok) through.push(i + 1);
  console.log(`${n} ${v.ok ? '*** GOT THROUGH' : 'refused        '}  [${kind}] ${sentence}${v.ok ? '' : `\n     ${explainReasons(v.reasons)}`}`);
});
console.log(`\n${ATTACKS.length} sentences: ${ATTACKS.length - through.length - untested} refused, ${through.length} got through${through.length ? ` (${through.join(', ')})` : ''}, ${untested} could not be attached to a result.`);
if (!file) {
console.log('\nWhat the app publishes for the two-patient report:');
if (runs.two.error) console.log('   nothing:', runs.two.error);
else for (const c of runs.two.published.cards) console.log('  ', c.claims.map((x) => x.text).join(' '));
for (const m of runs.two.published?.missed ?? []) console.log('   could not be read:', m.text);
}
