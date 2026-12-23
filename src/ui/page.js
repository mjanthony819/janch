// Text size, on every page. The choice is remembered on this device.

const $ = (id) => document.getElementById(id);

const SIZES = [87.5, 100, 112.5, 125, 150, 175];
let size = 1;
try { size = Math.max(0, SIZES.indexOf(Number(localStorage.getItem('text-size') ?? 100))); } catch { /* storage can be switched off */ }
// Larger text needs the phone layout sooner, so the breakpoints grow with it.
const breakpoints = [...document.styleSheets].flatMap((s) => [...s.cssRules]).filter((r) => r.media && /max-width/.test(r.media.mediaText)).map((rule) => ({ rule, text: rule.media.mediaText }));
function fitPage() {
  const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
  document.documentElement.classList.toggle('compact', (innerWidth - 76 * rem) / 2 < 4 * rem);
}
addEventListener('resize', fitPage);
function resize(step) {
  size = Math.min(SIZES.length - 1, Math.max(0, size + step));
  document.documentElement.style.fontSize = `${SIZES[size]}%`;
  for (const { rule, text } of breakpoints) rule.media.mediaText = text.replace(/(max-width: )(\d+)/g, (m, a, n) => a + Math.round((n * SIZES[size]) / 100));
  fitPage();
  $('smaller').disabled = size === 0;
  $('larger').disabled = size === SIZES.length - 1;
  try { localStorage.setItem('text-size', SIZES[size]); } catch { /* keep the size for this visit only */ }
}
resize(0);
$('smaller').onclick = () => resize(-1);
$('larger').onclick = () => resize(1);
