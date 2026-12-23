// Reads the published page aloud with a voice installed on this device.
// Voices that run on a server are never used: they would send the report away.
import { spoken } from '../core/speech.js';

const synth = globalThis.speechSynthesis;
let queue = [];   // [{ text, id }]
let at = 0;
let state = 'idle'; // idle, playing, paused
let source = null;
let turn = 0;     // events from an earlier turn are ignored
let rate = 0.95;
let notify = () => {};

function voice() {
  const own = (synth?.getVoices() ?? []).filter((v) => v.localService && /^en\b/i.test(v.lang));
  const mine = (globalThis.navigator?.language ?? '').toLowerCase();
  return own.find((v) => v.lang.replace('_', '-').toLowerCase() === mine) ?? own.find((v) => v.default) ?? own[0] ?? null;
}

export const canListen = () => Boolean(voice());
export const listening = () => ({ state, source, id: state === 'playing' ? queue[at]?.id ?? null : null });

/** `onChange(error)` runs whenever something starts, moves on or stops. */
export function watch(onChange) {
  notify = onChange;
  synth?.addEventListener?.('voiceschanged', () => notify());
}

export function play(from, parts) {
  queue = parts.filter((p) => p.text);
  at = 0;
  source = from;
  next();
}

export function pause() {
  halt();
  state = 'paused';
  notify();
}

export const resume = () => next();

export function stop() {
  if (state === 'idle') return;
  halt();
  state = 'idle';
  source = null;
  notify();
}

export function setRate(r) {
  rate = r;
  if (state === 'playing') { halt(); next(); }
}

function halt() {
  turn += 1;
  synth?.cancel();
}

function next() {
  const v = voice();
  if (at >= queue.length || !v) { state = 'playing'; return stop(); }
  halt();
  const mine = turn;
  const u = new SpeechSynthesisUtterance(spoken(queue[at].text));
  Object.assign(u, { voice: v, lang: v.lang, rate });
  u.onend = () => { if (mine === turn) { at += 1; next(); } };
  u.onerror = () => { if (mine === turn) { stop(); notify('This device could not read the page aloud.'); } };
  state = 'playing';
  synth.speak(u);
  notify();
}
