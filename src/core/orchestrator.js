// Runs the agents in order and routes refusals back to the agent that can fix
// them. The model is optional at every step: if it is missing, slow or wrong,
// the run finishes with templates that go through the same checks.

import { Board } from './board.js';
import { position } from './numbers.js';
import { extract, pointDecimals, tableCount } from '../agents/extractor.js';
import { lookup } from '../agents/lookup.js';
import { templateFor, draft } from '../agents/writer.js';
import { plan, rewrite } from '../agents/questioner.js';
import { checkOnePatient, checkFinding, checkNote, checkSentence, checkComplete, explainReasons, publish } from '../agents/verifier.js';

// A report with more tables gets more room, up to a ceiling, so a long multi-page
// document is not cut off at the point a one-page report would be.
export const LIMITS = { chars: 40_000, findings: 80, findingsPerTable: 60, maxFindings: 400, drafts: 2, modelMs: 45_000, modelFailures: 3 };

export async function run(text, { model = null, live = false, fetchFn, onEvent, limits = {} } = {}) {
  const lim = { ...LIMITS, ...limits };
  const board = new Board({ onEvent });
  const given = String(text ?? '').replace(/\r\n?/g, '\n').replace(/\u00a0/g, ' ');
  const clean = pointDecimals(given);
  if (!clean.trim()) throw new Error('The report is empty.');
  if (clean.length > lim.chars) throw new Error(`The report is longer than ${lim.chars.toLocaleString('en')} characters. Paste one report at a time.`);
  if (!checkOnePatient(clean).ok) throw new Error('This text seems to hold reports for more than one patient. Paste one person\u2019s report at a time, so nobody else\u2019s results are shown as yours.');
  board.write('intake', 'report', { text: clean });
  board.log('orchestrator', 'started', { characters: clean.length, model: model?.name ?? 'none', liveLookup: live });

  if (clean !== given) board.log('intake', 'read decimal commas as points');

  const cap = Math.min(lim.maxFindings, lim.findings + lim.findingsPerTable * Math.max(0, tableCount(clean) - 1));
  const guarded = model && guard(model, lim, board);
  const { missed } = await extract(board, { model: guarded });

  // Findings the verifier cannot find in the text are dropped before anyone uses them.
  const kept = [];
  const leaveOut = (f, why) => missed.push({ line: f.line, text: clean.split('\n')[f.line - 1].trim().replace(/\s+/g, ' ').slice(0, 160), why });
  for (const f of board.read('findings')) {
    const v = checkFinding(f, clean);
    if (v.ok) kept.push(f);
    else {
      board.log('verifier', 'refused finding', { finding: f.id, name: f.name, why: v.reasons.join('; ') });
      leaveOut(f, v.reasons.join('; '));
    }
  }
  for (const f of kept.slice(cap)) leaveOut(f, 'the report is too long');
  if (kept.length > cap) board.log('orchestrator', 'too many findings, rest skipped', { kept: cap, of: kept.length, tables: tableCount(clean) });
  board.write('extractor', 'findings', kept.slice(0, cap));
  board.log('verifier', 'checked findings against the report', { passed: kept.length });

  await lookup(board, { live, fetchFn });
  const findings = board.read('findings');
  const notes = board.read('background');
  for (const f of findings) {
    notes[f.id] = notes[f.id].filter((n) => {
      const v = checkNote(n, f);
      if (!v.ok) board.log('verifier', 'refused note', { finding: f.id, note: n.id, why: v.reasons.join('; ') });
      return v.ok;
    });
  }

  const verdicts = [];
  const explanations = [];
  for (const f of findings) explanations.push(await explain(f, notes[f.id], { model: guarded, board, verdicts, lim }));
  board.write('writer', 'drafts', explanations);

  const questions = [];
  for (const q of plan(board)) questions.push(await ask(q, findings, notes, { model: guarded, board, verdicts }));
  board.write('questioner', 'questionDrafts', questions);
  board.write('verifier', 'verdicts', verdicts);

  publish(board, { explanations, questions, missed });
  board.log('orchestrator', 'finished', { checked: verdicts.length, refused: verdicts.filter((v) => !v.ok).length });

  return { findings, notes, published: board.read('published'), verdicts, trace: board.trace };
}

