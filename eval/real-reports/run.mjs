// Janch on 30 real specimen reports: download, read, and score.
//   npm i pdfjs-dist@6.5.438      (the version the page loads from jsDelivr)
//   node eval/real-reports/run.mjs [--detail]
//
// Each PDF is downloaded once from the laboratory that publishes it into
// eval/real-reports/pdf/, read with the page's own pdf.js reader and toLines(),
// then put through run() exactly as app.html does it. The output is compared
// with gold.json, which was written by hand from the printed pages.
import { readFile, writeFile, mkdir, access } from 'node:fs/promises';
import { toLines } from '../../src/ui/pdf.js';
import { run } from '../../src/core/orchestrator.js';

const here = new URL('.', import.meta.url);
const dir = (p) => new URL(p, here);
const reports = JSON.parse(await readFile(dir('reports.json'), 'utf8'));
const gold = JSON.parse(await readFile(dir('gold.json'), 'utf8'));
await mkdir(dir('pdf/'), { recursive: true });
await mkdir(dir('out/'), { recursive: true });

const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs').catch(() => {
  console.error('Needs pdf.js: npm i pdfjs-dist@6.5.438');
  process.exit(1);
});
pdfjs.GlobalWorkerOptions.workerSrc = 'pdfjs-dist/legacy/build/pdf.worker.mjs';

async function pdfToText(path) {
  const pdf = await pdfjs.getDocument({ data: new Uint8Array(await readFile(path)), isEvalSupported: false }).promise;
  const pages = [];
  for (let p = 1; p <= Math.min(pdf.numPages, 20); p++) {
    const { items } = await (await pdf.getPage(p)).getTextContent();
    pages.push(toLines(items));
  }
  return pages.join('\n').trim();
}

const summary = [];
for (const r of reports) {
  const path = dir(`pdf/${r.file}`).pathname;
  try { await access(path); } catch {
    const res = await fetch(r.source, { headers: { 'user-agent': 'Mozilla/5.0' } });
    if (!res.ok) throw new Error(`${r.source} -> ${res.status}`);
    await writeFile(path, Buffer.from(await res.arrayBuffer()));
  }
  const rec = { id: r.id };
  try {
    const text = await pdfToText(path);
    await writeFile(dir(`out/${r.id}.txt`), text);
    const out = await run(text);
    rec.results = out.findings.filter((x) => x.kind === 'result').map((x) => ({
      line: x.line, name: x.name, value: x.valueText, unit: x.unit, range: x.rangeText, flag: x.flag,
    }));
  } catch (e) {
    rec.error = e.message;
  }
  summary.push(rec);
}
await writeFile(dir('out/summary.json'), JSON.stringify(summary, null, 1));

const norm = (s) => String(s ?? '').toLowerCase().replace(/[μµ]/g, 'u').replace(/\s+/g, '').replace(/[–—]/g, '-').replace(/^0+(?=\d)/, '');
const key = (s) => String(s ?? '').toLowerCase().replace(/[^a-z0-9]/g, '');
const num = (s) => {
  const t = String(s ?? '').replace(/[<>≤≥=]/g, '').replace(/,/g, '').trim();
  return /^-?\d+(?:\.\d+)?$/.test(t) ? parseFloat(t) : null;
};
function limits(range) {
  if (!range) return {};
  const r = String(range).replace(/[–—]/g, '-').replace(/\s+/g, ' ');
  let m = r.match(/(\d+(?:\.\d+)?)\s*-\s*(\d+(?:\.\d+)?)/);
  if (m) return { low: +m[1], high: +m[2] };
  m = r.match(/^(<|≤|<=)\s*(\d+(?:\.\d+)?)/);
  if (m) return { high: +m[2] };
  m = r.match(/^(>|≥|>=)\s*(\d+(?:\.\d+)?)/);
  if (m) return { low: +m[2] };
  return {};
}
function pos(value, range) {
  const v = num(value);
  const { low, high } = limits(range);
  if (v == null || (low == null && high == null)) return 'unknown';
  const lt = /^\s*</.test(String(value));
  const gt = /^\s*>/.test(String(value));
  if (low != null && high != null) return v < low ? 'low' : v > high ? 'high' : 'normal';
  if (high != null) return lt ? (v <= high ? 'normal' : 'unknown') : v > high ? 'high' : 'normal';
  if (low != null) return gt ? (v >= low ? 'normal' : 'unknown') : v < low ? 'low' : 'normal';
  return 'unknown';
}

