// The Save button under a finished explanation. Two steps on purpose: the first
// says what will be stored, and only the second opens Google.
import * as account from '../cloud/account.js';
import { savable } from '../cloud/savable.js';

const $ = (id) => document.getElementById(id);
let current = null; // the explanation on screen
let headline = '';

const say = (text, bad = false) => { $('save-status').textContent = text; $('save-status').className = bad ? 'bad' : ''; };

function step(asking) {
  $('save-ask').hidden = !asking;
  $('save-start').hidden = asking;
}

/** Called for each new explanation, and with null when it is cleared. */
export function offer(result, title = '') {
  current = result;
  headline = title;
  $('save').hidden = !result || !account.available() || !savable(result, title).item.cards.length;
  $('save-start').disabled = false;
  $('save-start').textContent = 'Save this explanation';
  say('');
  step(false);
}

$('save-start').onclick = () => {
  const { leftOut } = savable(current, headline);
  $('save-left').textContent = leftOut ? `${leftOut === 1 ? '1 result is' : `${leftOut} results are`} for a test Janch does not know, so ${leftOut === 1 ? 'it' : 'they'} will not be saved.` : '';
  step(true);
  $('save-google').focus();
  say('');
  account.load().catch((err) => say(account.explain(err), true)); // so the Google window opens at once
};
$('save-cancel').onclick = () => { step(false); say('Nothing was saved.'); $('save-start').focus(); };

$('save-google').onclick = async () => {
  const item = current;
  const { item: text } = savable(item, headline);
  $('save-google').disabled = true;
  try {
    await account.signIn();
    if (item !== current) return; // the report changed while Google was open
    say('Saving…');
    await account.save(text);
    if (item !== current) return;
    step(false);
    $('save-start').disabled = true;
    $('save-start').textContent = 'Saved';
    say('Saved to your account. You are signed in until you close this tab.');
  } catch (err) {
    if (item === current) say(account.explain(err), true);
  } finally {
    $('save-google').disabled = false;
  }
};
