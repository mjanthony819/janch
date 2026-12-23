// Prompt for the Extractor's second try at rows the rules could not read.

export function rowPrompt(row) {
  return {
    system: 'You copy one lab result out of one line of text. Copy characters exactly as they appear. Never add, convert or guess anything. If the line is not a lab result, answer NONE.',
    user: `Answer with four fields separated by " | " in this order: test name | value | unit | reference range. Use - for a missing field.

Line: Sweat chloride came back at 22 mmol/L today (ref 0-29)
Answer: Sweat chloride | 22 | mmol/L | 0-29

Line: Please arrive 15 minutes early for your next visit
Answer: NONE

Line: ${row.trim()}
Answer:`,
    maxTokens: 48,
  };
}

export function parseRowReply(reply) {
  const line = reply.split('\n').map((l) => l.trim()).find(Boolean) ?? '';
  if (/^none\b/i.test(line)) return null;
  const parts = line.replace(/^answer:\s*/i, '').split('|').map((p) => p.trim());
  if (parts.length !== 4) return null;
  const [name, value, unit, range] = parts.map((p) => (p === '-' || p === '' ? null : p));
  return name && value ? { name, value, unit, range } : null;
}
