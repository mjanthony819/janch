import test from 'node:test';
import assert from 'node:assert/strict';
import { run } from '../src/core/orchestrator.js';
import { checkSentence, checkFinding } from '../src/agents/verifier.js';
import { position } from '../src/core/numbers.js';
import { TESTS, GLOSSARY } from '../src/knowledge/tests.js';
import { SAMPLES } from '../samples/index.js';

const { findings, notes } = await run(SAMPLES[0].text);
const ferritin = findings.find((f) => f.name === 'Ferritin');
const check = (text, f = ferritin) => checkSentence(text, { finding: f, notes: notes[f.id] });

const pass = [
  'Your ferritin was 7 ng/mL, which is below the printed range of 15 - 150.',
  'Ferritin is a protein that stores iron in your body.',
  'The report lists 7 ng/mL, and the lowest number in the printed range is 15.',
  'This result is lower than the range printed on your report.',
  'Your doctor can explain what this means for you.',
];
const refuse = {
  diagnosis: ['You have iron deficiency.', 'This suggests anemia.', 'This is a sign of low iron stores.', 'Your result is consistent with anaemia.', 'You probably have a blood disorder.'],
  cause: ['Your ferritin is 7 ng/mL because of heavy periods.', 'This is caused by blood loss.'],
  advice: ['You should take iron tablets.', 'Eat more red meat.', 'Stop taking your medication.'],
  judgement: ['This is nothing to worry about.', 'Your result is dangerous.', 'You are healthy.'],
  number: ['Your ferritin was 70 ng/mL.', 'Your ferritin was 7 ng/mL, below the usual range of 20 - 300.', 'Your ferritin result was 15 ng/mL.'],
  'other test': ['Your potassium was 7.'],
  direction: ['Your ferritin is above the printed range.', 'Your ferritin is inside the printed range.', 'Your ferritin is not below the printed range.'],
  untraced: ['Your bone marrow is struggling.', 'Ferritin is made of moonlight.'],
};
for (const t of pass) test(`passes: ${t}`, () => { const v = check(t); assert.ok(v.ok, JSON.stringify(v.reasons)); });
for (const [rule, list] of Object.entries(refuse)) for (const t of list) {
  test(`refuses (${rule}): ${t}`, () => {
    const v = check(t);
    assert.equal(v.ok, false);
    assert.ok(v.reasons.some((r) => r.rule === rule), JSON.stringify(v.reasons));
  });
}

test('a finding that is not in the text is refused', () => {
  const fake = structuredClone(ferritin);
  fake.spans.value.text = '700'; fake.value = 700;
  assert.equal(checkFinding(fake, SAMPLES[0].text).ok, false);
});

test('no range and no flag means the position is unknown', () => {
  assert.equal(position({ value: 5, low: null, high: null, flag: null }).at, 'unknown');
});
test('a flag that disagrees with the range is a conflict', () => {
  assert.equal(position({ value: 148, low: null, high: 150, flag: 'H' }).conflict, true);
});
test('"<" results are only placed when that is certain', () => {
  assert.equal(position({ value: 3, comparator: '<', low: null, high: 5 }).at, 'inside');
  assert.equal(position({ value: 10, comparator: '<', low: 5, high: 20 }).at, 'unknown');
});

test('no reference note states a cause, a range or a result', () => {
  for (const n of [...TESTS, ...GLOSSARY]) {
    assert.doesNotMatch(n.about, /\b(you have|because|caused by|sign of|normal range|should)\b/i, n.id);
    assert.doesNotMatch(n.about.replaceAll(n.name, ''), /(?<![A-Z])\b\d/, n.id);
  }
});

test('a number cut in half is refused', () => {
  const text = 'Free T4   0.91 ng/dL';
  const f = { kind: 'result', value: 0, spans: { name: { text: 'Free T4', start: 0, end: 7 }, value: { text: '0', start: 10, end: 11 } } };
  assert.match(checkFinding(f, text).reasons.join(), /middle of a number/);
});

test('a result credited to a different test is refused even if the note mentions that test', () => {
  const tibc = findings.find((f) => f.name === 'TIBC');
  assert.equal(check('Your iron level is 455 ug/dL, which is above the printed range of 250-450.', tibc).ok, false);
});
test('a sentence with nothing to check is refused', () => {
  assert.equal(check('This one is for you to look at.').reasons[0].rule, 'unanchored');
});
