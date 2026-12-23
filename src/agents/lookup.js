// Agent 2: Lookup.
// Attaches a plain-language note to each finding. Notes come from the bundled
// reference. With live checking on, it also asks MedlinePlus Connect (U.S.
// National Library of Medicine; free, no key) for the current official page.
// Only a public LOINC test code is sent. Results, ranges and names never are.

import { getTest, getWord } from '../knowledge/tests.js';

const CONNECT = 'https://connect.medlineplus.gov/service';
const OFFICIAL = /^https:\/\/(www\.)?medlineplus\.gov\//;
const cache = new Map();

export async function lookup(board, { live = false, fetchFn = globalThis.fetch, timeoutMs = 6000 } = {}) {
  const findings = board.read('findings');
  const background = {};
  for (const f of findings) {
    if (f.kind === 'sentence') {
      background[f.id] = f.words.map(getWord).filter(Boolean).map((w) => ({ id: w.id, name: w.name, about: w.about, source: 'Bundled glossary', url: null }));
      continue;
    }
    const t = f.testId && getTest(f.testId);
    background[f.id] = t ? [{ id: t.id, name: t.name, about: t.about, loinc: t.loinc, source: 'MedlinePlus', url: t.url }] : [];
    if (!t) board.log('lookup', 'no note for this test', { finding: f.id, name: f.name });
  }

  if (live) {
    const notes = Object.values(background).flat().filter((n) => n.loinc);
    const codes = [...new Set(notes.map((n) => n.loinc))];
    let ok = 0;
    await inBatches(codes, 4, async (code) => {
      const page = await officialPage(code, { fetchFn, timeoutMs, board });
      if (!page) return;
      ok++;
      for (const n of notes) if (n.loinc === code) Object.assign(n, { url: page.url, pageTitle: page.title, checkedLive: true });
    });
    board.log('lookup', 'checked MedlinePlus', { asked: codes.length, answered: ok });
  }

  board.write('lookup', 'background', background);
  board.log('lookup', 'attached notes', { withNote: Object.values(background).filter((n) => n.length).length, of: findings.length });
}

async function inBatches(items, size, fn) {
  for (let i = 0; i < items.length; i += size) await Promise.all(items.slice(i, i + size).map(fn));
}

async function officialPage(code, { fetchFn, timeoutMs, board }) {
  if (cache.has(code)) return cache.get(code);
  const url = `${CONNECT}?mainSearchCriteria.v.cs=2.16.840.1.113883.6.1&mainSearchCriteria.v.c=${encodeURIComponent(code)}&knowledgeResponseType=application/json`;
  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      const res = await fetchFn(url, { signal: AbortSignal.timeout(timeoutMs), referrerPolicy: 'no-referrer', credentials: 'omit' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const entry = (await res.json())?.feed?.entry?.[0];
      const href = entry?.link?.[0]?.href;
      if (!href || !OFFICIAL.test(href)) return null; // never link anywhere else
      const page = { url: href.split('?')[0], title: String(entry.title?._value ?? '').slice(0, 120) };
      cache.set(code, page);
      return page;
    } catch (err) {
      board.log('lookup', attempt === 1 ? 'MedlinePlus call failed, retrying' : 'MedlinePlus unavailable, using bundled link', { code, error: err.message });
    }
  }
  return null;
}

export const clearLookupCache = () => cache.clear();
