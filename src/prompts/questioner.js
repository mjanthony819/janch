// Prompt for the Questioner. One finding in, one question out.

export function questionPrompt(f, pos) {
  const side = pos.at === 'above' ? 'above' : 'below';
  return {
    system: 'You help a patient prepare one question for their doctor about one lab result. Write one question the patient could read aloud, in the first person. Never name an illness, a cause or a treatment. Never answer the question.',
    user: `RESULT: Magnesium 1.4 mg/dL, below the printed range 1.7-2.2
QUESTION: My magnesium was 1.4 mg/dL, below the printed range of 1.7-2.2. What does that mean for me, and should we repeat the test?

RESULT: ${f.name} ${f.valueText}${f.unit ? ` ${f.unit}` : ''}, ${side} the printed range ${f.rangeText ?? ''}
QUESTION:`,
    maxTokens: 60,
  };
}
