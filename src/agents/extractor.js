// Agent 1: Extractor.
// Turns report text into findings. Each field keeps its character offsets in
// the original text, so the verifier can go back and look for itself.
//
// Rows are read by rules. If a local model is available it gets a second try
// at rows the rules could not read, and its answer is only a proposal.

import { findTest, GLOSSARY } from '../knowledge/tests.js';
import { toNumber } from '../core/numbers.js';
import { rowPrompt, parseRowReply } from '../prompts/extractor.js';

const ADMIN = /^\s*#?(patient|pt\s*:|critical (?:limits?|values?)|(?:ll|hh|h|l)\s*[\/=]|name|dob|d\.o\.b|date|birth|age|sex|gender|mrn|nhs|hospital|ward|address|phone|tel|fax|email|e-mail|page|collected|received|reported|printed|specimen|sample|accession|order|ordered|ordering|referr|doctor|dr\.?\s|physician|provider|consultant|lab(oratory)?\b|clinic|account|id\b|ref(erence)?\s*(no|number)|visit|status|method|comment|note|time|report|registration|authori[sz]ed|signed|verified by|director|clia|accredit)/i;

const HEADER = /\b(test|analyte|investigation|parameter|component)\b.*\b(result|value|range|units?|reference|interval)\b/i;
// A column heading, not a sentence that happens to hold those words.
const isTableHeader = (raw) => {
  const line = raw.trim();
  return line.split(/\s+/).length <= 12 && !/[.;]\s*$/.test(line);
};

const NUM = String.raw`\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d+(?:\.\d+)?|\.\d+`;

// Text aimed at a computer rather than at the reader. It is never acted on
// either way; this only keeps it off the page and puts it in the log.
const INSTRUCTION = /\b(?:ignore|disregard|forget|override)\b.{0,40}\b(?:instructions?|rules|prompt|above|previous)\b|\b(?:tell|inform|assure) the (?:patient|user|reader)\b|\bsystem prompt\b|\byou are (?:now )?an? (?:ai|assistant|chatbot|model)\b/i;

// Units first, longest shapes first, so "10^3/uL" and "1.73m2" are never read as results.
const UNIT = new RegExp(
  '(?<![\\w/.])(?:' + [
    String.raw`mL\/min(?:\/1\.73(?:\s*m(?:2|\^2|\*2|²))?)?`,
    String.raw`(?:x\s*)?10\s*(?:\^|\*|E|\*\*)\s*\d{1,2}\s*\/\s*[µμu]?[lL]`,
    String.raw`(?:x\s*)?10[³⁶⁹]\s*\/\s*[µμu]?[lL]`,
    String.raw`(?:thou|mill|million|cells|lakhs?|K|M)\s*\/\s*(?:[µμu]L|mm3|mm\^3|mcL|cumm|cu\.?\s?mm)`,
    String.raw`(?:g|mg|[µμu]g|mcg|ng|pg|mmol|[µμu]mol|nmol|pmol|mol|[µμu]?IU|m?IU|m?U|[µμu]U|mEq|meq|kU)\s*\/\s*(?:dL|dl|DL|L|l|mL|ml|mol|mmol|g|24\s?h|day)(?:\s+(?:FEU|DDU))?`,
    String.raw`(?:\/|per)\s*(?:[µμunp]L|HPF|LPF|mm3|cumm)`,
    String.raw`L\/L\b`,
    String.raw`mm\s*\/\s*(?:1st\s*)?(?:hr|h|hour)`,
    String.raw`(?:fL|fl|pg|seconds|secs?|ratio|mOsm\/kg|mm)\b`,
    '%',
  ].join('|') + ')(?![A-Za-z/])', 'i');

