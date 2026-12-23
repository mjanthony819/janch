// Agent 4: Writer.
// Drafts the explanation of each finding, one sentence at a time. With a local
// model it writes freely and is checked. Without one it fills in templates.
// Nothing it writes is shown until the verifier passes it.

import { position, isCritical } from '../core/numbers.js';
import { writerPrompt } from '../prompts/writer.js';

export const displayName = (f, note) => {
  const n = f.name.replace(/\s+/g, ' ').trim();
  return note && note.name.length > n.length && n.length <= 4 && !/[()]/.test(note.name) ? `${note.name} (${n})` : n;
};

export const resultText = (f) => `${f.valueText}${f.unit ? (f.unit === '%' ? '%' : ` ${f.unit}`) : ''}`;

export function templateFor(f, notes = []) {
  if (f.kind === 'sentence') {
    const out = notes.map((n) => ({ role: 'about', noteId: n.id, text: n.about }));
    if (!out.length) out.push({ role: 'handover', text: 'Your doctor can explain what this line means for you.' });
    return out;
  }
  const note = notes[0];
  const name = displayName(f, note);
  const pos = position(f);
  const out = [];
  if (note) out.push({ role: 'about', noteId: note.id, text: note.about });

  let s = `Your report lists ${name} as ${resultText(f)}`;
  if (pos.conflict) s += `, but the range beside it (${f.rangeText}) and the mark "${f.flag}" do not agree. Ask the lab or your doctor which is right.`;
  else if (pos.from === 'range') s += pos.at === 'inside' ? `, which is inside the printed range (${f.rangeText}).` : `, which is ${pos.at} the printed range (${f.rangeText}).`;
  else if (pos.from === 'flag') s += `, and marks it "${f.flag}".`;
  else if (f.rangeText && f.value == null) s += `, and prints "${f.rangeText}" as the range.`;
  else if (f.rangeText) s += `, with a printed range of ${f.rangeText}.`;
  else if (f.value == null) s += '.';
  else if (f.manyRanges) s += '.';
  else s += '. No range is printed beside it, so this page cannot say where it sits.';
  // Two sentences are two claims, each checked separately.
  for (const text of splitSentences(s)) out.push({ role: 'result', text });
  if (isCritical(f.flag)) out.push({ role: 'handover', text: `Your report marks this result "${f.flag}", so contact your doctor or the lab about it today.` });
  if (f.manyRanges) out.push({ role: 'handover', text: 'Your report prints more than one range for this test, so ask your doctor which one is for you.' });
  else if (f.moreNumbers) out.push({ role: 'handover', text: 'This row has more than one number, so check it against your report.' });
  return out;
}

export async function draft(f, notes, { model, rejected = [] }) {
  const reply = await model.generate(writerPrompt(f, position(f), notes[0], rejected));
  return splitSentences(reply.split(/\n\s*\n/)[0]).slice(0, 4).map((text) => ({ role: 'model', text }));
}

/** Split into sentences without breaking decimals such as 10.2 or "1.73". */
export function splitSentences(text) {
  return text.replace(/\s+/g, ' ').trim().split(/(?<=[.!?])\s+(?=["'A-Z(])/).map((s) => s.trim()).filter(Boolean);
}
