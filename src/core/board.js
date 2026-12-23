// The shared state of one run. Agents never call each other: they read from
// the board and write to the one slot they own. Every write and every decision
// is logged, so a run can be replayed step by step afterwards.

const OWNERS = {
  report: 'intake',
  findings: 'extractor',
  background: 'lookup',
  drafts: 'writer',
  questionDrafts: 'questioner',
  verdicts: 'verifier',
  published: 'verifier', // only the verifier can put text in front of the patient
};

export class Board {
  #slots = {};
  #start;
  #now;

  constructor({ onEvent = () => {}, now = () => performance.now() } = {}) {
    this.trace = [];
    this.onEvent = onEvent;
    this.#now = now;
    this.#start = now();
  }

  read(slot) {
    if (!(slot in OWNERS)) throw new Error(`Unknown slot "${slot}"`);
    return this.#slots[slot];
  }

  write(agent, slot, value) {
    if (OWNERS[slot] !== agent) {
      throw new Error(`${agent} may not write "${slot}" (owner: ${OWNERS[slot] ?? 'nobody'})`);
    }
    this.#slots[slot] = value;
  }

  log(agent, action, detail = {}) {
    const event = { ms: Math.round(this.#now() - this.#start), agent, action, ...detail };
    this.trace.push(event);
    this.onEvent(event);
    return event;
  }
}