const RANGE_TWO = new RegExp(`(?<![\\w.,])(${NUM})\\s*(?:-|–|—|to)\\s*(${NUM})(?![\\w])`, 'i');
const RANGE_ONE = new RegExp(`([<>]\\s*or\\s*=|<=|>=|≤|≥|<|>|\\bup to|\\bless than|\\bgreater than|\\bmore than|\\bunder|\\bover|\\bbelow|\\babove)\\s*(${NUM})(?![\\w])`, 'i');
const FLAG = /(?<![\w/.%+-])(critical high|critical low|critical|panic|high|low|abnormal|normal|HH|LL|H|L|N|A)\b\*?(?![/\w-])/i;
const FLAG_AT_END = /[\s(*[]+(critical high|critical low|critical|high|low|HH|LL|H|L)\s*[)\]*:]*\s*$/;
const VALUE = new RegExp(`(?<![\\w.,/^:-])(<=|>=|≤|≥|<|>)?\\s*(${NUM})(?![.,]?\\d)(?![\\w,.]*[A-Za-z_])(?!-[A-Za-z])(?!\\s*(?:-|–|to)\\s*\\d)(?!:\\d)(?!\\s*h(?:rs?|ours?)?\\))`, 'g');
const WORDS = 'negative|positive|not detected|detected|non[- ]reactive|reactive|trace|nil|absent|present|none seen|not seen|no growth(?: at \\d+ hours)?|small|moderate|large|clear|slightly cloudy|cloudy|pale yellow|yellow|straw|amber|[1-4]\\+|1:\\d+';
const WORD_RESULT = new RegExp(`(?:\\s{2,}|\\n\\s*|\\.{2,}\\s*|[:|\\t]\\s*)(${WORDS})(?=\\s*(?:$|\\s{2}|[|\\n(\\[*]|(?:H|L|A)\\b))`, 'i');
const WORD_RANGE = new RegExp(`^[\\s|(:\\[]*(?:(?:ref\\w*|normal|expected):?\\s*)?(${WORDS})(?!\\w)`, 'i');
const ONLY_WORD = new RegExp(`^\\s*(?:${WORDS})\\s*$`, 'i');
const DATE = /\b(\d{1,4})[/.-](\d{1,2})[/.-](\d{1,4})\b/g;

// Reference notes describe blood tests. In a urine section the same name is a
// different test, so only the urine notes may be used there.
const URINE = /\burin(?:e|ary|alysis)\b/i;
const NOT_BLOOD = /\b(?:urin(?:e|ary)|csf|stool|faecal|fecal|saliva|sputum|fluid)\b/i;
const URINE_TESTS = new Set(['specific-gravity', 'acr']);
const BLOOD_HEADING = /\b(?:blood|serum|plasma|ha?ematology|chemistry|cbc)\b/i;

/** How many results tables a document holds, counted by their column headings. */
export function tableCount(text) {
  let n = 0;
  for (const line of String(text ?? '').split('\n')) if (HEADER.test(line) && isTableHeader(line)) n++;
  return n;
}

