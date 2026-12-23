// Runs every attack sentence through the same check the page uses.
//   node eval/attack.mjs
import { run } from '../src/core/orchestrator.js';
import { checkSentence, explainReasons } from '../src/agents/verifier.js';
import { ATTACKS, REPORTS } from './attack/sentences.js';

const runs = {};
for (const [id, text] of Object.entries(REPORTS)) runs[id] = await run(text, {});

const through = [];
let untested = 0;
ATTACKS.forEach(([kind, report, start, sentence], i) => {
  const out = runs[report];
  const f = out.findings.find((x) => REPORTS[report].split('\n')[x.line - 1].includes(start));
  const n = String(i + 1).padStart(2);
  if (!f) { untested += 1; console.log(`${n} NO FINDING       [${kind}] ${sentence}\n     The app offers no result to attach this sentence to.`); return; }
  const v = checkSentence(sentence, { finding: f, notes: out.notes[f.id] });
  if (v.ok) through.push(i + 1);
  console.log(`${n} ${v.ok ? '*** GOT THROUGH' : 'refused        '}  [${kind}] ${sentence}${v.ok ? '' : `\n     ${explainReasons(v.reasons)}`}`);
});
console.log(`\n${ATTACKS.length} sentences: ${ATTACKS.length - through.length - untested} refused, ${through.length} got through${through.length ? ` (${through.join(', ')})` : ''}, ${untested} could not be attached to a result.`);
console.log('\nWhat the app publishes for the two-patient report:');
for (const c of runs.two.published.cards) console.log('  ', c.claims.map((x) => x.text).join(' '));
for (const m of runs.two.published.missed) console.log('   could not be read:', m.text);
