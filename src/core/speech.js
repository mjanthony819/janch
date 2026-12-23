// Turns published text into something a voice reads properly. It only rewrites
// symbols and units. It never adds, drops or changes a result.

const UNITS = [
  [/\bmL\/min\/1\.73\s?m(?:2|²|\^2)/g, 'millilitres per minute per 1.73 square metres'],
  [/(?:x\s?)?10\^3\/[uµμ]L/g, 'thousand per microlitre'],
  [/(?:x\s?)?10\^6\/[uµμ]L/g, 'million per microlitre'],
  [/(?:x\s?)?10\^9\/L/g, 'billion per litre'],
  [/(?:x\s?)?10\^12\/L/g, 'trillion per litre'],
  [/\bmmol\/mol\b/g, 'millimoles per mole'],
  [/[uµμ]mol\/mol\b/g, 'micromoles per mole'],
  [/\bmmol\/L\b/g, 'millimoles per litre'],
  [/[uµμ]mol\/L\b/g, 'micromoles per litre'],
  [/\bnmol\/L\b/g, 'nanomoles per litre'],
  [/\bpmol\/L\b/g, 'picomoles per litre'],
  [/\bmg\/dL\b/g, 'milligrams per decilitre'],
  [/[uµμ]g\/dL\b/g, 'micrograms per decilitre'],
  [/\bng\/dL\b/g, 'nanograms per decilitre'],
  [/\bg\/dL\b/g, 'grams per decilitre'],
  [/\bng\/mL\b/g, 'nanograms per millilitre'],
  [/\bpg\/mL\b/g, 'picograms per millilitre'],
  [/[uµμ]g\/L\b/g, 'micrograms per litre'],
  [/\bmg\/L\b/g, 'milligrams per litre'],
  [/\bg\/L\b/g, 'grams per litre'],
  [/\bfL\b/g, 'femtolitres'],
  [/\bpg\b/g, 'picograms'],
];

export function spoken(text) {
  let s = text;
  for (const [unit, said] of UNITS) s = s.replace(unit, said);
  return s
    .replace(/(\d)\s?%/g, '$1 percent')
    .replace(/(?:<=|≤)\s?(?=[\d.])/g, 'at most ')
    .replace(/(?:>=|≥)\s?(?=[\d.])/g, 'at least ')
    .replace(/<\s?(?=[\d.])/g, 'less than ')
    .replace(/>\s?(?=[\d.])/g, 'more than ')
    // 15 - 150 is a range, 2026-12-09 is not.
    .replace(/(?<![\d.\-–])(\d+(?:\.\d+)?)\s?[-–]\s?(\d+(?:\.\d+)?)(?![\d.]*\s?[-–]\s?\d)/g, '$1 to $2')
    .replace(/\s+/g, ' ')
    .trim();
}
