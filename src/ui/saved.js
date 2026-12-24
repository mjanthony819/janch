// The page that lists what someone saved, and lets them delete it.
import * as account from '../cloud/account.js';

const $ = (id) => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
const say = (text, bad = false) => { $('status').textContent = text; $('status').className = bad ? 'bad' : ''; };
const when = (d) => d.toLocaleString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' });

async function attempt(button, work) {
  button.disabled = true;
  try { await work(); } catch (err) { say(account.explain(err), true); } finally { button.disabled = false; }
}

function item(x) {
  const drop = el('button', { type: 'button', textContent: 'Delete this' });
  drop.setAttribute('aria-label', `Delete this explanation, saved on ${when(x.savedAt)}`);
  const li = el('li', {},
    el('h2', { textContent: when(x.savedAt) }),
    el('p', { textContent: x.headline }),
    el('details', {}, el('summary', { textContent: 'Read it' }),
      ...x.cards.map((c) => el('div', { className: 'card' }, el('h3', { textContent: c.name }), ...c.claims.map((t) => el('p', { textContent: t })))),
      el('h3', { textContent: 'Questions to ask your doctor' }), el('ol', {}, ...x.questions.map((t) => el('li', { textContent: t })))),
    drop);
  drop.onclick = () => attempt(drop, async () => { await account.remove(x.id); li.remove(); say('Deleted.'); empty(); $('status').focus(); });
  return li;
}

const empty = () => { $('none').hidden = $('saved').children.length > 0; };

async function show() {
  const who = account.available() ? await account.user() : null;
  $('off').hidden = account.available();
  $('out').hidden = !account.available() || Boolean(who);
  $('in').hidden = !who;
  if (!who) return;
  $('who').textContent = who.email;
  say('Getting your saved explanations…');
  $('saved').replaceChildren(...(await account.list()).map(item));
  empty();
  say('');
}

$('sign-in').onclick = () => attempt($('sign-in'), async () => { await account.signIn(); await show(); });
$('sign-out').onclick = () => attempt($('sign-out'), async () => { await account.signOut(); $('saved').replaceChildren(); await show(); say('You are signed out.'); });
$('delete-all').onclick = () => { $('sure').hidden = false; $('delete-yes').focus(); };
$('delete-no').onclick = () => { $('sure').hidden = true; $('delete-all').focus(); };
$('delete-yes').onclick = () => attempt($('delete-yes'), async () => { await account.removeAccount(); $('sure').hidden = true; $('saved').replaceChildren(); await show(); say('Everything you saved is deleted, and so is your Janch account.'); });

show().catch((err) => say(account.explain(err), true));