function judge(claims, f, notes, { board, verdicts, agent, attempt, question = false }) {
  const good = [];
  const bad = [];
  for (const c of claims) {
    const v = checkSentence(c.text, { finding: f, notes, question });
    verdicts.push({ agent, attempt, findingId: f?.id ?? null, by: c.role === 'model' ? 'model' : 'template', text: c.text, ok: v.ok, reasons: v.reasons });
    if (v.ok) good.push(c);
    else {
      bad.push({ text: c.text, reason: explainReasons(v.reasons) });
      board.log('verifier', 'refused sentence', { from: agent, finding: f?.id, attempt, text: c.text, why: explainReasons(v.reasons) });
    }
  }
  return { good, bad };
}

async function explain(f, notes, { model, board, verdicts, lim }) {
  // Model time goes to results outside the range. The rest read the same either way.
  if (model && f.kind === 'result' && ['below', 'above'].includes(position(f).at)) {
    let rejected = [];
    for (let attempt = 1; attempt <= lim.drafts; attempt++) {
      let claims;
      try {
        claims = await draft(f, notes, { model, rejected });
      } catch (err) {
        board.log('writer', 'model unavailable, using template', { finding: f.id, error: err.message });
        break;
      }
      board.log('writer', attempt === 1 ? 'drafted' : 'redrafted after refusal', { finding: f.id, name: f.name, sentences: claims.length });
      const { good, bad } = judge(claims, f, notes, { board, verdicts, agent: 'writer', attempt });
      if (!bad.length && checkComplete(good, f)) return { findingId: f.id, claims: good, writtenBy: 'model' };
      rejected = bad.length ? bad : [{ text: claims.map((c) => c.text).join(' '), reason: `incomplete: it must state the result ${f.valueText}` }];
      if (!bad.length) board.log('verifier', 'refused draft', { finding: f.id, why: 'does not state the result' });
    }
    board.log('writer', 'fell back to template', { finding: f.id });
  }
  const { good } = judge(templateFor(f, notes), f, notes, { board, verdicts, agent: 'writer', attempt: 0 });
  return { findingId: f.id, claims: good, writtenBy: 'template' };
}

async function ask(q, findings, notes, { model, board, verdicts }) {
  const f = findings.find((x) => x.id === q.findingId);
  const n = f ? notes[f.id] : [];
  if (model && q.canRewrite) {
    try {
      const text = await rewrite(f, { model });
      const { good } = judge([{ role: 'model', text }], f, n, { board, verdicts, agent: 'questioner', attempt: 1, question: true });
      if (good.length && checkComplete(good, f)) return { ...q, text, writtenBy: 'model' };
    } catch (err) {
      board.log('questioner', 'model unavailable, using template', { error: err.message });
    }
  }
  judge([{ role: 'template', text: q.text }], f, n, { board, verdicts, agent: 'questioner', attempt: 0, question: true });
  return { ...q, writtenBy: 'template' };
}

/** Time limit per call, and a breaker that stops calling a model that keeps failing. */
function guard(model, lim, board) {
  let failures = 0;
  return {
    name: model.name,
    async generate(prompt) {
      if (failures >= lim.modelFailures) throw new Error('model switched off for this run after repeated failures');
      let timer;
      try {
        const late = new Promise((_, no) => { timer = setTimeout(() => no(new Error(`no answer in ${lim.modelMs / 1000} s`)), lim.modelMs); });
        const out = await Promise.race([model.generate(prompt), late]);
        failures = 0;
        return String(out ?? '');
      } catch (err) {
        if (++failures === lim.modelFailures) board.log('orchestrator', 'model switched off for this run', { error: err.message });
        throw err;
      } finally {
        clearTimeout(timer);
      }
    },
  };
}
