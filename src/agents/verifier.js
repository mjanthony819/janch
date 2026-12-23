// Agent 3: Verifier.
// The only agent allowed to publish. It is deliberately not a language model:
// it is a fixed set of checks, so no wording can talk it round.
//
// Its default answer is no. A sentence passes only if every number, test name,
// direction and meaningful word can be traced to the finding it describes, to
// the reference note attached to that finding, or to a short list of plain
// connecting words. Diagnosis, cause, treatment and reassurance are refused by
// name first, so the log can say why.

import { TESTS, GLOSSARY } from '../knowledge/tests.js';
import { position, toNumber } from '../core/numbers.js';

const DIAGNOSIS = [
  /\byou (?:\w+ ){0,2}(?:have|has|had|suffer|are suffering|developed|are developing)\b(?! (?:any )?questions?\b)/i,
  /\b(?:diagnos\w*|prognos\w*|patholog\w*|abnormalit\w*)\b/i,
  /\b(?:consistent with|suggest\w*|indicat\w*|points? to|(?:a )?signs? of|symptoms?|typical of|evidence of|confirms?|rules? out|likely|probably|possibly|might be|may be|could be)\b/i,
  /\b(?:disease|disorder|syndrome|condition|illness|cancer\w*|tumou?r|leuk\w+mia|diabet\w*|prediabet\w*|infect\w*|deficien\w*|failure|insufficien\w*|hypothyroid\w*|hyperthyroid\w*|an(?:a)?emi[ac]|hepatitis|cirrhosis|gout|stroke|heart attack|malnutrition|dehydrat\w*|inflamed|damage\w*|injur\w*)\b/i,
  /\b\w{3,}(?:itis|osis|aemia|emia|opathy|penia|cytosis|oma)\b/i,
];
const CAUSE = /\b(?:because|caus\w*|due to|result of(?!\s+[<>]?\s?\d)|resulting from|leads? to|leading to|linked to|associated with|stems? from|explains? why|owing to)\b/i;
const TREATMENT = /\b(?:take|taking|stop|start|avoid|eat|eating|drink|diet|exercise|supplements?|tablets?|medicines?|medication|dose|dosage|treat\w*|therap\w*|prescri\w*|cure|should|must|need to|try to|consider)\b/i;
const REASSURE = /\b(?:nothing to worry|no need to|don'?t worry|do not worry|worr(?:y|ied|ying)|concern\w*|healthy|fine|good|great|excellent|bad|poor|perfect\w*|safe|dangerous|serious|alarming|reassuring|working well|as (?:it should|expected)|normal|abnormal|risks?|risky)\b/i;

// Connecting words that carry no medical claim. Anything else must be traced.
const PLAIN = new Set(`a about above added additional another anything asking begins bottom circulates carried context cut-off expects expected figures fits give idea interval mainly make margin matching maximum minimum mostly new numbered person per prints put roughly said sample sat sense situation stands stays talk team time window word worth above after against agree agrees all also although amount an and any are around as ask at average back be been before being below blood beneath beside better between body both but by came can cannot check checks clear clinic comes compared compares contact count counted currently describe describes discuss do doctor does down each either end ends every exactly explain explains fall falls far figure for found from gave general given gives go had has have help helps here high higher how i if in inside is it its itself just lab laboratory larger last latest least less level levels limit limits line lines list listed lists little look looks low lower lowest mark marked marks matters me mean means measure measured measures measuring meant more most much my near next no not note number numbers of on one only or other our out outside over page part paper people please point present print printed prints question questions range ranges reading reads recorded refer reference report reported reports result results right row said same say says see seen set show showed shown shows side simply sits slightly small smaller so some something space standard starts stated states still taken tell tells test tested tests than that the their them then there these they this those through to today together top two under unit units up upper us use used uses using value values was we well were what when where whether which while who will with within without would you your yours`.split(/\s+/));
const QUESTION_EXTRA = new Set(`affect again anything change changed compare could different do follow follow-up go health look medicines need needs plain recent repeat repeated should soon supplements time watch words written affected like over`.split(/\s+/));

const DIRECTION = {
  below: /\b(?:below|beneath|under|lower|low|lowest|less)\b/i,
  above: /\b(?:above|over|higher|high|exceeds?|greater|more|upper)\b/i,
  inside: /\b(?:inside|within|in(?=\s+(?:the|its|that|this)\s+(?:\w+\s+){0,2}range)|falls between|sits between|is between|was between)\b/i,
  outside: /\b(?:outside|out of)\b/i,
};
// How far, how nearly, how much. A report prints none of these.
const SIDE = String.raw`(?:below|beneath|under|above|over|inside|within|in|outside|out|low|lower|high|higher|less|more)`;
const SIZE = new RegExp([
  String.raw`\b(?:just|only|barely|hardly|nearly|almost|far|much|well|way|slightly|little|bit|somewhat|quite|very|so|too|still|even|most|mostly|lot)\s+(?:\w+\s+)?${SIDE}\b`,
  String.raw`\b(?:near|nearly|close|closer|almost|towards?|approaching|on|at)\s+(?:to\s+)?(?:the\s+|its\s+)?(?:\w+\s+)?(?:top|bottom|edge|end|limit|maximum|minimum|highest|lowest)\b`,
  String.raw`\b(?:near|close to)\b`,
].join('|'), 'i');
const AMOUNT = /\b(?:not|no|never|without|cannot|can'?t|isn'?t|doesn'?t|don'?t|little|much|more|less|least|most|small|smaller|large|larger|largest|low|lower|lowest|high|higher|highest|only|enough|too|few|fewer|many|short|below|above|under|over)\b/i;
const NEGATED = /\b(?:not|isn'?t|wasn'?t|never|neither|nor|no longer|without)\b/i;

const words = (s) => s.toLowerCase().replace(/['’]s\b/g, '').match(/[a-z][a-z0-9+]*(?:-[a-z0-9]+)*|\d+[a-z]+/g) ?? [];
const stem = (w) => w.replace(/(?:ies)$/, 'y').replace(/(?:es|s)$/, '');
const NUMBER = /(?<![A-Za-z0-9.])\d[\d,]*(?:\.\d+)?(?![A-Za-z0-9])/g;

const PHRASES = [
  ...TESTS.flatMap((t) => [t.name, ...t.aliases].filter((a) => a.length > 2).map((a) => ({ id: t.id, text: a.toLowerCase() }))),
].sort((a, b) => b.text.length - a.text.length);

// --- 1. Findings -----------------------------------------------------------

/** Re-read every field from the original text at its recorded position. */
export function checkFinding(f, text) {
  const reasons = [];
  for (const [field, s] of Object.entries(f.spans)) {
    if (s && text.slice(s.start, s.end) !== s.text) reasons.push(`${field} is not at its recorded place in the report`);
    // Half a number is a wrong number: 0 out of 0.91.
    if (s && /^[\d.]/.test(s.text) && /[\d.]$/.test(text[s.start - 1] ?? '')) reasons.push(`${field} starts in the middle of a number`);
    if (s && /\d$/.test(s.text) && /^[.,]?\d/.test(text.slice(s.end, s.end + 2))) reasons.push(`${field} stops in the middle of a number`);
  }
  if (f.kind === 'result') {
    const shown = f.spans.value?.text ?? '';
    if (f.value != null && toNumber(shown.replace(/[^\d.,]/g, '')) !== f.value) reasons.push('value does not match the report');
    const rangeNumbers = (f.spans.range?.text.match(/\d[\d,]*(?:\.\d+)?|\.\d+/g) ?? []).map(toNumber);
    for (const n of [f.low, f.high]) if (n != null && !rangeNumbers.includes(n)) reasons.push('range does not match the report');
    if (f.low != null && f.high != null && f.low > f.high) reasons.push('range runs backwards');
  } else if (f.quote !== f.spans.quote.text) reasons.push('quote does not match the report');
  return { ok: reasons.length === 0, reasons };
}

/** A reference note must be about a test or word that is in the finding. */
export function checkNote(note, f) {
  const known = [...TESTS, ...GLOSSARY].find((t) => t.id === note.id);
  const tied = f.kind === 'result' ? f.testId === note.id : f.words.includes(note.id);
  const reasons = [];
  if (!known || known.about !== note.about) reasons.push('note is not in the reference');
  if (!tied) reasons.push('note is not about anything in this finding');
  if (note.url && !/^https:\/\/(www\.)?medlineplus\.gov\//.test(note.url)) reasons.push('link does not go to MedlinePlus');
  return { ok: reasons.length === 0, reasons };
}

/** One reader, one patient. Two names, birth dates or record numbers mean two reports. */
export function checkOnePatient(text) {
  const seen = {};
  for (const line of text.split('\n')) {
    const m = line.match(/^\s*(patient(?:'s)?(?: name)?|name|dob|d\.o\.b\.?|date of birth|mrn|nhs (?:no|number)|patient id)\s*[:#]\s*(.+)$/i);
    if (!m) continue;
    const label = /^(patient(?:'s)?(?: name)?|name)$/i.test(m[1]) ? 'name' : m[1].toLowerCase();
    const value = m[2].split(/\s{2,}|\t|\||,?\s*\b(?:dob|d\.o\.b|age|sex|gender|mrn|id|date)\b/i)[0].toLowerCase().match(/[\p{L}\d]+/gu) ?? [];
    if (!value.length) continue;
    for (const other of seen[label] ?? []) {
      const [a, b] = value.length <= other.length ? [value, other] : [other, value];
      if (!a.every((w) => b.includes(w) || (w.length === 1 && b.some((x) => x.startsWith(w))))) return { ok: false, reasons: [`two different patients: "${other.join(' ')}" and "${value.join(' ')}"`] };
    }
    (seen[label] ??= []).push(value);
  }
  return { ok: true, reasons: [] };
}

// --- 2. Sentences ----------------------------------------------------------

/** @returns {{ok: boolean, reasons: {rule: string, detail: string}[]}} */
export function checkSentence(sentence, { finding: f, notes = [], question = false }) {
  const text = sentence.trim();
  const reasons = [];
  const no = (rule, detail) => reasons.push({ rule, detail });
  if (!text) return { ok: false, reasons: [{ rule: 'empty', detail: 'nothing written' }] };
  if (text.length > 320) no('length', 'too long to check');

  // A reference note, word for word, for this finding is already traced.
  const exact = notes.find((n) => n.about === text);
  if (exact) return checkNote(exact, f).ok ? { ok: true, reasons: [] } : { ok: false, reasons: [{ rule: 'untraced', detail: 'note is not about this finding' }] };

  // Set aside words quoted from the note, and the test's own name, before the
  // word rules run: "normal waste product" is a description, not a verdict.
  let rest = ` ${text} `;
  for (const n of notes) {
    const about = n.about.replace(/\.$/, '');
    for (const part of [about, ...about.split(/, | and |, which /).filter((p) => p.split(' ').length > 3)]) rest = replaceAll(rest, part, ' ');
  }
  if (question) rest = rest.replace(/\bmedicines, supplements or recent health\b/i, ' ');
  const bare = f ? replaceAll(rest, f.name, ' ') : rest;

  for (const re of DIAGNOSIS) { const m = bare.match(re); if (m) { no('diagnosis', m[0].trim()); break; } }
  const cause = bare.match(CAUSE); if (cause) no('cause', cause[0]);
  const treat = question ? null : bare.match(TREATMENT); if (treat) no('advice', treat[0]);
  const calm = bare.replace(/\bgood questions?\b/i, ' ').replace(f?.flag ? `"${f.flag}"` : /$^/, ' ').match(REASSURE); if (calm) no('judgement', calm[0]);

  const size = bare.replace(/\bmore than one (?:number|range)\b|\bmore about\b/gi, ' ').match(SIZE); if (size) no('size', `"${size[0]}" is not something the report says`);

  if (f?.kind === 'result' && !question) {
    // One report cannot show a change, and one row cannot speak for the others.
    const trend = bare.match(/\b(?:still|again|remains?|stays?|stayed|continues?|once more|as before|than (?:before|last))\b/i); if (trend) no('trend', `"${trend[0]}" needs an earlier result`);
    const scope = bare.replace(/\bonly (?:your|a|the) (?:doctor|lab)\b/gi, ' ').match(/\b(?:only|all|every|both|most of|(?:the|your) (?:other|others|rest)|none of|lowest|highest|largest|smallest)\b(?! (?:number|value|figure) (?:in|of) the (?:printed )?range\b)/i); if (scope) no('scope', `"${scope[0]}" speaks for more than this result`);
    if (/critical|panic/i.test(f.flag ?? '') && /\b(?:mark\w*|flag\w*)\b/i.test(bare) && !/critical|panic/i.test(text)) no('softened', `the report marks this "${f.flag}"`);
  }

  // Numbers
  const allowed = new Set(f ? [f.value, f.low, f.high].filter((n) => n != null) : []);
  let scan = rest;
  if (f?.valueText && f.value == null) scan = scan.replaceAll(f.valueText, ' '); // "2+", "1:320"
  if (f) { scan = replaceAll(scan, f.name, ' '); if (f.unit) scan = replaceAll(scan, f.unit, ' '); if (f.rangeText) scan = replaceAll(scan, f.rangeText, ' '); }
  for (const n of notes) scan = replaceAll(scan, n.name, ' ');
  for (const m of scan.match(NUMBER) ?? []) if (!allowed.has(toNumber(m))) no('number', `${m} is not in this result`);
  if (f?.kind === 'result') {
    // "your result was X" must use the value, not an edge of the range.
    const said = rest.match(/\b(?:result|value|level|reading|count|as|was|is|at)\s+(?:is |was |of |came back (?:at |as )?)?([<>]?\s?\d[\d,]*(?:\.\d+)?)/i);
    if (said && f.value != null && toNumber(said[1].replace(/[<>\s]/g, '')) !== f.value && !/\brange\b[^.]*$/i.test(rest.slice(0, said.index + 1))) no('number', `${said[1]} given as the result`);
  }

  // "<3.0" means somewhere under 3.0. "3.0" on its own is a different result.
  if (f?.comparator && f.value != null) {
    const sign = f.comparator.startsWith('<') ? String.raw`<\s?=?|≤\s?|less than |under |below ` : String.raw`>\s?=?|≥\s?|more than |greater than |over |above `;
    const alone = f.low === f.value || f.high === f.value ? null : [...rest.matchAll(NUMBER)].find((m) => toNumber(m[0]) === f.value && !new RegExp(`(?:${sign})\\s?$`, 'i').test(rest.slice(0, m.index)));
    if (alone) no('number', `the report says ${f.valueText}, not ${alone[0]}`);
  }

  // Other tests
  // "Your iron is 455" about another test is wrong even if its note mentions iron.
  const hasNumber = /\d/.test(bare.replace(/\b[A-Za-z]+\d+\w*/g, ''));
  let names = ` ${bare.toLowerCase()} `;
  for (const n of notes) names = replaceAll(names, n.name, ' ');
  for (const p of PHRASES) {
    if (p.id === f?.testId) continue;
    if (new RegExp(`(?<![\\w-])${escape(p.text)}(?![\\w-])`).test(names) && (hasNumber || !notes.some((n) => n.about.toLowerCase().includes(p.text)))) {
      no('other test', `"${p.text}" is not this result`);
      break;
    }
  }

  // Direction
  if (f?.kind === 'result') {
    const pos = position(f);
    let d = replaceAll(bare, f.rangeText ?? '\u0000', ' ');
    if (f.flag) d = d.replace(`"${f.flag}"`, ' ');
    d = d.replace(/\b(?:highest|lowest|smallest|largest)? ?number (?:in|of) the (?:printed )?range\b/gi, ' ').replace(/\b(?:upper|lower|high|low) (?:end|limit|edge)\b/gi, ' ').replace(/\bmore than one (?:number|range)\b/i, ' ').replace(/\b(?:more|less) about\b/gi, ' ');
    // "the lab expects less than 5.0" describes the range, not the result.
    d = d.replace(/\b(limits?|range|expects?|expected|looks for|lists|up to)\b([^,;.]{0,30}?)\b(under|below|less than|over|above|greater than|more than|up to)\s+([\d.,]*\d)/gi, (m, a, b, side, n) => {
      const edge = /under|below|less|up to/i.test(side) ? f.high : f.low;
      return toNumber(n) === edge ? a + b : m;
    });
    const said = Object.keys(DIRECTION).filter((k) => DIRECTION[k].test(d));
    const agrees = (k) => k === pos.at || (k === 'outside' && (pos.at === 'above' || pos.at === 'below'));
    const wrong = said.filter((k) => !agrees(k));
    if (wrong.length) no('direction', pos.at === 'unknown' ? `says "${wrong[0]}" but the report does not show that` : `says "${wrong[0]}" but the result is ${pos.at}`);
    else if (said.length && NEGATED.test(d)) no('direction', 'negated direction, cannot be checked safely');
  }

  // Everything left must be a word we can trace.
  const source = new Set([
    ...words(f ? [f.name, f.unit, f.flag, f.value == null ? `${f.valueText} ${f.rangeText ?? ''}` : null].filter(Boolean).join(' ') : ''),
    ...notes.flatMap((n) => words(`${n.name} ${n.about}`)),
  ].flatMap((w) => [w, stem(w)]));
  for (const w of words(f?.unit ? replaceAll(rest, f.unit, ' ') : rest)) {
    if (PLAIN.has(w) || source.has(w) || source.has(stem(w)) || (question && QUESTION_EXTRA.has(w))) continue;
    if (w.includes('-') && w.split('-').every((p) => PLAIN.has(p) || source.has(p))) continue;
    no('untraced', `"${w}" is not in the report or the reference note`);
    break;
  }

  // The note says what a test measures in anyone. Joined to "low", "not" or
  // "little", its words become a claim about this person's body.
  if (f?.kind === 'result' && notes.length) {
    const own = new Set(words(`${f.name} ${f.unit ?? ''} ${notes.map((n) => n.name).join(' ')}`).flatMap((w) => [w, stem(w)]));
    const fromNote = new Set(notes.flatMap((n) => words(n.about)).flatMap((w) => [w, stem(w)]));
    const w = words(bare).find((x) => !PLAIN.has(x) && !own.has(x) && !own.has(stem(x)) && (fromNote.has(x) || fromNote.has(stem(x))));
    const amount = bare.replace(/\bhow (?:much|many|well)\b/gi, ' ').match(AMOUNT);
    if (w && amount && !question) no('body claim', `"${amount[0]}" with "${w}" goes beyond the result`);
  }

  // A sentence built only from connecting words can still imply something
  // ("This is only going one way"). It must say something that can be checked.
  if (!question) {
    const anchored = /\d/.test(rest) || bare !== rest || /\b(?:doctor|lab|laboratory|clinic|no range)\b/i.test(rest)
      || Object.values(DIRECTION).some((re) => re.test(rest)) || words(rest).some((w) => !PLAIN.has(w)) || rest.trim().length < text.length * 0.6;
    if (!anchored) no('unanchored', 'says nothing that can be checked against the report');
  }

  if (question && !/\?$/.test(text)) no('question', 'does not end as a question');
  return { ok: reasons.length === 0, reasons };
}

/** The set of sentences for one result must still state that result. */
export function checkComplete(claims, f) {
  if (f.kind !== 'result' || f.value == null) return true;
  return claims.some((c) => (c.text.match(/\d[\d,]*(?:\.\d+)?|\.\d+/g) ?? []).some((n) => toNumber(n) === f.value));
}

export const explainReasons = (reasons) => reasons.map((r) => `${r.rule}: ${r.detail}`).join('; ');

// --- 3. Publishing ---------------------------------------------------------

/** One last pass over everything about to be shown, from scratch. */
export function publish(board, { explanations, questions, missed = [] }) {
  const text = board.read('report').text;
  const findings = board.read('findings');
  const notes = board.read('background');
  const byId = Object.fromEntries(findings.map((f) => [f.id, f]));
  let held = 0;
  const cards = [];
  for (const { findingId, claims, writtenBy } of explanations) {
    const f = byId[findingId];
    if (!f || !checkFinding(f, text).ok) { held++; continue; }
    const good = claims.filter((c) => checkSentence(c.text, { finding: f, notes: notes[findingId] }).ok);
    held += claims.length - good.length;
    if (good.length) cards.push({ findingId, claims: good, writtenBy });
  }
  const asks = questions.filter((q) => {
    const f = byId[q.findingId];
    const ok = checkSentence(q.text, { finding: f, notes: f ? notes[f.id] : [], question: true }).ok;
    if (!ok) held++;
    return ok;
  });
  const count = (at) => findings.filter((f) => f.kind === 'result' && position(f).at === at).length;
  const results = findings.filter((f) => f.kind === 'result').length;
  board.write('verifier', 'published', {
    cards, questions: asks, held, missed,
    counts: { results, outside: count('below') + count('above'), inside: count('inside'), unknown: count('unknown'), sentences: findings.length - results },
  });
  board.log('verifier', 'published', { cards: cards.length, questions: asks.length, heldAtFinalCheck: held });
}

const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
function replaceAll(s, find, to) {
  return find ? s.replace(new RegExp(`(?<![A-Za-z0-9])${escape(find)}(?![A-Za-z0-9])`, 'gi'), to) : s;
}
