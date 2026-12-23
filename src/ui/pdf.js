// Reads the text layer of a PDF on this device. Scanned pages have no text layer.
const PDFJS = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@6.5.438/build';

export function pdfToText(file) {
  const late = new Promise((_, no) => { setTimeout(() => no(new Error('The PDF reader did not load. Check your connection, or paste the text instead.')), 45_000); });
  return Promise.race([read(file), late]);
}

async function read(file) {
  const pdfjs = await import(`${PDFJS}/pdf.min.mjs`);
  // A worker script from another site has to be wrapped to start.
  const wrapper = new Blob([`import "${PDFJS}/pdf.worker.min.mjs";`], { type: 'text/javascript' });
  pdfjs.GlobalWorkerOptions.workerPort = new Worker(URL.createObjectURL(wrapper), { type: 'module' });
  const pdf = await pdfjs.getDocument({ data: await file.arrayBuffer() }).promise;
  const pages = [];
  for (let p = 1; p <= Math.min(pdf.numPages, 20); p++) {
    const { items } = await (await pdf.getPage(p)).getTextContent();
    pages.push(toLines(items));
  }
  const text = pages.join('\n').trim();
  if (text.length < 20) throw new Error('This PDF has no readable text. It is probably a scan. Type or paste the results instead.');
  return text;
}

/** Put text pieces that share a height back on one line, with gaps between columns. */
export function toLines(items) {
  const rows = [];
  for (const it of items) {
    if (!it.str.trim()) continue;
    const [x, y] = [it.transform[4], it.transform[5]];
    const row = rows.find((r) => Math.abs(r.y - y) < 3);
    // Some PDFs hand the same text twice at the same spot, so a value arrives as
    // "138138". Keep one copy. Single characters are left alone: two digits such
    // as "44" can sit a hair apart and are two real characters, not a repeat.
    if (it.str.length > 1 && row && row.parts.some((p) => p.s === it.str && Math.abs(p.x - x) < 0.5)) continue;
    if (row) row.parts.push({ x, w: it.width, s: it.str });
    else rows.push({ y, parts: [{ x, w: it.width, s: it.str }] });
  }
  return rows.sort((a, b) => b.y - a.y).map((r) => {
    let out = '';
    let end = null;
    for (const p of r.parts.sort((a, b) => a.x - b.x)) {
      if (end != null) out += p.x - end > 8 ? '   ' : p.x - end > 1 ? ' ' : '';
      out += p.s;
      end = p.x + p.w;
    }
    return out;
  }).join('\n');
}
