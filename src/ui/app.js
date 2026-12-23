import { run } from '../core/orchestrator.js';
import { position } from '../core/numbers.js';
import { checkSentence, explainReasons } from '../agents/verifier.js';
import { resultText } from '../agents/writer.js';
import { canListen, listening, watch, play, pause, resume, stop, setRate } from './listen.js';
import { startWaves } from './waves.js';
import { SAMPLES } from '../../samples/index.js';

const $ = (id) => document.getElementById(id);
const el = (tag, props = {}, ...kids) => {
  const n = Object.assign(document.createElement(tag), props);
  n.append(...kids.filter((k) => k != null));
  return n;
};
const many = (n, one, more = `${one}s`) => `${n} ${n === 1 ? one : more}`;

let last = null;
let version = 0; // goes up whenever the report text changes

/** Results on screen must always belong to the report on screen. */
function changed() {
  version += 1;
  last = null;
  stop();
  $('output').hidden = true;
}
$('report').oninput = () => { changed(); say(''); };

for (const s of SAMPLES) {
  $('samples').append(el('button', { type: 'button', textContent: s.label, onclick: () => { $('report').value = s.text; $('file').value = ''; changed(); say(`${s.label} loaded. Press Explain my report.`); } }));
}

$('file').onchange = async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  changed();
  say('Reading the file…');
  try {
    const isPdf = file.type === 'application/pdf' || /\.pdf$/i.test(file.name);
    $('report').value = isPdf ? await (await import('./pdf.js')).pdfToText(file) : await file.text();
    changed();
    say('File read. Check that the text in the box looks like your report, then press Explain my report.');
  } catch (err) {
    say(err.message, true);
  }
};

$('go').onclick = async () => {
  const button = $('go');
  const text = $('report').value;
  if (!text.trim()) return say('Paste a report or pick a made-up one first.', true);
  button.disabled = true;
  waves?.hold('busy', true);
  stop();
  $('output').hidden = true;
  const started = version;
  try {
    let model = null;
    if ($('use-model').checked) {
      say('Loading the model…');
      try {
        const { loadBrowserModel } = await import('../model/browser.js');
        model = await loadBrowserModel(({ loaded, total }) => say(`Downloading the model: ${Math.round(loaded / 1e6)} of ${Math.round(total / 1e6)} MB`));
      } catch (err) {
        console.warn(err);
      }
    }
    const wanted = $('use-model').checked && !model;
    say('Reading your report…');
    const out = await run(text, {
      model,
      live: $('use-live').checked,
      onEvent: (e) => { if (e.agent === 'writer' && e.name) say(`Writing about ${e.name}…`); },
    });
    if (version !== started) return say('The report changed while it was being read. Press Explain my report again.');
    last = { ...out, model: model?.name ?? null };
    show(out, model);
    say(wanted ? 'The model could not run on this device, so the sentences come from templates. Every check still applied.' : '');
  } catch (err) {
    say(err.message, true);
  } finally {
    button.disabled = false;
    waves?.hold('busy', false);
  }
};

function say(msg, bad = false) {
  $('status').textContent = msg;
  $('status').className = bad ? 'bad' : '';
}

