// Agent 5: Questioner.
// Turns the findings into questions the patient can take to their doctor.

import { position, isCritical } from '../core/numbers.js';
import { displayName, resultText, splitSentences } from './writer.js';
import { questionPrompt } from '../prompts/questioner.js';

const MAX_SPECIFIC = 6;

/** Furthest outside the printed range first; anything the lab marked critical leads. */
export function rank(findings) {
  const distance = (f) => {
    if (isCritical(f.flag)) return Infinity;
    const { at } = position(f);
    if (at === 'below' && f.low) return (f.low - f.value) / f.low;
    if (at === 'above' && f.high) return (f.value - f.high) / f.high;
    return 0;
  };
  return findings
    .filter((f) => f.kind === 'result' && ['below', 'above'].includes(position(f).at))
    .sort((a, b) => distance(b) - distance(a) || a.start - b.start);
}

export function templateQuestion(f, note) {
  const pos = position(f);
  const name = displayName(f, note);
  if (pos.conflict) return `The range beside my ${name} result and the mark "${f.flag}" do not agree. Which one is right?`;
  if (pos.from === 'flag') return `My ${name} was ${resultText(f)} and the report marks it "${f.flag}". What does that mean for me?`;
  return `My ${name} was ${resultText(f)}, ${pos.at} the printed range (${f.rangeText}). What does that mean for me?`;
}

export function plan(board) {
  const findings = board.read('findings');
  const notes = board.read('background');
  const out = [];
  const outside = rank(findings).slice(0, MAX_SPECIFIC);
  for (const f of outside) out.push({ findingId: f.id, text: templateQuestion(f, notes[f.id]?.[0]), canRewrite: position(f).from === 'range' });
  for (const f of findings.filter((x) => x.kind === 'result' && position(x).conflict)) out.push({ findingId: f.id, text: templateQuestion(f, notes[f.id]?.[0]) });

  const bare = findings.filter((f) => f.kind === 'result' && f.value != null && position(f).at === 'unknown' && !position(f).conflict && !f.manyRanges);
  if (bare.length) {
    const f = bare[0];
    out.push({ findingId: f.id, text: `No range is printed beside my ${displayName(f, notes[f.id]?.[0])} result. What range should I compare it with?` });
  }
  for (const f of findings.filter((x) => x.manyRanges).slice(0, 2)) out.push({ findingId: f.id, text: `Which of the printed ranges should I use for my ${displayName(f, notes[f.id]?.[0])} result?` });
  if (findings.some((f) => f.kind === 'sentence')) {
    out.push({ findingId: null, text: 'Can you go through the written part of this report with me in plain words?' });
    out.push({ findingId: null, text: 'Is there anything in this report that needs a follow-up, and when?' });
  }
  if (outside.length) {
    out.push({ findingId: null, text: 'Do any of these results need to be repeated, and when?' });
    out.push({ findingId: null, text: 'Could my medicines, supplements or recent health have affected these results?' });
  }
  if (outside.length > 1) out.push({ findingId: null, text: 'Do these results mean something different when you look at them together?' });
  if (!out.length && findings.length) out.push({ findingId: null, text: 'Is there anything in this report you would like to watch over time?' });
  return out;
}

export async function rewrite(f, { model }) {
  const reply = await model.generate(questionPrompt(f, position(f)));
  return splitSentences(reply.split('\n').find((s) => s.trim()) ?? '').slice(0, 2).join(' ');
}
