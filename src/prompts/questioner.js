// Prompt for the Questioner. One finding in, one question out.

const line = (name, result, side, range) => `${name}: ${result}, ${side} the printed range ${range}`;

const EXAMPLES = [
  [line('Magnesium', '1.4 mg/dL', 'below', '1.7-2.2'), 'My magnesium was 1.4 mg/dL, below the printed range of 1.7-2.2. What does that mean for me, and should we repeat the test?'],
  [line('Uric acid', '8.1 mg/dL', 'above', '3.5-7.2'), 'My uric acid was 8.1 mg/dL, above the printed range of 3.5-7.2. What could affect this result?'],
];

export function questionPrompt(f, pos) {
  return {
    system: 'You help a patient prepare one question for their doctor about one lab result. Write what the patient could read aloud, in the first person. Never name an illness, a cause or a treatment. Never answer the question.',
    examples: EXAMPLES,
    user: line(f.name, `${f.valueText}${f.unit ? ` ${f.unit}` : ''}`, pos.at, f.rangeText ?? ''),
    maxTokens: 60,
  };
}