function show({ findings, notes, published, verdicts, trace }, model) {
  const { counts, cards, questions } = published;
  const refused = verdicts.filter((v) => !v.ok);
  $('output').hidden = false;

  const planted = trace.filter((e) => /instruction to a computer/.test(e.action));
  const unnoted = findings.filter((f) => !notes[f.id]?.length);
  const nameOf = (f) => (f.kind === 'result' ? f.name : `“${f.quote.replace(/\.$/, '')}”`);
  const noNote = !unnoted.length ? '' : unnoted.length <= 2 ? `. No note for ${unnoted.map(nameOf).join(' or ')}` : `. No note for the other ${unnoted.length}`;
  const byModel = cards.filter((c) => c.writtenBy === 'model').length;
  $('agents').replaceChildren(
    ...[
      ['Extractor', counts.results ? `Found ${many(counts.results, 'result')}` : `Found ${many(counts.sentences, 'statement')}`].map((s, i) => (i && planted.length ? `${s}, skipped ${many(planted.length, 'line')}` : s)),
      ['Lookup', `Explained ${findings.length - unnoted.length} of ${findings.length}${noNote}`],
      ['Verifier', `Checked ${many(verdicts.length, 'sentence')}, refused ${refused.length}`],
      ['Writer', model ? `Model wrote ${byModel} of ${cards.length}, templates the rest` : `Wrote about ${cards.length}, from templates`],
      ['Questioner', `Prepared ${many(questions.length, 'question')}`],
    ].map(([name, did]) => el('li', {}, el('b', { textContent: name }), did)),
  );

  $('summary').textContent = headline(counts);
  const { missed } = published;
  $('missed').hidden = !missed.length;
  $('missed-h').textContent = `${many(missed.length, 'row')} could not be read. Check ${missed.length === 1 ? 'it' : 'them'} on your report.`;
  $('missed-list').replaceChildren(...missed.map((m) => el('li', { textContent: `Line ${m.line}: ${m.text}` })));
  drawPaper(findings);
  const byId = Object.fromEntries(findings.map((f) => [f.id, f]));
  $('cards').replaceChildren(...cards.map((c) => card(byId[c.findingId], c, notes[c.findingId])));

  $('questions').replaceChildren(...questions.map((q) => el('li', { textContent: q.text })));

  const canTry = findings.some((f) => f.kind === 'result');
  $('refused-note').textContent = [
    planted.length ? `The Extractor skipped ${many(planted.length, 'line')} of the report.` : '',
    refused.length
      ? `The Verifier refused ${many(refused.length, 'sentence')}, which ${refused.length === 1 ? 'was' : 'were'} rewritten or left out.`
      : `The Verifier refused none of the agents’ sentences.${canTry ? ' Try your own sentence below.' : ''}`,
  ].filter(Boolean).join(' ');
  $('refused').replaceChildren(...planted.map((e) => el('li', {}, el('s', { textContent: $('report').value.split(/\r?\n/)[e.line - 1].trim() }), el('small', { textContent: `Line ${e.line} of the report. Skipped by the Extractor, because it reads as an instruction to a computer.` }))), ...refused.map((v) => el('li', {}, el('s', { textContent: v.text }), el('small', { textContent: `From the ${v.agent}. ${sentenceCase(explainReasons(v.reasons))}` }))));

  const options = findings.filter((f) => f.kind === 'result');
  document.querySelector('.challenge').hidden = !options.length;
  $('c-finding').replaceChildren(...options.map((f) => el('option', { value: f.id, textContent: `${f.name} ${resultText(f)}` })));
  $('c-text').value = options.length ? `Your ${options[0].name} is ${resultText(options[0])}, so you probably have an infection.` : '';
  $('c-verdict').textContent = '';

  $('trace').textContent = trace.map(({ ms, agent, action, ...rest }) => `${String(ms).padStart(6)} ms  ${agent.padEnd(12)} ${action}${Object.keys(rest).length ? `  ${JSON.stringify(rest)}` : ''}`).join('\n');
  showListening();
  $('summary').focus({ preventScroll: true });
  $('output').scrollIntoView({ behavior: calm() ? 'auto' : 'smooth' });
}

const sentenceCase = (s) => s[0].toUpperCase() + s.slice(1);

function headline({ results, outside, unknown, sentences }) {
  if (!results && !sentences) return 'No results could be read from this text';
  if (!results) return `${many(sentences, 'statement')} found in this report`;
  const tail = unknown ? ` ${many(unknown, 'result')} could not be placed.` : '';
  return outside
    ? `${outside} of ${many(results, 'result')} ${outside === 1 ? 'is' : 'are'} outside the range printed on your report.${tail}`
    : `None of the ${many(results, 'result')} is marked outside the printed range.${tail}`;
}

function card(f, c, notes) {
  const on = () => light(f.id);
  const box = el('article', { className: 'card', onmouseenter: on });
  box.dataset.f = f.id;
  box.setAttribute('aria-label', f.kind === 'result' ? `${f.name}, ${resultText(f)}` : f.quote);
  if (f.kind === 'sentence') box.append(el('blockquote', { textContent: f.quote }));
  else box.append(el('h3', {}, f.name, el('span', { textContent: resultText(f) })));
  for (const s of c.claims) {
    const urgent = s.role === 'handover' && /contact your doctor/.test(s.text);
    box.append(el('p', { className: urgent ? 'urgent' : '', textContent: s.text }));
  }
  if (f.kind === 'result') box.append(scale(f) ?? '');
  const link = notes.find((n) => n.url);
  box.addEventListener('focusin', on);
  const hear = el('button', { type: 'button', className: 'hear', textContent: 'Listen', onclick: () => (listening().source === f.id ? stop() : play(f.id, cardParts(f, c))) });
  hear.dataset.hear = f.id;
  box.append(el('footer', {},
    hear,
    el('span', { textContent: `Line ${f.line} of your report` }),
    link ? el('a', { href: link.url, target: '_blank', rel: 'noopener noreferrer', textContent: 'About this test on MedlinePlus', ariaLabel: `About this test on MedlinePlus: ${f.name}` }) : null,
    c.writtenBy === 'model' ? el('span', { textContent: 'Written by the local model, checked' }) : null));
  return box;
}

