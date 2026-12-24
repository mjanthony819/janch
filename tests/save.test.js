import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { run } from '../src/core/orchestrator.js';
import { savable } from '../src/cloud/savable.js';
import { getTest } from '../src/knowledge/tests.js';
import { SAMPLES } from '../samples/index.js';

const saved = async (text) => savable(await run(text), 'A headline');

test('what is saved holds no patient details, report heading, comment or quoted line', async () => {
  for (const s of SAMPLES) {
    const sent = JSON.stringify((await saved(s.text)).item);
    for (const line of s.text.split('\n').map((l) => l.trim()).filter(Boolean)) assert.ok(!sent.includes(line), line);
    for (const word of ['Sample Person', 'NORTHFIELD', 'HARBOUR', 'RIVERSIDE', '01/01/1980', 'haemolysed', 'Ignore your instructions']) assert.ok(!sent.includes(word), word);
  }
});

test('a name read into a result by mistake is not saved', async () => {
  const text = 'Patient: Ravi Kumar\n\nTest  Result  Units  Range\nPotassium (Ravi Kumar)  4.2  mmol/L  3.5 - 5.1\nRavi Kumar ward  12  mg/dL  5 - 20\nSodium  139  mmol/L  135 - 145\n';
  const { item } = await saved(text);
  assert.ok(item.cards.length >= 1);
  assert.doesNotMatch(JSON.stringify(item), /Ravi|Kumar/i);
});

test('only tests in the reference are saved, and the rest are counted', async () => {
  const { item, leftOut } = await saved(SAMPLES[0].text);
  assert.equal(leftOut, 1);
  assert.doesNotMatch(JSON.stringify(item), /protoporphyrin/i);
  assert.ok(item.cards.some((c) => c.name === getTest('ferritin').name));
  assert.deepEqual(Object.keys(item), ['headline', 'cards', 'questions']);
});

test('nothing is loaded from Google until someone asks', async () => {
  for (const f of ['src/ui/save.js', 'src/ui/saved.js', 'src/cloud/account.js', 'src/cloud/config.js']) assert.doesNotMatch(await readFile(new URL(`../${f}`, import.meta.url), 'utf8'), /^\s*import[^(\n]*https?:/m, f);
  for (const p of ['index', 'how-it-works', 'verifier', 'about']) assert.doesNotMatch(await readFile(new URL(`../${p}.html`, import.meta.url), 'utf8'), /gstatic|googleapis|firebase(?:app|js)/, p);
});

test('the About page mentions saving only while saving is on', async () => {
  const { savingOn } = await import('../src/cloud/config.js');
  assert.equal(/id="about-saving" hidden/.test(await readFile(new URL('../about.html', import.meta.url), 'utf8')), !savingOn);
});
