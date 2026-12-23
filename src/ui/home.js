// The moving background behind the home page headline.
import { startWaves } from './waves.js';

const $ = (id) => document.getElementById(id);

// Still for anyone who asked for less motion.
const waves = startWaves($('waves'));
const still = matchMedia('(prefers-reduced-motion: reduce)');
let paused = still.matches;
function setMotion(off) {
  paused = off;
  waves?.hold('paused', off);
  $('motion').classList.toggle('off', off);
  $('motion').setAttribute('aria-label', off ? 'Play the moving background' : 'Pause the moving background');
}
$('motion').hidden = !waves;
$('motion').onclick = () => setMotion(!paused);
still.addEventListener('change', () => setMotion(still.matches));
setMotion(paused);