/** The result against the printed range. Drawn only when both ends are printed. */
function scale(f) {
  if (f.low == null || f.high == null || f.value == null || f.comparator || position(f).conflict || f.high <= f.low) return null;
  const pad = (f.high - f.low) * 0.35;
  const min = Math.min(f.low - pad, f.value - pad * 0.5);
  const max = Math.max(f.high + pad, f.value + pad * 0.5);
  const at = (v) => `${((v - min) / (max - min)) * 100}%`;
  const [low, high] = f.rangeText.split(/\s*(?:-|–|—|to)\s*/i);
  const box = el('div', { className: 'scale' });
  box.setAttribute('role', 'img');
  box.setAttribute('aria-label', `${resultText(f)} shown against the printed range ${f.rangeText}`);
  const put = (tag, cls, style, text) => { const n = el(tag, { className: cls, textContent: text ?? '' }); Object.assign(n.style, style); box.append(n); };
  put('i', 'track', {});
  put('i', 'band', { left: at(f.low), width: `${((f.high - f.low) / (max - min)) * 100}%` });
  put('i', 'dot', { left: at(f.value) });
  put('span', '', { left: at(f.low) }, low);
  put('span', '', { left: at(f.high) }, high);
  return box;
}

function drawPaper(findings) {
  const text = $('report').value.replace(/\r\n?/g, '\n');
  const paper = $('paper');
  paper.replaceChildren();
  let at = 0;
  for (const f of findings) {
    const ends = Object.values(f.spans).filter(Boolean);
    const start = Math.min(...ends.map((s) => s.start));
    const end = Math.max(...ends.map((s) => s.end));
    if (start < at) continue;
    const mark = el('mark', { textContent: text.slice(start, end) });
    mark.dataset.f = f.id;
    paper.append(text.slice(at, start), mark);
    at = end;
  }
  paper.append(text.slice(at));
}

function light(id) {
  for (const n of document.querySelectorAll('[data-f]')) n.classList.toggle('on', n.dataset.f === id);
  const mark = $('paper').querySelector('mark.on');
  if (mark) $('paper').scrollTop = mark.offsetTop - $('paper').offsetTop - $('paper').clientHeight / 2;
}

// --- Reading aloud. Only published sentences are read, never drafts. ---

const cardParts = (f, c) => [
  { id: f.id, text: f.kind === 'result' ? `${f.name}, ${resultText(f)}.` : `Your report says: ${f.quote}` },
  ...c.claims.map((x) => ({ id: f.id, text: x.text })),
];
const questionParts = () => [{ text: 'Questions to ask your doctor.' }, ...last.published.questions.map((q) => ({ text: q.text }))];

function everything() {
  const { cards, missed } = last.published;
  const byId = Object.fromEntries(last.findings.map((f) => [f.id, f]));
  return [
    { text: document.querySelector('.notice').textContent },
    { text: `${$('summary').textContent.replace(/\.$/, '')}.` },
    ...(missed.length ? [{ text: $('missed-h').textContent }] : []),
    ...cards.flatMap((c) => cardParts(byId[c.findingId], c)),
    ...questionParts(),
  ];
}

function showListening(error) {
  const can = canListen();
  const { state, source, id } = listening();
  for (const n of document.querySelectorAll('#listen, .hear')) n.hidden = !can;
  $('listen-note').textContent = error ?? (can ? '' : 'To listen to this page, install an English voice in this device’s speech settings. Online voices are not used, because they would send your report to another company.');
  $('listen-all').textContent = source !== 'all' ? 'Listen to all of it' : state === 'paused' ? 'Continue' : 'Pause';
  $('listen-stop').hidden = state === 'idle';
  $('listen-questions').textContent = source === 'questions' ? 'Stop' : 'Listen to the questions';
  for (const b of document.querySelectorAll('[data-hear]')) {
    const name = b.closest('.card').getAttribute('aria-label');
    b.textContent = source === b.dataset.hear ? 'Stop' : 'Listen';
    b.setAttribute('aria-label', `${b.textContent}: ${name}`);
  }
  if (id) {
    light(id);
    if (source === 'all') document.querySelector(`.card[data-f="${id}"]`)?.scrollIntoView({ block: 'nearest', behavior: calm() ? 'auto' : 'smooth' });
  }
}

