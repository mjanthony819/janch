import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, access } from 'node:fs/promises';
import { run } from '../src/core/orchestrator.js';
import { checkSentence } from '../src/agents/verifier.js';
import { SAMPLES } from '../samples/index.js';

const at = (p) => new URL(`../${p}`, import.meta.url);
const PAGES = ['index', 'how-it-works', 'verifier', 'app', 'about', 'saved'];
const html = Object.fromEntries(await Promise.all(PAGES.map(async (p) => [p, await readFile(at(`${p}.html`), 'utf8')])));
const plain = (s) => s.replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&[lr]dquo;/g, '"').replace(/\s+/g, ' ').trim();
const one = (p, re) => { const m = [...html[p].matchAll(re)]; assert.equal(m.length, 1, `${p}: ${re}`); return m[0][1]; };

test('every example shown on a page gets the same verdict from the real verifier', async () => {
  const runs = Object.fromEntries(await Promise.all(SAMPLES.map(async (s) => [s.id, await run(s.text)])));
  let seen = 0;
  for (const p of PAGES) for (const [, report, name, verdict, body] of html[p].matchAll(/data-example="([^|]+)\|([^|]+)\|(pass|refuse)">(.*?)<small>/g)) {
    const f = runs[report].findings.find((x) => x.name === name);
    assert.ok(f, name);
    assert.equal(checkSentence(plain(body), { finding: f, notes: runs[report].notes[f.id] }).ok, verdict === 'pass', plain(body));
    seen += 1;
  }
  assert.ok(seen >= 30, `only ${seen} examples found`);
});

test('the worked examples are what the tool publishes', async () => {
  for (const [page, report, name] of [['index', 'blood', 'Ferritin'], ['how-it-works', 'metabolic', 'Potassium']]) {
    const out = await run(SAMPLES.find((s) => s.id === report).text);
    const f = out.findings.find((x) => x.name === name);
    const text = plain(html[page]);
    const said = [...out.published.cards.find((c) => c.findingId === f.id).claims, out.published.questions.find((q) => q.findingId === f.id)];
    for (const { text: s } of said) assert.ok(text.includes(s), s);
  }
});

test('every page has the same header, with its own link marked', () => {
  const header = (p) => one(p, /(<header class="top"[\s\S]*?<\/header>)/g);
  for (const p of PAGES) {
    assert.equal(header(p).replaceAll(' aria-current="page"', ''), header('index').replaceAll(' aria-current="page"', ''), p);
    assert.equal((header(p).match(/aria-current/g) ?? []).length, p === 'saved' ? 0 : 1, p);
    assert.match(html[p], /<footer>\s*<p><strong>This is not a diagnosis/);
    one(p, /<h1[^>]*>(.*?)<\/h1>/g);
  }
});

test('every page has its own title, description and share image', async () => {
  for (const re of [/<title>(.*?)<\/title>/g, /<meta name="description" content="(.*?)">/g, /<meta property="og:image" content="(.*?)">/g, /<link rel="canonical" href="(.*?)">/g]) assert.equal(new Set(PAGES.map((p) => one(p, re))).size, PAGES.length, String(re));
  for (const p of PAGES) await access(at(one(p, /<meta property="og:image" content="https:\/\/mjanthony819\.github\.io\/janch\/(.*?)">/g)));
});

test('every internal link and file exists', async () => {
  for (const p of PAGES) for (const [, url] of html[p].matchAll(/\s(?:href|src)="(?!https?:)([^"]+)"/g)) {
    assert.doesNotMatch(url, /^[#/]/, `${p}: ${url}`);
    await access(at(url === './' ? 'index.html' : /\.\w+$/.test(url) ? url : `${url}.html`));
  }
});

test('no page repeats a heading or a paragraph from another page', () => {
  const seen = new Map();
  for (const p of PAGES) for (const [, , body] of html[p].match(/<main>[\s\S]*<\/main>/)[0].matchAll(/<(h1|h2|p|blockquote)\b[^>]*>([\s\S]*?)<\/\1>/g)) {
    const text = plain(body);
    if (!text) continue;
    assert.ok(!seen.has(text) || seen.get(text) === p, `"${text}" is on ${seen.get(text)} and ${p}`);
    seen.set(text, p);
  }
});
