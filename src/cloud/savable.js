// Decides what leaves the device when someone presses Save: the explanations and
// questions the Verifier published. Never the report's own text, its patient
// details, or the rows that could not be read.
import { getTest } from '../knowledge/tests.js';

/**
 * The Extractor can mistake another line for a result, or read a stray word into a
 * test's name. So only tests in the reference are kept, under the reference's own
 * name for them, and a quoted line of a written report is left out.
 * @returns {{item: {headline: string, cards: {name: string, claims: string[]}[], questions: string[]}, leftOut: number}}
 */
export function savable({ findings, published }, headline) {
  const byId = Object.fromEntries(findings.map((f) => [f.id, f]));
  const known = (f) => f.kind === 'sentence' || Boolean(getTest(f.testId));
  const named = (f, text) => (f?.kind === 'result' ? text.replaceAll(f.name, getTest(f.testId).name) : text);
  const kept = published.cards.filter((c) => known(byId[c.findingId]));
  return {
    item: {
      headline: String(headline).slice(0, 300),
      cards: kept.map((c) => {
        const f = byId[c.findingId];
        return { name: f.kind === 'result' ? getTest(f.testId).name : 'From the written part of the report', claims: c.claims.map((x) => named(f, x.text)) };
      }),
      questions: published.questions.filter((q) => !q.findingId || known(byId[q.findingId])).map((q) => named(byId[q.findingId], q.text)),
    },
    leftOut: published.cards.length - kept.length,
  };
}