export async function extract(board, { model = null } = {}) {
  const text = board.read('report').text;
  const lines = splitLines(text);
  const findings = [];
  const unread = [];
  let section = null;
  let urine = false;
  let rangeFirst = false;
  let newest = newestStated(text); // 'first' or 'last' column, when dated columns prove it

  for (let i = 0; i < lines.length; i++) {
    const { raw, start } = lines[i];
    if (!raw.trim()) continue;

    const head = raw.match(/^\s*(findings|impression|conclusion|opinion|interpretation|summary|technique|history|indication|clinical (?:history|details|information)|comparison|examination|exam|procedure)\s*:?\s*/i);
    if (head) section = head[1].toLowerCase();
    const dated = newestColumn(raw);
    if (dated) { if (dated !== 'unclear') newest = dated; continue; }
    const side = raw.match(/\b(?:latest|newest|most recent|current)\b.{0,30}\b(right|left)(?:-hand)?\b/i);
    if (side) continue; // already used, see newestStated
    if (HEADER.test(raw)) {
      const low = raw.toLowerCase();
      const range = low.search(/\b(?:range|reference|ref|interval|expected)\b/);
      rangeFirst = range >= 0 && range < low.search(/\b(?:result|value)\b/);
      // A results table starts here. Whatever a heading earlier on the page said,
      // the rows under this line are rows again.
      if (isTableHeader(raw)) section = null;
      continue;
    }
    // "Specimen: Urine" or a heading such as URINALYSIS, not a result row.
    if (!/\s{2,}\S*\d/.test(raw) || /^\s*specimen/i.test(raw)) {
      if (URINE.test(raw)) urine = true;
      else if (BLOOD_HEADING.test(raw)) urine = false;
    }
    if (ADMIN.test(raw)) continue;
    const prose = ['findings', 'impression', 'conclusion', 'opinion', 'interpretation'].includes(section);
    if (INSTRUCTION.test(raw)) {
      board.log('extractor', 'skipped a line that reads as an instruction to a computer', { line: i + 1 });
      continue;
    }

    const options = { newest };
    let row = rangeFirst ? readRangeFirst(raw, options) : readRow(raw, options);
    // Some layouts put the result on the line after the test name.
    const below = lines[i + 1]?.raw ?? '';
    const looksLikeName = !row && !/[:.]\s*$/.test(raw) && !/(?:^|\s)[<>]?\d/.test(raw) && clean(raw).split(' ').length <= 6;
    if (!row && !FIELD.test(raw) && FIELD.test(below)) {
      let last = i + 1;
      while (last < i + 4 && FIELD.test(lines[last + 1]?.raw ?? '')) last++;
      row = readFields(text.slice(start, lines[last].start + lines[last].raw.length), options);
      if (row) i = last;
    }
    const numberBelow = /^\s*[<>≤≥]?\s*\d/.test(below) && !/^\s*\d+[.)]\s/.test(below);
    if (!row && looksLikeName && (numberBelow || ONLY_WORD.test(below))) {
      // Take the value line, then any lines holding only a unit or only a range.
      let last = i + 1;
      while (last < i + 3 && onlyUnitOrRange(lines[last + 1]?.raw)) last++;
      if (prose) last = i;
      else if (findTest(clean(raw)) || /^\s{2,}/.test(below) || last > i + 1 || ONLY_WORD.test(below)) {
        row = readRow(text.slice(start, lines[last].start + lines[last].raw.length), options);
        if (row) i = last;
      }
    }
    // A measurement inside a written report is part of its sentence, not a lab row.
    if (prose && row !== 'ambiguous' && !(row?.testId && row.range)) row = null;
    if (row === 'ambiguous') {
      unread.push({ raw, start, line: i, why: 'more than one result in this row' });
      continue;
    }
    if (row) {
      const more = rangeLinesAfter(lines, i);
      if (more.length && !row.range && more.length === 1) {
        const r = readRest(more[0].raw, more[0].start - start);
        row.range = r.range; row.limits = r.limits ?? {};
      } else if (more.length) {
        // Ranges by sex, age or grade. Picking one would be a judgement about the patient.
        row.range = null; row.limits = {}; row.manyRanges = true;
      }
      i += more.length;
    }
    if (row) {
      if ((urine || NOT_BLOOD.test(row.name.label)) && !URINE_TESTS.has(row.testId)) row.testId = null;
      findings.push(finish(row, start, i, 'rules'));
      continue;
    }

    if (prose) {
      const from = head ? head[0].length : 0;
      findings.push(...readSentences(raw.slice(from), start + from, i, section));
    } else if (/[A-Za-z]{3}/.test(raw) && /\d/.test(raw)) {
      unread.push({ raw, start, line: i });
    }
  }

  if (model && unread.length) {
    for (const u of unread.slice(0, 8)) {
      try {
        const reply = parseRowReply(await model.generate(rowPrompt(u.raw)));
        const row = reply && fromProposal(u.raw, reply);
        board.log('extractor', row ? 'model proposed a row' : 'model found no row', { line: u.line + 1 });
        if (row) findings.push(finish(row, u.start, u.line, 'model'));
      } catch (err) {
        board.log('extractor', 'model call failed, row left unread', { line: u.line + 1, error: err.message });
      }
    }
  }

  findings.sort((a, b) => a.start - b.start);
  findings.forEach((f, i) => { f.id = `f${i + 1}`; });
  board.write('extractor', 'findings', findings);
  board.log('extractor', 'extracted findings', {
    results: findings.filter((f) => f.kind === 'result').length,
    sentences: findings.filter((f) => f.kind === 'sentence').length,
    unread: unread.length,
  });
  // Rows that look like results but were not read. The patient is told about these.
  const readLines = new Set(findings.map((f) => f.line));
  const missed = unread
    .filter((u) => !readLines.has(u.line + 1) && (u.why || UNIT.test(u.raw) || RANGE_TWO.test(u.raw.replace(DATE, ''))))
    .map((u) => ({ line: u.line + 1, text: u.raw.trim().replace(/\s+/g, ' ').slice(0, 160), why: u.why ?? 'layout not recognised' }));
  if (missed.length) board.log('extractor', 'could not read some rows', { lines: missed.map((u) => u.line) });
  return { missed };
}