const byId = Object.fromEntries(summary.map((r) => [r.id, r]));
const T = { reports: 0, rows: 0, found: 0, missed: 0, wrongSide: 0, sideKnown: 0, valueWrong: 0, unitWrong: 0, rangeWrong: 0, anyFieldWrong: 0, extras: 0 };
const detail = [];
for (const r of reports) {
  const rec = byId[r.id];
  const d = { id: r.id, lab: r.lab, source: r.source, rows: gold[r.id].length, found: 0, missed: [], side: [], field: [], extras: [] };
  if (!rec || rec.error) { d.error = rec?.error ?? 'not run'; detail.push(d); continue; }
  const res = rec.results;
  const used = new Set();
  const k = (x) => x.line + ':' + x.name;
  for (const gr of gold[r.id]) {
    T.rows++;
    const free = () => res.filter((x) => !used.has(k(x)));
    let m = free().find((x) => key(x.name) === key(gr.name) && norm(x.value) === norm(gr.value));
    if (!m) m = free().find((x) => key(x.name) === key(gr.name));
    if (!m) m = free().find((x) => norm(x.value) === norm(gr.value) && norm(x.range) === norm(gr.range) && norm(gr.value) !== '');
    if (!m) m = free().find((x) => { const a = key(x.name), b = key(gr.name); return b.length >= 4 && (a.includes(b) || b.includes(a)); });
    if (!m) m = free().find((x) => norm(x.value) === norm(gr.value) && norm(gr.value) !== '');
    if (!m) { T.missed++; d.missed.push(`${gr.name} = ${gr.value}`); continue; }
    used.add(k(m));
    T.found++; d.found++;
    const vOK = norm(m.value) === norm(gr.value);
    const uOK = norm(m.unit) === norm(gr.unit) || (!gr.unit && !m.unit);
    const rOK = norm(m.range) === norm(gr.range) || (!gr.range && !m.range);
    if (!vOK) { T.valueWrong++; d.field.push(`value: read "${m.value}" printed "${gr.value}" (${gr.name})`); }
    if (!uOK) { T.unitWrong++; d.field.push(`unit: read "${m.unit}" printed "${gr.unit}" (${gr.name})`); }
    if (!rOK) { T.rangeWrong++; d.field.push(`range: read "${m.range}" printed "${gr.range}" (${gr.name})`); }
    if (!vOK || !uOK || !rOK) T.anyFieldWrong++;
    const gp = pos(gr.value, gr.range);
    const jp = pos(m.value, m.range);
    if (gp !== 'unknown' && jp !== 'unknown') {
      T.sideKnown++;
      if (gp !== jp) { T.wrongSide++; d.side.push(`${gr.name}: Janch ${jp} (${m.value} vs ${m.range}), report ${gp} (${gr.value} vs ${gr.range})`); }
    }
  }
  d.extras = res.filter((x) => !used.has(k(x))).map((x) => `${x.name} = ${x.value} [${x.range ?? ''}]`);
  T.extras += d.extras.length;
  T.reports++;
  detail.push(d);
}

const pct = (a, b) => `${a}/${b} (${b ? ((100 * a) / b).toFixed(1) : '0.0'}%)`;
console.log(`REAL SPECIMEN REPORTS, read with the same PDF reader and agents as the page`);
console.log(`  reports                          ${T.reports}`);
console.log(`  result rows the reports print    ${T.rows}`);
console.log(`  rows Janch read                  ${pct(T.found, T.rows)}`);
console.log(`  rows Janch missed                ${T.missed}`);
console.log(`  rows with a field read wrong     ${T.anyFieldWrong}  (value ${T.valueWrong}, unit ${T.unitWrong}, range ${T.rangeWrong})`);
console.log(`  on the wrong side of the range   ${T.wrongSide} of ${T.sideKnown} rows where both print a range`);
console.log(`  rows shown that are not results  ${T.extras}`);
console.log('');
for (const d of detail) {
  console.log(`  ${d.id.padEnd(24)} ${String(d.found).padStart(3)}/${String(d.rows).padEnd(3)} miss ${String(d.missed.length).padStart(2)} side ${String(d.side.length).padStart(2)} field ${String(d.field.length).padStart(2)} extra ${String(d.extras.length).padStart(2)} ${d.error ?? ''}`);
}
if (process.argv.includes('--detail')) for (const d of detail) {
  if (!d.missed.length && !d.side.length && !d.field.length && !d.extras.length) continue;
  console.log(`\n== ${d.id} (${d.lab})`);
  for (const x of d.missed) console.log(`  MISSED ${x}`);
  for (const x of d.side) console.log(`  SIDE   ${x}`);
  for (const x of d.field) console.log(`  FIELD  ${x}`);
  for (const x of d.extras) console.log(`  EXTRA  ${x}`);
}
