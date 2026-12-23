// Prompts for the Writer. The facts are filled in by code, one finding at a
// time, so the model never sees the whole report or anyone's name.

const SIDE = { below: 'below the printed range', above: 'above the printed range', inside: 'inside the printed range' };

export function writerPrompt(f, pos, note, rejected = []) {
  const facts = [
    `Test: ${f.name}`,
    `Result: ${f.valueText}${f.unit ? ` ${f.unit}` : ''}`,
    f.rangeText ? `Range printed on the report: ${f.rangeText}` : 'Range printed on the report: none',
    SIDE[pos.at] ? `Position: ${SIDE[pos.at]}` : 'Position: not known',
    note ? `What it measures: ${note.about}` : null,
  ].filter(Boolean).join('\n');

  const fix = rejected.length
    ? `\n\nYour last answer was refused:\n${rejected.map((r) => `- "${r.text}" (${r.reason})`).join('\n')}\nWrite it again without those problems.`
    : '';

  return {
    system: 'You explain one lab result to the patient in plain, calm words. Use only the facts you are given. Never name an illness, a cause, a risk or a treatment. Never say whether the result is good or bad.',
    user: `FACTS
Test: Magnesium
Result: 2.0 mg/dL
Range printed on the report: 1.7-2.2
Position: inside the printed range
What it measures: Magnesium is a mineral that helps your muscles, nerves and heart work.

ANSWER
Magnesium is a mineral that helps your muscles, nerves and heart work. Your result was 2.0 mg/dL, which is inside the printed range of 1.7-2.2.

FACTS
${facts}${fix}

ANSWER
`,
    maxTokens: 90,
  };
}