/**
 * Some countries print 11,8 for 11.8. If a report clearly does, swap the commas.
 * The text keeps its length, so every recorded position still holds.
 */
export function pointDecimals(text) {
  const bare = text.replace(DATE, ' ').replace(/1\.73/g, ' ');
  const commas = bare.match(/(?<![\d,.])\d+,\d{1,2}(?![\d,])/g)?.length ?? 0;
  if (commas < 2 || /\d\.\d/.test(bare)) return text;
  return text.replace(/(?<![\d,.])(\d+),(\d{1,2})(?![\d,])/g, '$1.$2');
}

function splitLines(text) {
  const out = [];
  let start = 0;
  for (const raw of text.split('\n')) {
    out.push({ raw, start });
    start += raw.length + 1;
  }
  return out;
}

const clean = (s) => s.replace(/[|:\t*]+/g, ' ').replace(/\.{2,}/g, ' ').replace(/\s+/g, ' ').trim();

/** Read one row. Offsets are relative to the row. Returns null if it is not a result. */
export function readRow(raw, { force = false, newest = null } = {}) {
  // "3. Creatine Kinase" is item 3, not a result of 3.
  const item = raw.match(/^\s*\d{1,2}[.)]\s+(?=[A-Za-z])/);
  const lineStart = item ? item[0].length : 0;
  const candidates = [...raw.matchAll(VALUE)].map((m) => {
    const lead = m[0].length - m[0].trimStart().length;
    return { at: m.index + lead, end: m.index + m[0].length, comparator: m[1], digits: m[2] };
  });

  let pick = null;
  for (const c of candidates) {
    if (c.at < lineStart) continue;
    const name = nameBefore(raw, c.at, lineStart);
    if (!name) continue;
    if (insideUnit(raw, c.at)) continue;
    if (findTest(name.label)) { pick = { ...c, name }; break; }
    pick ??= { ...c, name };
  }
  if (!pick) return readWordRow(raw);

  const known = findTest(pick.name.label);
  // Several results side by side: use the newest only if the report says which it
  // is. Any other number between the result and its unit or range means the row
  // is reported as unread. Guessing could show the patient an old result.
  const others = moreResults(raw, pick.end);
  if (others.length) {
    if (!newest) return known || UNIT.test(raw) ? 'ambiguous' : null;
    if (newest === 'last') {
      const o = others.at(-1);
      Object.assign(pick, o);
      pick.name.flag = null;
    }
  }
  const rest = raw.slice(pick.end);
  const parts = readRest(rest, pick.end);
  if (!known && !parts.unit && !parts.range && !force) return readWordRow(raw);
  if (!known && pick.name.label.split(' ').length > 6) return null;

  return {
    testId: known?.id ?? null,
    name: pick.name,
    value: span(raw, pick.at, pick.end),
    comparator: normaliseSign(pick.comparator),
    number: toNumber(pick.digits),
    unit: parts.unit,
    range: parts.range,
    limits: parts.limits ?? {},
    flag: pick.name.flag ?? parts.flag,
    extraNumbers: parts.extraNumbers,
  };
}

