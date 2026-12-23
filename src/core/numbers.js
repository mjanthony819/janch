// Number and range handling, shared by the extractor, writer and verifier.

/** "4,500" -> 4500, "10.2" -> 10.2 */
export function toNumber(text) {
  if (text == null) return null;
  const n = Number(String(text).replace(/,/g, ''));
  return Number.isFinite(n) ? n : null;
}

/**
 * Where a result sits against the range printed in the same report.
 * Returns { at: 'below' | 'inside' | 'above' | 'unknown', from: 'range' | 'flag' | null, conflict }
 * This tool has no ranges of its own. No printed range or flag means 'unknown'.
 */
export function position(f) {
  const byRange = fromRange(f);
  const byFlag = fromFlag(f.flag);
  if (byRange !== 'unknown') {
    const conflict = byFlag !== 'unknown' && byFlag !== byRange;
    return { at: conflict ? 'unknown' : byRange, from: conflict ? null : 'range', conflict };
  }
  if (byFlag !== 'unknown') return { at: byFlag, from: 'flag', conflict: false };
  return { at: 'unknown', from: null, conflict: false };
}

function fromRange({ value, comparator, low, high, lowOpen, highOpen }) {
  if (value == null || (low == null && high == null)) return 'unknown';
  if (comparator === '<') {
    if (low != null && value <= low) return 'below';
    if (low == null && value <= high) return 'inside';
    return 'unknown';
  }
  if (comparator === '>') {
    if (high != null && value >= high) return 'above';
    if (high == null && value >= low) return 'inside';
    return 'unknown';
  }
  if (low != null && (value < low || (lowOpen && value === low))) return 'below';
  if (high != null && (value > high || (highOpen && value === high))) return 'above';
  return 'inside';
}

function fromFlag(flag) {
  if (!flag) return 'unknown';
  const f = flag.toLowerCase();
  if (/^(h|hh|high|h\*|critical high)$/.test(f)) return 'above';
  if (/^(l|ll|low|l\*|critical low)$/.test(f)) return 'below';
  if (/^(n|normal)$/.test(f)) return 'inside';
  return 'unknown';
}

export const isCritical = (flag) => /^(hh|ll|critical( high| low)?|panic)$/i.test(flag ?? '');
