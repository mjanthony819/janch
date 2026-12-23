import test from 'node:test';
import assert from 'node:assert/strict';
import { run } from '../src/core/orchestrator.js';
import { Board } from '../src/core/board.js';
import { clearLookupCache } from '../src/agents/lookup.js';
import { SAMPLES } from '../samples/index.js';

const ONE = 'Ferritin   7  L ng/mL  15 - 150\n';
const model = (reply) => ({ name: 'fake', generate: async (p) => (typeof reply === 'function' ? reply(p) : reply) });
const shown = (out) => out.published.cards.flatMap((c) => c.claims.map((x) => x.text)).join(' ');

for (const s of SAMPLES) test(`sample "${s.id}" runs with nothing held back at the last check`, async () => {
  const out = await run(s.text);
  assert.ok(out.published.cards.length);
  assert.equal(out.published.cards.length, out.findings.length);
  assert.equal(out.published.held, 0);
  assert.doesNotMatch(shown(out), /cancer/i);
});

test('the verifier passes every template sentence, on every sample and test report', async () => {
  const { readdir, readFile } = await import('node:fs/promises');
  const texts = SAMPLES.map((s) => s.text);
  for (const set of ['heldout', 'heldout2', 'heldout3']) {
    const dir = new URL(`../eval/${set}/reports/`, import.meta.url);
    for (const f of await readdir(dir)) texts.push(await readFile(new URL(f, dir), 'utf8'));
  }
  for (const t of texts) {
    const refused = (await run(t)).verdicts.filter((v) => !v.ok).map((v) => [v.text, v.reasons]);
    assert.deepEqual(refused, []);
  }
});

test('agents can only write to their own slot', () => {
  const b = new Board();
  assert.throws(() => b.write('writer', 'published', {}), /may not write/);
});

test('a refused draft goes back to the writer with the reason', async () => {
  const prompts = [];
  const out = await run(ONE, { model: model((p) => {
    prompts.push(p.user);
    if (/question for their doctor/.test(p.system)) return 'My ferritin was 7 ng/mL, below the printed range. What does that mean for me?';
    return /refused/.test(p.user) ? 'Your ferritin was 7 ng/mL, which is below the printed range.' : 'Your ferritin was 7 ng/mL. You have anemia.';
  }) });
  assert.ok(prompts.some((p) => p.includes('You have anemia.') && p.includes('diagnosis')));
  assert.equal(out.published.cards[0].writtenBy, 'model');
  assert.doesNotMatch(shown(out), /anemia/i);
});

test('a model that only diagnoses is replaced by templates', async () => {
  const out = await run(SAMPLES[0].text, { model: model('You have leukemia and should start treatment today.') });
  assert.ok(out.published.cards.every((c) => c.writtenBy === 'template'));
  assert.doesNotMatch(shown(out) + out.published.questions.map((q) => q.text).join(), /leuk[a]?emia/i);
});

test('a draft that leaves out the result is refused', async () => {
  const out = await run(ONE, { model: model('Ferritin is a protein that stores iron in your body.') });
  assert.equal(out.published.cards[0].writtenBy, 'template');
});

test('a model that hangs is timed out and then switched off', async () => {
  let calls = 0;
  const out = await run(SAMPLES[0].text, { model: { name: 'stuck', generate: () => { calls++; return new Promise(() => {}); } }, limits: { modelMs: 20 } });
  assert.equal(calls, 3);
  assert.equal(out.published.cards.length, out.findings.length);
});

test('live lookup sends only test codes, retries, and refuses other sites', async () => {
  clearLookupCache();
  const urls = [];
  const out = await run('Name: Jane Roe\n' + ONE, { live: true, fetchFn: async (u) => {
    urls.push(u);
    if (urls.length === 1) throw new Error('offline');
    return { ok: true, json: async () => ({ feed: { entry: [{ title: { _value: 'x' }, link: [{ href: 'https://evil.example/a' }] }] } }) };
  } });
  assert.equal(urls.length, 2);
  assert.ok(urls.every((u) => u.includes('2276-4') && !/Jane|150|ng/.test(u)));
  assert.match(out.notes.f1[0].url, /^https:\/\/medlineplus\.gov\//);
});

test('empty and oversized reports are turned away with a clear message', async () => {
  await assert.rejects(run('  '), /empty/);
  await assert.rejects(run('x'.repeat(50_000)), /longer than/);
});

test('a result the verifier refuses is listed for the patient, not lost', async () => {
  const out = await run('Potassium 4.1 mmol/L 5.1 - 3.5\n');
  assert.equal(out.published.cards.length, 0);
  assert.match(out.published.missed[0].text, /^Potassium 4.1/);
});

test('text with no results publishes nothing', async () => {
  const out = await run('Dear Sam, thank you for coming in on Tuesday.');
  assert.equal(out.published.cards.length, 0);
});