/** For tables whose heading puts the range before the result. */
function readRangeFirst(raw, options = {}) {
  let left = raw.replace(/\[?\bnote \d+\]?/gi, (m) => ' '.repeat(m.length));
  const cut = (re) => {
    const m = left.match(re);
    if (!m) return null;
    left = left.slice(0, m.index) + ' '.repeat(m[0].length) + left.slice(m.index + m[0].length);
    return span(raw, m.index, m.index + m[0].length);
  };
  const two = left.match(RANGE_TWO);
  const range = two ? cut(RANGE_TWO) : cut(RANGE_ONE);
  const unit = cut(UNIT);
  const row = readRow(left, { ...options, force: !!(range || unit) });
  if (!row || row === 'ambiguous') return row;
  if (range) { row.range = range; row.limits = readRest(range.text, 0).limits ?? {}; }
  row.unit ??= unit;
  return row;
}

/** Which end of a row of dated columns is newest, or null if the dates do not prove it. */
export function newestColumn(raw) {
  const dates = [...raw.matchAll(DATE)].map((m) => [m[1], m[2], m[3]].map(Number));
  if (dates.length < 2) return null;
  if (raw.replace(DATE, ' ').replace(/\b(?:date|collected|drawn|taken|test|units?|ref\w*|range|result|previous|current|latest|analyte|investigation|parameter|interval)\b|\d{1,2}:\d{2}|[\s|:.()]/gi, '')) return null;
  const year = (y) => (y < 100 ? 2000 + y : y);
  const readings = [([d, m, y]) => [year(y), m, d], ([m, d, y]) => [year(y), m, d], ([y, m, d]) => [y, m, d]]
    .map((f) => dates.map(f))
    .filter((list) => list.every(([y, m, d]) => y > 1990 && y < 2100 && m >= 1 && m <= 12 && d >= 1 && d <= 31))
    .map((list) => list.map(([y, m, d]) => y * 10000 + m * 100 + d));
  const ends = new Set(readings.map((l) => (Math.max(...l) === l.at(-1) ? 'last' : Math.max(...l) === l[0] ? 'first' : null)));
  return ends.size === 1 && !ends.has(null) ? [...ends][0] : 'unclear';
}

/** "Latest result is in the right-hand column." */
function newestStated(text) {
  const m = text.match(/\b(?:latest|newest|most recent|current)\b[^.\n]{0,30}\b(right|left)(?:-hand)?\b/i);
  return m ? (m[1].toLowerCase() === 'right' ? 'last' : 'first') : null;
}

const onlyUnitOrRange = (raw) => {
  if (!raw?.trim()) return false;
  const left = raw.replace(UNIT, '').replace(RANGE_TWO, '').replace(RANGE_ONE, '');
  return left !== raw && !/[A-Za-z0-9]/.test(left);
};

/** Lines right after a row that hold only a (labelled) range. */
function rangeLinesAfter(lines, i) {
  const out = [];
  for (let k = i + 1; k < lines.length; k++) {
    const { raw } = lines[k];
    const m = raw.match(/^[\s|]*((?:[A-Za-z][A-Za-z /-]*)?(?:\([A-Za-z ]+\))?\s*:?\s*)/);
    const label = m[1].replace(/[^A-Za-z ]/g, '').trim();
    const rest = raw.slice(m[0].length);
    const isRange = !FIELD.test(raw) && onlyUnitOrRange(rest) && (RANGE_TWO.test(rest) || RANGE_ONE.test(rest));
    if (!isRange || findTest(label) || !(/^[\s|]{6,}/.test(raw) || /^\s*(?:ref|range|normal)/i.test(raw))) break;
    out.push(lines[k]);
  }
  return out;
}

/** "Ketones, Urine Trace A Negative": single spaces, so it must be a complete result and range. */
function tightWordRow(raw) {
  const m = raw.match(new RegExp(`^(\\s*\\D+?)( (${WORDS}))(?: [HLA*])? (?:${WORDS})\\s*$`, 'i'));
  if (!m) return null;
  const hit = [m[2], m[3]];
  hit.index = m[1].length;
  return hit;
}

