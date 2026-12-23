import test from 'node:test';
import assert from 'node:assert/strict';
import { run } from '../src/core/orchestrator.js';
import { spoken } from '../src/core/speech.js';
import { SAMPLES } from '../samples/index.js';

test('units, signs and ranges are read as words', () => {
  assert.equal(spoken('Your ferritin is 7 ng/mL, below the printed range (15 - 150).'), 'Your ferritin is 7 nanograms per millilitre, below the printed range (15 to 150).');
  assert.equal(spoken('CRP, <3.0 mg/L.'), 'CRP, less than 3.0 milligrams per litre.');
  assert.equal(spoken('WBC, 6.8 10^3/uL.'), 'WBC, 6.8 thousand per microlitre.');
  assert.equal(spoken('HbA1c 6.0% (4.0-5.6)'), 'HbA1c 6.0 percent (4.0 to 5.6)');
  assert.equal(spoken('Reported 2026-12-09'), 'Reported 2026-12-09');
});

test('reading aloud never changes a number in what is published', async () => {
  const numbers = (s) => s.replace(/10\^\d+/g, '').match(/\d+(?:\.\d+)?/g) ?? [];
  const plain = (s) => s.replace(/1\.73\s?m2/g, '1.73 m');
  for (const s of SAMPLES) {
    const { published } = await run(s.text);
    for (const { text } of [...published.cards.flatMap((c) => c.claims), ...published.questions]) assert.deepEqual(numbers(spoken(text)), numbers(plain(text)), text);
  }
});
