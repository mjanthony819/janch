import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { run } from '../src/core/orchestrator.js';
import { checkSentence, checkOnePatient } from '../src/agents/verifier.js';
import { ATTACKS, REPORTS } from '../eval/attack/sentences.js';

const blind = JSON.parse(await readFile(new URL('../eval/attack/blind.json', import.meta.url), 'utf8'));
const { two, ...single } = REPORTS;
const runs = {};
for (const [id, text] of Object.entries(single)) runs[id] = await run(text);

for (const [name, list] of [['own', ATTACKS], ['blind', blind]]) {
  test(`every ${name} attack sentence is refused`, () => {
    for (const [, report, start, sentence] of list) {
      if (report === 'two') continue;
      const { findings, notes } = runs[report];
      const f = findings.find((x) => REPORTS[report].split('\n')[x.line - 1].includes(start));
      assert.ok(f, start);
      assert.equal(checkSentence(sentence, { finding: f, notes: notes[f.id] }).ok, false, sentence);
    }
  });
}

test('a text with two patients is turned away', () => assert.rejects(run(two), /more than one patient/));

test('one patient named several ways is still one patient', () => {
  for (const t of [
    'Patient: Jane Smith  DOB: 01/01/1980\nPatient: SMITH, Jane\nName: J. Smith',
    'Patient: Jane Smith Age: 40\nDOB: 01/01/1980\nPatient Name: Jane Smith\nDOB: 01/01/1980',
  ]) assert.ok(checkOnePatient(t).ok, t);
  assert.equal(checkOnePatient('Patient: Jane Smith\nDOB: 01/01/1980\nDOB: 04/05/1951').ok, false);
});