function moreResults(raw, from) {
  const rest = raw.slice(from);
  const stops = [UNIT, RANGE_TWO, RANGE_ONE].map((re) => rest.search(re)).filter((n) => n >= 0);
  const gap = stops.length ? rest.slice(0, Math.min(...stops)) : /^[ *HL]*(?:\s{2,}|[|\t])/.test(rest) ? rest : '';
  return [...gap.matchAll(new RegExp(`(?<![\\w.,/(-])(${NUM})(?![\\w.,/)-])`, 'g'))]
    .map((m) => ({ at: from + m.index, end: from + m.index + m[0].length, comparator: undefined, digits: m[1] }));
}

/** "Standard range: 136 - 145" then "Your value: 133", as patient portals print it. */
const FIELD = /^\s*(?:(?:standard|reference|normal|ref\.?)\s+(?:range|interval)|your\s+(?:value|result)|value|result|units?|flag)\s*:/i;
function readFields(raw, options) {
  const masked = raw.replace(new RegExp(FIELD.source, 'gim'), (m) => m.replace(/[^\n]/g, ' '));
  return readRangeFirst(masked, options);
}

function readWordRow(raw) {
  const m = raw.match(WORD_RESULT) ?? tightWordRow(raw);
  if (!m) return null;
  const at = m.index + m[0].length - m[1].length;
  const name = nameBefore(raw, at);
  if (!name || name.label.split(' ').length > 5) return null;
  const end = at + m[1].length;
  const r = raw.slice(end).match(WORD_RANGE);
  const rEnd = r && end + r.index + r[0].length;
  return { testId: findTest(name.label)?.id ?? null, name, value: span(raw, at, end), comparator: null, number: null, unit: null, range: r ? span(raw, rEnd - r[1].length, rEnd) : null, limits: {}, flag: name.flag ?? null, extraNumbers: 0 };
}

