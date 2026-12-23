// Prompts for the Writer. The facts are filled in by code, one finding at a
// time, so the model never sees the whole report or anyone's name.

const SIDE = { below: 'BELOW the printed range', above: 'ABOVE the printed range', inside: 'INSIDE the printed range' };

const facts = ({ name, result, range, side, about }) => [
  `Test: ${name}`,
  `Result: ${result}`,
  `Printed range: ${range ?? 'none'}`,
  `The result is ${side ?? 'not placed'}.`,
  about ? `What it measures: ${about}` : null,
].filter(Boolean).join('\n');

// Two finished examples, one each side of the range, so neither is a default.
const EXAMPLES = [
  [
    facts({ name: 'Magnesium', result: '1.4 mg/dL', range: '1.7-2.2', side: SIDE.below, about: 'Magnesium is a mineral that helps your muscles, nerves and heart work.' }),
    'Magnesium is a mineral that helps your muscles, nerves and heart work. Your magnesium was 1.4 mg/dL, which is below the printed range of 1.7-2.2.',
  ],
  [
    facts({ name: 'Uric acid', result: '8.1 mg/dL', range: '3.5-7.2', side: SIDE.above, about: 'Uric acid is a normal waste product that your body makes.' }),
    'Uric acid is a normal waste product that your body makes. Your uric acid was 8.1 mg/dL, which is above the printed range of 3.5-7.2.',
  ],
];

export function writerPrompt(f, pos, note, rejected = []) {
  const fix = rejected.length
    ? `\n\nYour last answer was refused:\n${rejected.map((r) => `- "${r.text}" (${r.reason})`).join('\n')}\nWrite it again without those problems.`
    : '';
  return {
    system: 'You explain one lab result to the patient in two plain, calm sentences. Use only the facts you are given. Never name an illness, a cause, a risk or a treatment. Never say whether the result is good or bad.',
    examples: EXAMPLES,
    user: facts({
      name: f.name,
      result: `${f.valueText}${f.unit ? ` ${f.unit}` : ''}`,
      range: f.rangeText,
      side: SIDE[pos.at],
      about: note?.about,
    }) + fix,
    maxTokens: 90,
  };
}