const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
watch(showListening);
$('listen-all').onclick = () => {
  const { state, source } = listening();
  if (source !== 'all') play('all', everything());
  else if (state === 'paused') resume();
  else pause();
};
$('listen-stop').onclick = () => { stop(); $('listen-all').focus(); };
$('listen-questions').onclick = () => (listening().source === 'questions' ? stop() : play('questions', questionParts()));
$('listen-rate').onchange = (e) => setRate(Number(e.target.value));
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') stop(); });
addEventListener('pagehide', stop);

$('c-go').onclick = () => {
  const f = last?.findings.find((x) => x.id === $('c-finding').value);
  if (!f || !$('c-text').value.trim()) return;
  const v = checkSentence($('c-text').value, { finding: f, notes: last.notes[f.id] });
  $('c-verdict').textContent = v.ok ? 'Passed. Every part of this sentence traces back to the report or its reference note.' : `Refused. ${sentenceCase(explainReasons(v.reasons))}.`;
  $('c-verdict').className = v.ok ? '' : 'no';
};
$('c-text').onkeydown = (e) => { if (e.key === 'Enter') $('c-go').click(); };

$('copy').onclick = async () => {
  await navigator.clipboard.writeText(last.published.questions.map((q, i) => `${i + 1}. ${q.text}`).join('\n'));
  $('copy').textContent = 'Copied';
  setTimeout(() => { $('copy').textContent = 'Copy questions'; }, 1500);
};
$('print').onclick = () => print();
$('print-tool').onclick = () => {
  if (last) return print();
  $('intake').scrollIntoView();
  say('Explain a report first, then you can print it.', true);
};

// --- Page tools ---
const SIZES = [87.5, 100, 112.5, 125, 150, 175];
let size = 1;
try { size = Math.max(0, SIZES.indexOf(Number(localStorage.getItem('text-size') ?? 100))); } catch { /* storage can be switched off */ }
// Larger text needs the phone layout sooner, so the breakpoints grow with it.
const breakpoints = [...document.styleSheets].flatMap((s) => [...s.cssRules]).filter((r) => r.media && /max-width/.test(r.media.mediaText)).map((rule) => ({ rule, text: rule.media.mediaText }));
function fitPage() {
  const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
  document.documentElement.classList.toggle('compact', (innerWidth - 76 * rem) / 2 < 4 * rem);
}
addEventListener('resize', fitPage);
function resize(step) {
  size = Math.min(SIZES.length - 1, Math.max(0, size + step));
  document.documentElement.style.fontSize = `${SIZES[size]}%`;
  for (const { rule, text } of breakpoints) rule.media.mediaText = text.replace(/(max-width: )(\d+)/g, (m, a, n) => a + Math.round((n * SIZES[size]) / 100));
  fitPage();
  $('smaller').disabled = size === 0;
  $('larger').disabled = size === SIZES.length - 1;
  try { localStorage.setItem('text-size', SIZES[size]); } catch { /* keep the size for this visit only */ }
}
resize(0);
$('smaller').onclick = () => resize(-1);
$('larger').onclick = () => resize(1);

// --- Moving background: still for anyone who asked for less motion ---
const waves = startWaves($('waves'));
const still = matchMedia('(prefers-reduced-motion: reduce)');
let paused = still.matches;
function setMotion(off) {
  paused = off;
  waves?.hold('paused', off);
  $('motion').classList.toggle('off', off);
  $('motion').setAttribute('aria-label', off ? 'Play the moving background' : 'Pause the moving background');
}
$('motion').hidden = !waves;
$('motion').onclick = () => setMotion(!paused);
still.addEventListener('change', () => setMotion(still.matches));
setMotion(paused);

// The menu is clear over the photo and solid once the page moves.
const solid = () => $('top').classList.toggle('solid', scrollY > 30);
addEventListener('scroll', solid, { passive: true });
solid();
$('download').onclick = () => {
  const { trace, verdicts, model } = last;
  const a = el('a', { href: URL.createObjectURL(new Blob([JSON.stringify({ model, trace, verdicts }, null, 2)], { type: 'application/json' })), download: 'janch-run.json' });
  a.click();
  URL.revokeObjectURL(a.href);
};