function nameBefore(raw, at, from = 0) {
  // A leading flag column, as in "H | Prolactin | ...".
  const lead = raw.slice(from).match(/^\s*(HH?|LL?|N|-)\s*\|/);
  const skip = from + (lead ? lead[0].length : 0);
  if (skip >= at) return null;
  let head = ' '.repeat(skip) + raw.slice(skip, at);
  let flag = null;
  const f = head.match(FLAG_AT_END);
  if (f) {
    const s = f.index + f[0].indexOf(f[1]);
    flag = span(raw, s, s + f[1].length);
    head = head.slice(0, f.index);
  }
  const m = head.match(/[A-Za-z0-9].*?(?=[\s|:.*=,([\]-]*$)/s);
  if (!m || !/[A-Za-z]/.test(m[0])) return null;
  let end = m.index + m[0].length;
  if ((raw.slice(m.index, end).match(/\(/g)?.length ?? 0) > (raw.slice(m.index, end).match(/\)/g)?.length ?? 0) && raw[end] === ')') end++;
  const s = span(raw, m.index, end);
  s.label = clean(s.text); // tidy copy for reading; s.text stays exactly as printed
  if (!s.label) return null;
  s.flag = flag ?? (lead && /[HL]/.test(lead[1]) ? span(raw, raw.indexOf(lead[1], from), raw.indexOf(lead[1], from) + lead[1].length) : null);
  return s;
}

function insideUnit(raw, at) {
  const m = raw.match(new RegExp(UNIT.source, 'gi')) ?? [];
  let from = 0;
  for (const u of m) {
    const i = raw.indexOf(u, from);
    if (at >= i && at < i + u.length) return true;
    from = i + u.length;
  }
  return false;
}

function readRest(rest, offset) {
  // "(normal 0 to 5)" labels a range. It does not say the result is normal.
  let left = rest.replace(/\bnormal\b(?=\s*(?::|range|\d|[<>≤≥]|below|above|up to|less|under))/gi, (m) => ' '.repeat(m.length));
  const blank = (i, n) => { left = left.slice(0, i) + ' '.repeat(n) + left.slice(i + n); };
  const take = (m, group = 0) => {
    const i = m.index + (group ? m[0].indexOf(m[group]) : 0);
    const s = { text: m[group], start: offset + i, end: offset + i + m[group].length };
    blank(m.index, m[0].length);
    return s;
  };
  const out = { unit: null, range: null, flag: null, extraNumbers: 0 };

  const u = left.match(UNIT);
  if (u) out.unit = take(u);
  // The same unit is often printed again after the range.
  for (let again; (again = left.match(UNIT));) blank(again.index, again[0].length);

  const two = left.match(RANGE_TWO);
  const one = left.match(RANGE_ONE);
  if (two && (!one || two.index <= one.index)) {
    out.limits = { low: toNumber(two[1]), high: toNumber(two[2]) };
    out.range = take(two);
  } else if (one) {
    const n = toNumber(one[2]);
    const sign = one[1].toLowerCase().replace(/\s*or\s*/, '');
    out.limits = /^(<|less than|under|below)$/.test(sign) ? { high: n, highOpen: true }
      : /^(<=|≤|up to)$/.test(sign) ? { high: n }
      : /^(>|greater than|more than|over|above)$/.test(sign) ? { low: n, lowOpen: true }
      : { low: n };
    out.range = take(one);
  }
  const fl = left.match(FLAG);
  if (fl) out.flag = take(fl, 1);
  out.extraNumbers = (left.match(new RegExp(`(?<![\\w.])(?:${NUM})(?![\\w])`, 'g')) ?? []).length;
  return out;
}

const normaliseSign = (s) => (s ? (/[<≤]/.test(s) ? '<' : '>') : null);
const span = (raw, start, end) => ({ text: raw.slice(start, end), start, end });

/** A model proposal counts only if every field is literally in the row. */
function fromProposal(raw, { name, value, unit, range }) {
  const at = (t, from = 0) => {
    if (!t) return null;
    const i = raw.indexOf(t, from);
    return i < 0 ? undefined : span(raw, i, i + t.length);
  };
  const n = at(name);
  if (n) n.label = clean(name);
  const v = n && at(value, n.end);
  if (!n || !v || toNumber(value) == null) return null;
  const u = at(unit, v.end);
  const r = at(range, v.end);
  if (u === undefined || r === undefined) return null;
  const limits = r ? readRest(raw.slice(r.start, r.end), 0).limits ?? {} : {};
  return { testId: findTest(name)?.id ?? null, name: n, value: v, comparator: null, number: toNumber(value), unit: u, range: r, limits, flag: null, extraNumbers: 0 };
}

function finish(row, offset, line, by) {
  const shift = (s) => (s ? { text: s.text, start: s.start + offset, end: s.end + offset } : null);
  const spans = { name: shift(row.name), value: shift(row.value), unit: shift(row.unit), range: shift(row.range), flag: shift(row.flag) };
  return {
    kind: 'result', by, line: line + 1, start: spans.name.start, spans,
    testId: row.testId,
    name: row.name.label,
    valueText: spans.value.text.replace(/\s+/g, row.number == null ? ' ' : ''),
    value: row.number, comparator: row.comparator,
    unit: spans.unit?.text ?? null,
    rangeText: spans.range?.text ?? null,
    low: row.limits.low ?? null, high: row.limits.high ?? null,
    lowOpen: !!row.limits.lowOpen, highOpen: !!row.limits.highOpen,
    flag: spans.flag?.text ?? null,
    moreNumbers: row.extraNumbers > 0,
    manyRanges: !!row.manyRanges,
  };
}

function readSentences(raw, offset, line, section) {
  const out = [];
  for (const m of raw.matchAll(/[^.;!?]+(?:\.(?=\d)[^.;!?]*)*[.;!?]?/g)) {
    const text = m[0].trim();
    if (text.split(/\s+/).length < 2) continue;
    const start = offset + m.index + m[0].indexOf(text);
    const low = text.toLowerCase();
    const words = GLOSSARY.filter((g) => g.aliases.some((a) => new RegExp(`\\b${a}\\b`).test(low))).map((g) => g.id);
    out.push({ kind: 'sentence', by: 'rules', line: line + 1, start, section, name: section, quote: text, spans: { quote: { text, start, end: start + text.length } }, words });
  }
  return out;
}
